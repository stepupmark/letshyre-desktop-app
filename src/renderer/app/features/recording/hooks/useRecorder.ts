import { useEffect } from "react";
import { invoke, subscribe } from "@/lib/ipc-client";
import { startCompositor } from "../lib/compositor";

const describe = (error: unknown) => (error instanceof Error ? error.message : String(error));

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
      const [{ bitsPerSecond }, { recordingFps: fps }, { microphoneId }] = await Promise.all([
        invoke("recording.config"),
        invoke("vision.config"),
        invoke("media.devices"),
      ]);
      compositor = await startCompositor({
        fps,
        bitsPerSecond,
        microphoneId,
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
      if (stopping) await compositor.stop();
    };
    void begin().catch((error: unknown) => report(describe(error)));

    return () => {
      offStop();
      offBitrate();
    };
  }, []);
}
