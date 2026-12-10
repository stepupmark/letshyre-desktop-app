import modelUrl from "@ricky0123/vad-web/dist/silero_vad_v5.onnx?url";
import * as ort from "onnxruntime-web/wasm";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { summarizeSpeech } from "@shared/voice/speech";

// Silero VAD v5 on single-threaded WASM, off the page's thread. Frames arrive straight from
// the audio worklet; the page only asks for summaries.

// The tail of the previous frame, so an onset across a frame boundary is seen whole.
const CONTEXT = 64;

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: wasmUrl };

const loading = ort.InferenceSession.create(modelUrl);
let state: ort.Tensor = new ort.Tensor("float32", new Float32Array(2 * 128), [2, 1, 128]);
const rate = new ort.Tensor("int64", [16_000n]);
let context = new Float32Array(CONTEXT);
const probabilities: number[] = [];
// Inference runs one frame at a time, in order.
let queue = Promise.resolve();

const infer = async (frame: Float32Array) => {
  const session = await loading;
  const input = new Float32Array(CONTEXT + frame.length);
  input.set(context, 0);
  input.set(frame, CONTEXT);
  context = frame.slice(-CONTEXT);
  const out = await session.run({
    input: new ort.Tensor("float32", input, [1, input.length]),
    state,
    sr: rate,
  });
  const next = out["stateN"];
  const probability = out["output"]?.data[0];
  if (next) state = next;
  probabilities.push(typeof probability === "number" ? probability : 0);
};

self.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
  if (data instanceof MessagePort) {
    data.addEventListener("message", ({ data: frame }: MessageEvent<unknown>) => {
      if (frame instanceof Float32Array) queue = queue.then(() => infer(frame));
    });
    data.start();
    return;
  }
  // "window" also starts a new count, so a long recording keeps one model loaded.
  if (data === "summary" || data === "window") {
    void queue
      .then(() => {
        const summary = summarizeSpeech(probabilities);
        if (data === "window") probabilities.length = 0;
        self.postMessage({ ok: true, summary });
        return undefined;
      })
      .catch((error: unknown) => self.postMessage({ ok: false, error: String(error) }));
  }
});
