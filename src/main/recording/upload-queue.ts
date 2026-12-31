import { httpStatus, isPermanentRefusal, retryAfterMs, serverReason } from "@main/api/api-error";
import type { RecordingApi, UploadOutcome } from "@main/api/recording.api";
import { record, type InterviewScope } from "@main/journal/event-journal";
import { isBusy, retryWhileBusy } from "@main/platform/atomic-write";
import { logger } from "@main/platform/logger";
import { scopeOf, type Manifest, type SpillStore } from "./spill-store";

const PARALLEL = 2;
// Slower than the 15 seconds a chunk records: the link is falling behind, so one goes at a time.
const SLOW_SEND_MS = 15_000;
// Chunks the disk refused wait in memory, about 1 MB each.
const MAX_HELD = 8;
const ATTEMPTS = 3;
const BACKOFF_BASE_MS = 1000;
const BACKOFF_CAP_MS = 8000;
// After a run of failures (usually offline) the queue rests this long before trying again.
const PARK_MS = 30_000;
// Each lost upload session doubles the rest before the next; after this many the upload stops
// until the next launch.
const MAX_LOST_SESSIONS = 5;
// Refusals in a row that point at something in the way (a proxy, a size limit), not the chunk.
const MAX_REFUSED_RUN = 3;
// The queue rests longer after each such run; after this many it stops until the next launch.
const MAX_REFUSED_RESTS = 5;
// A chunk another program still holds after this many rests (about 5 minutes) is given up.
const MAX_BUSY_RESTS = 10;
// How often a server that cannot say whether it has the recording is asked, about 45 minutes
// in all, before it waits for the next launch.
const MAX_UNSURE = 8;
const UNSURE_CAP_MS = 10 * 60_000;
// Joining usually takes a few seconds, so the first checks are close together.
const JOIN_CHECKS = 5;
const JOIN_CHECK_MS = 3000;
// Joins the server may fail before the candidate is told; the next launch asks again.
const MAX_JOIN_FAILURES = 3;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type UploadFailure = "retry" | "signedOut" | "sessionLost" | "refused";

// Network trouble, timeouts, 5xx and 429 pass; a lost upload session starts a new one; any
// other 4xx is a refusal.
export const classifyUploadError = (error: unknown): UploadFailure => {
  const status = httpStatus(error);
  if (status === 401) return "signedOut";
  if (status === 404 || status === 410) return "sessionLost";
  return isPermanentRefusal(error) ? "refused" : "retry";
};

type QueueOptions = {
  api: RecordingApi;
  store: SpillStore;
  manifest: Manifest;
  waiting?: number[];
  canSend: () => boolean;
  onBacklog?: (backlog: number) => void;
  onPark?: () => void;
  // The upload ended with pieces missing after the interview's journal was sent.
  onLateLoss?: (scope: InterviewScope) => void;
};

