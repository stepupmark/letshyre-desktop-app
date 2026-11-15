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

type QueueOptions = {
  api: RecordingApi;
  store: SpillStore;
  manifest: Manifest;
  waiting?: number[];
  onBacklog?: (backlog: number) => void;
};

// Uploads one interview's chunks from disk, two at a time, and completes the upload once the
// recording has finished and every chunk is confirmed. A chunk is deleted only after the
// backend accepts it.
export const createUploadQueue = ({
  api,
  store,
  manifest,
  waiting = [],
  onBacklog,
}: QueueOptions) => {
  const queue = [...waiting];
  let active = 0;
  let parked: ReturnType<typeof setTimeout> | null = null;
  let starting: Promise<string> | null = null;
  let completing = false;
  let done = false;

  const uploadId = (): Promise<string> => {
    if (manifest.uploadId) return Promise.resolve(manifest.uploadId);
    starting ??= api
      .start(manifest.interviewId)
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

  const send = async (index: number): Promise<boolean> => {
    let bytes: Buffer;
    try {
      bytes = await store.get(manifest.id, index);
    } catch {
      // Tampered or truncated on disk: it can never upload, so it must not block the rest.
      record({ type: "recording.chunkUnreadable", index });
      await store.drop(manifest.id, index);
      return true;
    }
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      try {
        await api.chunk(await uploadId(), index, bytes);
        await store.drop(manifest.id, index);
        return true;
      } catch (error) {
        logger.warn(`chunk ${index} upload failed (attempt ${attempt + 1})`, error);
        await sleep(Math.min(BACKOFF_BASE_MS * 2 ** attempt, BACKOFF_CAP_MS));
      }
    }
    return false;
  };

  const park = () => {
    if (parked) return;
    record({ type: "recording.parked", backlog: queue.length });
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
      park();
    } finally {
      completing = false;
    }
  };

  const settle = (index: number) => (sent: boolean) => {
    active -= 1;
    if (!sent) {
      queue.unshift(index);
      park();
    }
    onBacklog?.(queue.length + active);
    pump();
  };

  function pump(): void {
    if (done || parked) return;
    while (active < PARALLEL && queue.length > 0) {
      const index = queue.shift();
      if (index === undefined) break;
      active += 1;
      void send(index).then(settle(index));
    }
    void complete();
  }

  return {
    add: async (bytes: Uint8Array): Promise<void> => {
      const index = manifest.nextIndex;
      manifest.nextIndex += 1;
      await store.put(manifest.id, index, bytes);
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
  };
};

export type UploadQueue = ReturnType<typeof createUploadQueue>;
