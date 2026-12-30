import { useEffect } from "react";
import { listenForSpeech } from "@/features/voice";
import { invoke, invokeQuietly, subscribe } from "@/lib/ipc-client";
import { startCompositor } from "../lib/compositor";

const describe = (error: unknown) => (error instanceof Error ? error.message : String(error));
// Speech on the microphone is summed in windows this long and sent to main.
const SPEECH_WINDOW_MS = 60_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Someone dictating answers during a text question is heard here, not just in voice answers.
// One listener per microphone stream, so the model loads once, not once a window.
const watchSpeech = (stream: MediaStream, isStopping: () => boolean) => {
  const live = () => stream.getAudioTracks().some((track) => track.readyState === "live");
  const run = async () => {
    const listener = await listenForSpeech(stream, () => undefined);
    try {
      while (!isStopping() && live()) {
        await sleep(SPEECH_WINDOW_MS);
        const summary = await listener.window();
        if (summary) await invoke("recording.speech", { speechMs: summary.speechMs });
      }
    } finally {
      await listener.finish();
    }
  };
  void run().catch(() => undefined);
};

export function useRecorder() {
  useEffect(() => {
    let compositor: Awaited<ReturnType<typeof startCompositor>> | null = null;
    let stopping = false;
    let sends = Promise.resolve();
    const report = (message: string, stopped = false) =>
      invokeQuietly("recording.failed", { message: message.slice(0, 500), stopped });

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

    const offMicrophone = subscribe("media.microphoneChanged", ({ microphoneId }) =>
      compositor?.setMicrophone(microphoneId),
    );

    const begin = async () => {
      const [{ bitsPerSecond }, { recordingFps: fps }, { microphoneId, cameraId }] =
        await Promise.all([
          invoke("recording.config"),
          invoke("vision.config"),
          invoke("media.devices"),
        ]);
      // StrictMode runs this effect twice in development; only the second run may record.
      if (stopping) return;
      compositor = await startCompositor({
        fps,
        bitsPerSecond,
        microphoneId,
        cameraId,
        nextCapture: (source) => invoke("recording.nextCapture", { source }),
        onMicrophone: (stream) => {
          const label = stream.getAudioTracks()[0]?.label;
          if (label !== undefined) invokeQuietly("media.opened", { kind: "microphone", label });
          watchSpeech(stream, () => stopping);
        },
        onError: (message) => report(message),
        onChunk: (bytes) => {
          sends = sends
            .then(() => invoke("recording.chunk", { bytes: new Uint8Array(bytes) }))
            .catch((error: unknown) => report(describe(error)));
        },
      });
      if (stopping) await compositor.stop();
    };
    void begin().catch((error: unknown) => report(describe(error), true));

    return () => {
      offStop();
      offBitrate();
      offMicrophone();
      void stop();
    };
  }, []);
}
