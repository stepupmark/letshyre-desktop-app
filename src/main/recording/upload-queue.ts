import { isAxiosError } from "axios";
import type { RecordingApi } from "@main/api/recording.api";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import type { Manifest, SpillStore } from "./spill-store";

const PARALLEL = 2;
const ATTEMPTS = 3;
const BACKOFF_BASE_MS = 1000;
const BACKOFF_CAP_MS = 8000;
// After a run of failures (usually offline) the queue rests this long before trying again.
const PARK_MS = 30_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type UploadFailure = "retry" | "signedOut" | "sessionLost" | "refused";

// Network trouble, timeouts, 5xx and 429 pass; a lost upload session starts a new one; any
// other 4xx will fail the same way every time.
export const classifyUploadError = (error: unknown): UploadFailure => {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === undefined || status >= 500 || status === 429 || status === 408) return "retry";
  if (status === 401) return "signedOut";
  if (status === 404 || status === 410) return "sessionLost";
  return "refused";
};

type QueueOptions = {
  api: RecordingApi;
  store: SpillStore;
  manifest: Manifest;
  waiting?: number[];
  isSignedIn: () => boolean;
  onBacklog?: (backlog: number) => void;
  onPark?: () => void;
};

// Uploads one interview's chunks from disk, two at a time, and completes the upload once the
// recording has finished and every chunk is confirmed. Chunks stay on disk until the upload
// is complete, so a session the server loses can be sent again in full.
export const createUploadQueue = ({
  api,
  store,
  manifest,
  waiting = [],
  isSignedIn,
  onBacklog,
  onPark,
}: QueueOptions) => {
  const queue = [...waiting];
  let active = 0;
  let parked: ReturnType<typeof setTimeout> | null = null;
  let starting: Promise<string> | null = null;
  let completing = false;
  let done = false;
  let restarting = false;

  const uploadId = (): Promise<string> => {
    if (manifest.uploadId) return Promise.resolve(manifest.uploadId);
    starting ??= api
      .start(manifest.interviewId, manifest.id)
      .then(async (id) => {
        manifest.uploadId = id;
        await store.saveManifest(manifest);
        record({ type: "recording.uploadStarted" });
        return id;
      })
      .finally(() => {
        starting = null;
      });
    return starting;
  };

  const markSent = async (index: number) => {
    manifest.sent = [...new Set([...(manifest.sent ?? []), index])];
    await store.saveManifest(manifest);
  };

  // The server no longer knows the upload: start again and send every chunk on disk.
  const restart = async () => {
    if (restarting) return;
    restarting = true;
    record({ type: "recording.sessionLost" });
    manifest.uploadId = null;
    manifest.sent = [];
    await store.saveManifest(manifest);
    queue.splice(0, queue.length, ...(await store.waiting(manifest.id)));
    restarting = false;
  };

  const stop = (status: number | undefined) => {
    done = true;
    record({ type: "recording.uploadRefused", status: status ?? null });
  };

  const send = async (index: number): Promise<UploadFailure | null> => {
    let bytes: Buffer;
    try {
      bytes = await store.get(manifest.id, index);
    } catch {
      // Tampered or truncated on disk: it can never upload, so it must not block the rest.
      record({ type: "recording.chunkUnreadable", index });
      await store.drop(manifest.id, index);
      return null;
    }
    let failure: UploadFailure = "retry";
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      try {
        await api.chunk(await uploadId(), index, bytes);
        await markSent(index);
        return null;
      } catch (error) {
        failure = classifyUploadError(error);
        logger.warn(`chunk ${index} upload failed (attempt ${attempt + 1}, ${failure})`, error);
        if (failure === "refused") {
          stop(isAxiosError(error) ? error.response?.status : undefined);
          return failure;
        }
        if (failure !== "retry") return failure;
        await sleep(Math.min(BACKOFF_BASE_MS * 2 ** attempt, BACKOFF_CAP_MS));
      }
    }
    return failure;
  };

  const park = () => {
    if (parked || done) return;
    record({ type: "recording.parked", backlog: queue.length, signedIn: isSignedIn() });
    onPark?.();
    parked = setTimeout(() => {
      parked = null;
      pump();
    }, PARK_MS);
  };

  const complete = async () => {
    if (done || completing || !manifest.finished || queue.length > 0 || active > 0) return;
    completing = true;
    try {
      await api.complete(await uploadId());
      await store.remove(manifest.id);
      done = true;
      record({ type: "recording.uploaded", chunks: manifest.nextIndex });
    } catch (error) {
      logger.warn("recording complete failed", error);
      const failure = classifyUploadError(error);
      if (failure === "sessionLost") await restart();
      else if (failure === "refused")
        stop(isAxiosError(error) ? error.response?.status : undefined);
      park();
    } finally {
      completing = false;
    }
  };

  const settle = (index: number) => async (failure: UploadFailure | null) => {
    active -= 1;
    if (failure === "sessionLost") await restart();
    if (failure && failure !== "refused") {
      if (!queue.includes(index)) queue.unshift(index);
      park();
    }
    onBacklog?.(queue.length + active);
    pump();
  };

  function pump(): void {
    if (done || parked) return;
    // Every call would only try to refresh a session that is gone.
    if (!isSignedIn()) {
      park();
      return;
    }
    while (active < PARALLEL && queue.length > 0) {
      const index = queue.shift();
      if (index === undefined) break;
      active += 1;
      void send(index).then(settle(index));
    }
    void complete();
  }

  return {
    // Throws when the chunk could not be written; the index only moves on after a write.
    add: async (bytes: Uint8Array): Promise<void> => {
      const index = manifest.nextIndex;
      await store.put(manifest.id, index, bytes);
      manifest.nextIndex += 1;
      await store.saveManifest(manifest);
      queue.push(index);
      onBacklog?.(queue.length + active);
      pump();
    },

    finish: async (): Promise<void> => {
      manifest.finished = true;
      await store.saveManifest(manifest);
      pump();
    },

    resume: pump,

    // Chunks still to send; never zero until the upload is complete, as a recording still
    // running or the closing call are work left too.
    progress: (): { pending: number; total: number } => ({
      pending: done ? 0 : Math.max(queue.length + active, 1),
      total: manifest.nextIndex,
    }),
  };
};

export type UploadQueue = ReturnType<typeof createUploadQueue>;
