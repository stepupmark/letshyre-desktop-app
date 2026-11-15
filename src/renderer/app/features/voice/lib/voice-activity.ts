import type { SpeechSummary } from "@shared/voice/speech";
import workletUrl from "./vad-capture.worklet.ts?worker&url";

// Past this the model is treated as unavailable and the take is not judged.
const SUMMARY_TIMEOUT_MS = 5000;

type Reply = { ok: true; summary: SpeechSummary } | { ok: false; error: string };

const isReply = (value: unknown): value is Reply =>
  typeof value === "object" && value !== null && "ok" in value;

// Listens to a recording's stream: a live level for the meter and, at the end, how much of
// it was speech. A summary of null means it could not tell, which never blocks a candidate.
export const listenForSpeech = async (stream: MediaStream, onLevel: (level: number) => void) => {
  const context = new AudioContext({ sampleRate: 16_000 });
  await context.audioWorklet.addModule(workletUrl);
  const node = new AudioWorkletNode(context, "vad-capture");
  const worker = new Worker(new URL("./vad.worker.ts", import.meta.url), { type: "module" });
  const channel = new MessageChannel();
  node.port.postMessage(channel.port1, [channel.port1]);
  worker.postMessage(channel.port2, [channel.port2]);
  node.port.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
    if (typeof data === "number") onLevel(data);
  });
  node.port.start();
  context.createMediaStreamSource(stream).connect(node);

  return {
    finish: async (): Promise<SpeechSummary | null> => {
      await context.close();
      const reply = await new Promise<unknown>((resolve) => {
        const timer = setTimeout(() => resolve(null), SUMMARY_TIMEOUT_MS);
        worker.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
          clearTimeout(timer);
          resolve(data);
        });
        worker.postMessage("summary");
      });
      worker.terminate();
      return isReply(reply) && reply.ok ? reply.summary : null;
    },
  };
};

export type SpeechListener = Awaited<ReturnType<typeof listenForSpeech>>;
