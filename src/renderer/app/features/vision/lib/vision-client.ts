import type { VisionReply, VisionRequest } from "./vision.worker";

// A frame the worker has not answered by then is given up on.
const REPLY_TIMEOUT_MS = 5000;

type Watched = Extract<VisionReply, { type: "watched" }>;

// Talks to the vision worker one request at a time per id; frames are transferred, never
// copied.
export const createVisionClient = () => {
  const worker = new Worker(new URL("./vision.worker.ts", import.meta.url), { type: "module" });
  const pending = new Map<number, (reply: VisionReply | null) => void>();
  let nextId = 0;
  let onLoad: ((reply: VisionReply) => void) | null = null;

  worker.addEventListener("message", ({ data }: MessageEvent<VisionReply>) => {
    if (data.type === "ready" || data.type === "loadFailed") {
      onLoad?.(data);
      return;
    }
    pending.get(data.id)?.(data);
    pending.delete(data.id);
  });

  const ask = (request: VisionRequest, frame: ImageBitmap): Promise<VisionReply | null> =>
    new Promise((resolve) => {
      const id = "id" in request ? request.id : 0;
      const timer = setTimeout(() => {
        pending.delete(id);
        resolve(null);
      }, REPLY_TIMEOUT_MS);
      pending.set(id, (reply) => {
        clearTimeout(timer);
        resolve(reply);
      });
      worker.postMessage(request, [frame]);
    });

  return {
    // Resolves to whether the phone watch could load, or null when nothing did.
    load: (phoneWatch: boolean): Promise<boolean | null> =>
      new Promise((resolve) => {
        onLoad = (reply) => resolve(reply.type === "ready" ? reply.phoneWatch : null);
        worker.postMessage({ type: "load", phoneWatch } satisfies VisionRequest);
      }),

    encode: async (frame: ImageBitmap, quality: number): Promise<Uint8Array | null> => {
      const reply = await ask({ type: "encode", id: ++nextId, frame, quality }, frame);
      return reply?.type === "encoded" ? reply.jpeg : null;
    },

    watch: async (frame: ImageBitmap, at: number, phone: boolean): Promise<Watched | null> => {
      const reply = await ask({ type: "watch", id: ++nextId, frame, at, phone }, frame);
      return reply?.type === "watched" ? reply : null;
    },

    close: () => worker.terminate(),
  };
};

export type VisionClient = ReturnType<typeof createVisionClient>;
