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
  "interview.appClose",
  "interview.rendererGone",
  "interview.offline",
  "interview.longSend",
  "interview.signInNeeded",
  "interview.answerRefused",
  "interview.injectedInput",
  "interview.printScreen",
  "interview.startCancelledLate",
  "recording.failed",
  "recording.sound",
  "recording.uploadIncomplete",
  "recording.sessionLost",
  "camera.visionOutage",
  "camera.state",
  "camera.gazeShare",
  "camera.screenSeen",
  "media.captureCard",
  "media.microphoneChanged",
  "face.registerOverdue",
  "face.checksInterrupted",
  "recording.chunkLost",
  "identity.headTurnSkipped",
  "detection.flag",
  "detection.scanHealth",
  "interview.protectionInterrupted",
  "evidence.saved",
  "audio.speech",
  "answer.typing",
  "answer.quietVoice",
  "answer.skipped",
  "lockdown.rehomed",
  "app.childGone",
  "app.integrity",
  "network.apiCertificate",
  "window.unresponsive",
]);

// Sends those entries to the server's events endpoint as they happen, in batches. A server
// without the endpoint switches it off; the journal upload after submit still has them.
export const createServerEvents = (api: ContractApi) => {
  let stop: (() => Promise<void>) | null = null;

  return {
    start: (ids: InterviewIds, isActive: () => boolean) => {
      void stop?.();
      let queue: JournalEvent[] = [];
      let supported = true;
      let sending = false;
      const flush = async () => {
        if (!isActive() || !supported || sending || queue.length === 0) return;
        sending = true;
        const batch = queue.slice(0, BATCH);
        try {
          supported = (await api.events(ids, batch)) !== UNSUPPORTED;
          const acknowledged = new Set(batch);
          queue = supported ? queue.filter((event) => !acknowledged.has(event)) : [];
        } catch (error) {
          logger.warn("Interview events could not be sent", error);
        } finally {
          sending = false;
        }
      };
      const off = onRecord((event, scope) => {
        // Another interview's recording can still be uploading.
        if (scope && scope.sessionId !== ids.sessionId) return;
        if (supported && FORWARDED.has(event.type)) queue = [...queue, event].slice(-MAX_QUEUED);
      });
      const timer = setInterval(() => void flush(), FLUSH_MS);
      stop = async () => {
        off();
        clearInterval(timer);
        await flush();
      };
    },
    stop: async () => {
      const finish = stop;
      stop = null;
      await finish?.();
    },
  };
};
