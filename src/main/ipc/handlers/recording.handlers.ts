import type { ScreenRecorder } from "@main/recording/screen-recorder";
import type { IpcHandlers } from "@main/ipc/ipc-router";

type RecordingChannels =
  | "recording.config"
  | "recording.chunk"
  | "recording.failed"
  | "recording.stopped"
  | "recording.speech";

export const createRecordingHandlers = (
  recorder: ScreenRecorder,
  onSpeech: (speechMs: number) => void,
): Pick<IpcHandlers, RecordingChannels> => ({
  "recording.config": async () => recorder.config(),
  "recording.chunk": async ({ bytes }) => recorder.chunk(bytes),
  "recording.failed": async ({ message }) => recorder.failed(message),
  "recording.stopped": async () => recorder.stopped(),
  "recording.speech": async ({ speechMs }) => onSpeech(speechMs),
});
