import type { ScreenRecorder } from "@main/recording/screen-recorder";
import type { IpcHandlers } from "@main/ipc/ipc-router";

type RecordingChannels =
  | "recording.config"
  | "recording.chunk"
  | "recording.alive"
  | "recording.sound"
  | "recording.failed"
  | "recording.stopped"
  | "recording.speech"
  | "recording.diskSpace"
  | "recording.progress";

export const createRecordingHandlers = (
  recorder: ScreenRecorder,
  onSpeech: (speechMs: number) => void,
): Pick<IpcHandlers, RecordingChannels> => ({
  "recording.config": async () => recorder.config(),
  "recording.chunk": async ({ bytes }) => recorder.chunk(bytes),
  "recording.alive": async () => recorder.alive(),
  "recording.sound": async ({ working }) => recorder.sound(working),
  "recording.failed": async ({ message, stopped }) => recorder.failed(message, stopped),
  "recording.stopped": async () => recorder.stopped(),
  "recording.speech": async ({ speechMs }) => onSpeech(speechMs),
  "recording.diskSpace": async () => ({ enough: await recorder.hasSpace() }),
  "recording.progress": async () => recorder.progress(),
});
