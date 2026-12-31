import { useEffect } from "react";
import { listenForSpeech } from "@/features/voice";
import { invoke, invokeQuietly, subscribe } from "@/lib/ipc-client";
import { startCompositor } from "../lib/compositor";

const describe = (error: unknown) => (error instanceof Error ? error.message : String(error));
// Speech on the microphone is summed in windows this long and sent to main.
const SPEECH_WINDOW_MS = 60_000;
// The last seconds are saved before a restart, unless the encoder no longer answers.
const FLUSH_MS = 3000;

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
    let live = false;
    let sends = Promise.resolve();
    const report = (message: string, stopped = false) =>
      invokeQuietly("recording.failed", { message: message.slice(0, 500), stopped });
    const reportStopped = async (message: string) => {
      await Promise.race([compositor?.stop().catch(() => undefined), sleep(FLUSH_MS)]);
      await sends;
      report(message, true);
    };

    const stop = async () => {
      if (stopping) return;
      stopping = true;
      await compositor?.stop().catch((error: unknown) => report(describe(error)));
      await sends;
      await invoke("recording.stopped").catch(() => undefined);
    };

    const offStart = subscribe("recording.start", () => {
      live = true;
      compositor?.goLive();
    });
    const offStop = subscribe("recording.stop", () => void stop());
    const offBitrate = subscribe("recording.setBitrate", ({ bitsPerSecond }) =>
      compositor?.setBitrate(bitsPerSecond),
    );

    const offMicrophone = subscribe("media.microphoneChanged", ({ microphoneId }) =>
      compositor?.setMicrophone(microphoneId),
    );

    const begin = async () => {
      const [{ bitsPerSecond, live: started }, { recordingFps: fps }, { microphoneId }] =
        await Promise.all([
          invoke("recording.config"),
          invoke("vision.config"),
          invoke("media.devices"),
        ]);
      // StrictMode runs this effect twice in development; only the second run may record.
      if (stopping) return;
      live ||= started;
      compositor = await startCompositor({
        fps,
        bitsPerSecond,
        microphoneId,
        live,
        onMicrophone: (stream) => {
          const label = stream.getAudioTracks()[0]?.label;
          if (label !== undefined) invokeQuietly("media.opened", { kind: "microphone", label });
          watchSpeech(stream, () => stopping);
        },
        onSound: (working) => invokeQuietly("recording.sound", { working }),
        onAlive: () => invokeQuietly("recording.alive"),
        onError: (message, stopped) => (stopped ? void reportStopped(message) : report(message)),
        onChunk: (bytes) => {
          sends = sends
            .then(() => invoke("recording.chunk", { bytes: new Uint8Array(bytes) }))
            .catch((error: unknown) => report(describe(error)));
        },
      });
      if (stopping) await compositor.stop();
      else if (live) compositor.goLive();
    };
    void begin().catch((error: unknown) => report(describe(error), true));

    return () => {
      offStart();
      offStop();
      offBitrate();
      offMicrophone();
      void stop();
    };
  }, []);
}