// Uploads one interview's chunks from disk, two at a time, and completes the upload once the
// recording has finished. Chunks stay on disk until the server has joined them. Each plays on
// its own, so a lost one is skipped, and a refused one is offered again before completing.
export const createUploadQueue = ({
  api,
  store,
  manifest,
  waiting = [],
  canSend,
  onBacklog,
  onPark,
  onLateLoss,
}: QueueOptions) => {
  const queue = [...waiting];
  const held = new Map<number, Uint8Array>();
  let active = 0;
  let lanes = PARALLEL;
  let parked: ReturnType<typeof setTimeout> | null = null;
  let starting: Promise<string> | null = null;
  let completing = false;
  let done = false;
  let failed = false;
  let restarting = false;
  let lostSessions = 0;
  let uploadGeneration = 0;
  let chunkWrites = Promise.resolve();
  let retryDelay = PARK_MS;
  const busyRests = new Map<number, number>();
  const refused = new Set<number>();
  let refusedRun = 0;
  let refusedRests = 0;
  let unsure = 0;
  let accepted = false;
  // Stays set while a failed join is asked for again: the candidate need not wait for that.
  let delivered = false;
  let joinFailures = 0;
  // Accepted, but this run has stopped asking whether it was joined.
  let resting = false;
  const scope = scopeOf(manifest);
  const reportLoss = () => {
    if (scope && manifest.finished) onLateLoss?.(scope);
  };

  // The upload goes on when the disk is full; only what a restart would know is lost.
  const persist = (): Promise<void> =>
    store
      .saveManifest(manifest)
      .catch((error: unknown) => logger.warn("Recording status could not be saved", error));

  const uploadId = (): Promise<string> => {
    if (manifest.uploadId) return Promise.resolve(manifest.uploadId);
    starting ??= api
      .start(manifest.interviewId, manifest.id)
      .then(async (id) => {
        manifest.uploadId = id;
        await persist();
        record({ type: "recording.uploadStarted" }, scope);
        logger.info(`recording: upload ${id} opened`);
        return id;
      })
      .catch((error: unknown) => {
        logger.error(`recording: upload could not be opened: ${serverReason(error)}`);
        throw error;
      })
      .finally(() => {
        starting = null;
      });
    return starting;
  };

  const markSent = async (index: number) => {
    manifest.sent = [...new Set([...(manifest.sent ?? []), index])];
    held.delete(index);
    await persist();
  };

  // The server no longer knows the upload: rest, then start again with every chunk on disk.
  const restart = async () => {
    if (restarting) return;
    restarting = true;
    uploadGeneration += 1;
    lostSessions += 1;
    record({ type: "recording.sessionLost" }, scope);
    try {
      manifest.uploadId = null;
      manifest.sent = [];
      manifest.completeSent = false;
      unsure = 0;
      accepted = false;
      delivered = false;
      await persist();
      const waitingNow = new Set([...(await store.waiting(manifest.id)), ...held.keys()]);
      queue.splice(0, queue.length, ...[...waitingNow].toSorted((a, b) => a - b));
      refused.clear();
      if (lostSessions >= MAX_LOST_SESSIONS) await stop(404);
      else {
        retryDelay = Math.max(retryDelay, PARK_MS * 2 ** (lostSessions - 1));
        park();
      }
    } finally {
      restarting = false;
    }
  };

  const restAfterRefusals = async (status?: number) => {
    refusedRun = 0;
    refusedRests += 1;
    queue.unshift(...[...refused].filter((index) => !queue.includes(index)));
    refused.clear();
    if (refusedRests >= MAX_REFUSED_RESTS) return stop(status);
    retryDelay = Math.max(retryDelay, PARK_MS * 2 ** (refusedRests - 1));
    park();
  };

  const skip = async (index: number, reason: string) => {
    manifest.incomplete = true;
    record({ type: "recording.chunkLost", index, reason }, scope);
    await store
      .drop(manifest.id, index)
      .catch((error: unknown) => logger.warn(`chunk ${index} could not be deleted`, error));
    await persist();
  };

  // A file still held open cannot be deleted; the mark stops the next launch sending it again.
  const discard = async () => {
    try {
      await store.remove(manifest.id);
    } catch (error) {
      logger.warn("Recording files could not be deleted yet", error);
      manifest.discarded = true;
      await persist();
    }
  };

  const giveUp = (status?: number) => {
    failed = true;
    manifest.incomplete = true;
    onPark?.();
    logger.error(`recording: upload stopped, status ${status ?? "none"}`);
    record({ type: "recording.uploadIncomplete", status: status ?? null }, scope);
    reportLoss();
  };

  const stop = async (status?: number) => {
    giveUp(status);
    await persist();
  };

  const send = async (index: number, generation: number): Promise<UploadFailure | null> => {
    let bytes: Uint8Array;
    try {
      bytes = held.get(index) ?? (await retryWhileBusy(() => store.get(manifest.id, index)));
    } catch (error) {
      const rests = busyRests.get(index) ?? 0;
      if (isBusy(error) && rests < MAX_BUSY_RESTS) {
        busyRests.set(index, rests + 1);
        return "retry";
      }
      await skip(index, isBusy(error) ? "locked" : "unreadable");
      return null;
    }
    let failure: UploadFailure = "retry";
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      try {
        if (generation !== uploadGeneration) return null;
        if (!canSend()) return "signedOut";
        const id = await uploadId();
        if (generation !== uploadGeneration) return null;
        if (!canSend() || failed) return "signedOut";
        const sentAt = Date.now();
        await api.chunk(id, index, bytes);
        const took = Date.now() - sentAt;
        lanes = took > SLOW_SEND_MS ? 1 : PARALLEL;
        logger.info(`recording: chunk ${index} sent, ${bytes.byteLength} bytes in ${took} ms`);
        refusedRun = 0;
        if (generation === uploadGeneration) await markSent(index);
        return null;
      } catch (error) {
        if (generation !== uploadGeneration) return null;
        failure = classifyUploadError(error);
        logger.warn(
          `recording: chunk ${index} failed, attempt ${attempt + 1} (${failure}): ${serverReason(error)}`,
        );
        if (failure === "refused") {
          const status = httpStatus(error);
          refused.add(index);
          refusedRun += 1;
          record({ type: "recording.chunkRefused", index, status: status ?? null }, scope);
          if (refusedRun >= MAX_REFUSED_RUN) await restAfterRefusals(status);
          return null;
        }
        if (failure !== "retry") return failure;
        lanes = 1;
        const delay = retryAfterMs(error);
        if (delay > 0) {
          retryDelay = Math.max(retryDelay, delay);
          return failure;
        }
        await sleep(Math.min(BACKOFF_BASE_MS * 2 ** attempt, BACKOFF_CAP_MS));
      }
    }
    return failure;
  };

  const park = () => {
    if (parked || done || failed) return;
    record({ type: "recording.parked", backlog: queue.length, signedIn: canSend() }, scope);
    onPark?.();
    parked = setTimeout(
      () => {
        parked = null;
        pump();
      },
      Math.min(retryDelay, 2_147_483_647),
    );
    retryDelay = PARK_MS;
  };

  const askAgainLater = async () => {
    unsure += 1;
    if (unsure >= MAX_UNSURE) {
      if (!accepted) return stop(404);
      resting = true;
      logger.warn("recording: the server never said it joined the upload; asking at next launch");
      return;
    }
    retryDelay = Math.max(retryDelay, Math.min(PARK_MS * 2 ** (unsure - 1), UNSURE_CAP_MS));
    park();
  };

  const join = async (id: string): Promise<Exclude<UploadOutcome, "missing">> => {
    let rejoined = false;
    if (!accepted) {
      const known = manifest.completeSent ? await api.outcome(id) : null;
      if (known === "joined") return known;
      if (known === null) {
        manifest.completeSent = true;
        await persist();
      }
      try {
        await api.complete(id);
      } catch (error) {
        const failure = classifyUploadError(error);
        const answered = failure === "sessionLost" || failure === "refused";
        // It may already be joining them after an earlier request.
        if (known === "unsure" && answered) return known;
        throw error;
      }
      accepted = true;
      delivered = true;
      rejoined = known === "failed";
      logger.info(`recording: upload ${id} complete, waiting for the server to join it`);
    }
    for (let check = 0; check < JOIN_CHECKS && canSend(); check++) {
      // Right after a second request the status can still be the first one's.
      if (check > 0 || rejoined) await sleep(JOIN_CHECK_MS);
      const outcome = await api.outcome(id);
      if (outcome === "joined" || outcome === "failed") return outcome;
    }
    return "unsure";
  };

  const complete = async () => {
    if (
      done ||
      failed ||
      completing ||
      restarting ||
      !manifest.finished ||
      queue.length > 0 ||
      active > 0
    )
      return;
    completing = true;
    try {
      if (refused.size > 0 && (refusedRests === 0 || !manifest.sent?.length)) {
        await restAfterRefusals();
        return;
      }
      if (!manifest.sent?.length) {
        giveUp();
        await discard();
        return;
      }
      if (!canSend()) return;
      const id = await uploadId();
      if (!canSend() || failed) return;
      for (const index of refused)
        record({ type: "recording.chunkLost", index, reason: "refused" }, scope);
      const outcome = await join(id);
      logger.info(`recording: upload ${id} is ${outcome}`);
      if (outcome === "unsure") return await askAgainLater();
      if (outcome === "failed") {
        joinFailures += 1;
        // Kept on disk; the next launch asks for the join again.
        if (joinFailures >= MAX_JOIN_FAILURES) return await stop();
        accepted = false;
        retryDelay = Math.max(retryDelay, PARK_MS * 2 ** (joinFailures - 1));
        return park();
      }
      done = true;
      await discard();
      // Counted from what was sent, so pieces lost before a restart are in it.
      const missing = Math.max(0, manifest.nextIndex - manifest.sent.length);
      record({ type: "recording.uploaded", chunks: manifest.nextIndex, missing }, scope);
      if (missing > 0) reportLoss();
    } catch (error) {
      logger.warn(`recording: complete failed: ${serverReason(error)}`);
      const failure = classifyUploadError(error);
      if (failure === "sessionLost") await restart();
      else if (failure === "refused") await stop(httpStatus(error));
      retryDelay = Math.max(retryDelay, retryAfterMs(error));
      park();
    } finally {
      completing = false;
      pump();
    }
  };

  const settle = (index: number, generation: number) => async (failure: UploadFailure | null) => {
    active -= 1;
    if (failure === "sessionLost" && generation === uploadGeneration) await restart();
    if (generation === uploadGeneration && failure && failure !== "refused") {
      if (!queue.includes(index)) queue.unshift(index);
      park();
    }
    onBacklog?.(queue.length + active);
    pump();
  };

  function pump(): void {
    if (done || failed || resting || parked || restarting) return;
    // Every call would only try to refresh a session that is gone.
    if (!canSend()) {
      return;
    }
    while (active < lanes && queue.length > 0) {
      const index = queue.shift();
      if (index === undefined) break;
      active += 1;
      const generation = uploadGeneration;
      void send(index, generation)
        .then(settle(index, generation))
        .catch((error: unknown) => {
          logger.warn("Recording queue could not continue", error);
          return stop();
        });
    }
    void complete().catch((error: unknown) => {
      logger.warn("Recording could not be completed", error);
      return stop();
    });
  }

  return {
    // Early, so a refusal shows at once; the first chunk tries again.
    open: (): void => {
      if (canSend()) void uploadId().catch(() => undefined);
    },

    // Where the chunk was kept until it is sent.
    add: (bytes: Uint8Array): Promise<"disk" | "memory" | "lost"> => {
      const write = chunkWrites.then(async () => {
        const index = manifest.nextIndex;
        try {
          await store.put(manifest.id, index, bytes);
        } catch (error) {
          logger.warn(`recording: chunk ${index} could not be written`, error);
          if (held.size >= MAX_HELD) {
            manifest.incomplete = true;
            return "lost" as const;
          }
          held.set(index, bytes);
        }
        manifest.nextIndex += 1;
        queue.push(index);
        onBacklog?.(queue.length + active);
        const kept = held.has(index) ? ("memory" as const) : ("disk" as const);
        pump();
        await persist();
        return kept;
      });
      chunkWrites = write.then(() => undefined);
      return write;
    },

    finish: async (): Promise<void> => {
      await chunkWrites;
      manifest.finished = true;
      await persist();
      pump();
    },

    resume: pump,

    // Never zero until the server has accepted the whole upload.
    progress: () => ({
      pending: done || failed || delivered ? 0 : Math.max(queue.length + active, 1),
      total: manifest.nextIndex,
      failed,
      settled: done || failed || resting,
    }),
  };
};

export type UploadQueue = ReturnType<typeof createUploadQueue>;
