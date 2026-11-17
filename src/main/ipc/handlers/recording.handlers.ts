import type { ScreenRecorder } from "@main/recording/screen-recorder";
import type { IpcHandlers } from "@main/ipc/ipc-router";

type RecordingChannels =
  | "recording.config"
  | "recording.chunk"
  | "recording.failed"
  | "recording.stopped"
  | "recording.speech"
  | "recording.recapture"
  | "recording.diskSpace"
  | "recording.progress";

export const createRecordingHandlers = (
  recorder: ScreenRecorder,
  onSpeech: (speechMs: number) => void,
): Pick<IpcHandlers, RecordingChannels> => ({
  "recording.config": async () => recorder.config(),
  "recording.chunk": async ({ bytes }) => recorder.chunk(bytes),
  "recording.failed": async ({ message }) => recorder.failed(message),
  "recording.stopped": async () => recorder.stopped(),
  "recording.speech": async ({ speechMs }) => onSpeech(speechMs),
  "recording.recapture": async ({ source }) => recorder.recapture(source),
  "recording.diskSpace": async () => ({ enough: await recorder.hasSpace() }),
  "recording.progress": async () => recorder.progress(),
});
