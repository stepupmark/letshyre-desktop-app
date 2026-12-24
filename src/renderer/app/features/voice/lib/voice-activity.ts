import type { SpeechSummary } from "@shared/voice/speech";
import workletUrl from "./vad-capture.worklet.ts?worker&url";

// Past this the model is treated as unavailable and the take is not judged.
const SUMMARY_TIMEOUT_MS = 5000;

type Reply = { ok: true; summary: SpeechSummary } | { ok: false; error: string };

const isReply = (value: unknown): value is Reply =>
  typeof value === "object" && value !== null && "ok" in value;

// Listens to a recording's stream: a live level for the meter and, at the end, how much of
// it was speech. A summary of null means it could not tell, which never blocks a candidate.
export const listenForSpeech = async (stream: MediaStream, onLevel?: (level: number) => void) => {
  const context = new AudioContext({ sampleRate: 16_000 });
  const worker = new Worker(new URL("./vad.worker.ts", import.meta.url), { type: "module" });
  try {
    await context.audioWorklet.addModule(workletUrl);
    const node = new AudioWorkletNode(context, "vad-capture");
    const channel = new MessageChannel();
    node.port.postMessage(channel.port1, [channel.port1]);
    worker.postMessage(channel.port2, [channel.port2]);
    node.port.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
      if (typeof data === "number") onLevel?.(data);
    });
    node.port.start();
    context.createMediaStreamSource(stream).connect(node);
  } catch (error) {
    // Chromium allows only a few live audio contexts, so a failed setup must not keep one.
    worker.terminate();
    void context.close().catch(() => undefined);
    throw error;
  }

  const ask = (message: "summary" | "window") =>
    new Promise<SpeechSummary | null>((resolve) => {
      const onReply = ({ data }: MessageEvent<unknown>) => {
        clearTimeout(timer);
        resolve(isReply(data) && data.ok ? data.summary : null);
      };
      const timer = setTimeout(() => {
        worker.removeEventListener("message", onReply);
        resolve(null);
      }, SUMMARY_TIMEOUT_MS);
      worker.addEventListener("message", onReply, { once: true });
      worker.postMessage(message);
    });

  return {
    // The speech since the last window, leaving the listener running.
    window: () => ask("window"),
    finish: async (): Promise<SpeechSummary | null> => {
      await context.close();
      const summary = await ask("summary");
      worker.terminate();
      return summary;
    },
  };
};
