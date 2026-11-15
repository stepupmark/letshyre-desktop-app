import type { ScreenRecorder } from "@main/recording/screen-recorder";
import type { IpcHandlers } from "@main/ipc/ipc-router";

type RecordingChannels =
  "recording.config" | "recording.chunk" | "recording.failed" | "recording.stopped";

export const createRecordingHandlers = (
  recorder: ScreenRecorder,
): Pick<IpcHandlers, RecordingChannels> => ({
  "recording.config": async () => recorder.config(),
  "recording.chunk": async ({ bytes }) => recorder.chunk(bytes),
  "recording.failed": async ({ message }) => recorder.failed(message),
  "recording.stopped": async () => recorder.stopped(),
});
