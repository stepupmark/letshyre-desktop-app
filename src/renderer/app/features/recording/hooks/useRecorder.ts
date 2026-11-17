import { useEffect } from "react";
import { listenForSpeech } from "@/features/voice";
import { invoke, subscribe } from "@/lib/ipc-client";
import { startCompositor } from "../lib/compositor";

const describe = (error: unknown) => (error instanceof Error ? error.message : String(error));
// Speech on the microphone is summed in windows this long and sent to main.
const SPEECH_WINDOW_MS = 60_000;

// Someone dictating answers during a text question is heard here, not just in voice answers.
const watchSpeech = (stream: MediaStream, isStopping: () => boolean) => {
  const window = async () => {
    const listener = await listenForSpeech(stream, () => undefined);
    await new Promise((resolve) => setTimeout(resolve, SPEECH_WINDOW_MS));
    const summary = await listener.finish();
    if (summary) await invoke("recording.speech", { speechMs: summary.speechMs });
  };
  const loop = async () => {
    while (!isStopping()) await window();
  };
  void loop().catch(() => undefined);
};

// Runs the recording for as long as main keeps the recorder window open.
export function useRecorder() {
  useEffect(() => {
    let compositor: Awaited<ReturnType<typeof startCompositor>> | null = null;
    let stopping = false;
    // Chunks go to main one at a time, in order.
    let sends = Promise.resolve();
    const report = (message: string) =>
      void invoke("recording.failed", { message }).catch(() => undefined);

    const stop = async () => {
      if (stopping) return;
      stopping = true;
      await compositor?.stop().catch((error: unknown) => report(describe(error)));
      await sends;
      await invoke("recording.stopped").catch(() => undefined);
    };

    const offStop = subscribe("recording.stop", () => void stop());
    const offBitrate = subscribe("recording.setBitrate", ({ bitsPerSecond }) =>
      compositor?.setBitrate(bitsPerSecond),
    );

    const begin = async () => {
      const [{ bitsPerSecond }, { recordingFps: fps }, { microphoneId, cameraId }] =
        await Promise.all([
          invoke("recording.config"),
          invoke("vision.config"),
          invoke("media.devices"),
        ]);
      compositor = await startCompositor({
        fps,
        bitsPerSecond,
        microphoneId,
        cameraId,
        recapture: (source) => invoke("recording.recapture", { source }),
        onError: report,
        onChunk: (bytes) => {
          sends = sends
            .then(() => invoke("recording.chunk", { bytes: new Uint8Array(bytes) }))
            .catch((error: unknown) => report(describe(error)));
        },
      });
      const label = compositor.microphoneLabel;
      if (label !== null) {
        void invoke("media.opened", { kind: "microphone", label }).catch(() => undefined);
      }
      if (compositor.microphone) watchSpeech(compositor.microphone, () => stopping);
      if (stopping) await compositor.stop();
    };
    void begin().catch((error: unknown) => report(describe(error)));

    return () => {
      offStop();
      offBitrate();
    };
  }, []);
}
