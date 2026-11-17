import { UNSUPPORTED, type ContractApi } from "@main/api/contract.api";
import type { InterviewIds } from "@main/api/interview.api";
import { onRecord, type JournalEvent } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";

const FLUSH_MS = 5000;
const BATCH = 50;
// Beyond this the oldest wait in the local journal only; it is uploaded after submit.
const MAX_QUEUED = 500;

// Journal entries a reviewer needs while the interview is still open: strikes and flags,
// lost evidence, and the app's own trouble.
const FORWARDED = new Set([
  "interview.violation",
  "interview.rendererGone",
  "interview.injectedInput",
  "interview.printScreen",
  "interview.startCancelledLate",
  "recording.failed",
  "recording.uploadRefused",
  "recording.sessionLost",
  "camera.visionOutage",
  "camera.state",
  "camera.gazeShare",
  "media.captureCard",
  "face.registerOverdue",
  "detection.flag",
  "evidence.saved",
  "audio.speech",
  "answer.typing",
  "lockdown.rehomed",
]);

// Sends those entries to the server's events endpoint as they happen, in batches. A server
// without the endpoint switches it off; the journal upload after submit still has them.
export const createServerEvents = (api: ContractApi) => {
  let ids: InterviewIds | null = null;
  let queue: JournalEvent[] = [];
  let supported = true;
  let sending = false;
  let timer: NodeJS.Timeout | null = null;

  const flush = async () => {
    if (!ids || !supported || sending || queue.length === 0) return;
    sending = true;
    const batch = queue.slice(0, BATCH);
    try {
      if ((await api.events(ids, batch)) === UNSUPPORTED) {
        supported = false;
        queue = [];
      } else {
        queue = queue.slice(batch.length);
      }
    } catch (error) {
      logger.warn("events upload failed; retrying", error);
    } finally {
      sending = false;
    }
  };

  onRecord((event) => {
    if (!ids || !supported || !FORWARDED.has(event.type)) return;
    queue = [...queue, event].slice(-MAX_QUEUED);
  });

  return {
    start: (current: InterviewIds) => {
      ids = current;
      timer ??= setInterval(() => void flush(), FLUSH_MS);
    },
    stop: async () => {
      if (timer) clearInterval(timer);
      timer = null;
      await flush();
      ids = null;
      queue = [];
    },
  };
};
