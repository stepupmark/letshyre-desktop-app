# 0009: Phase 5, fourth slice: voice activity detection

Date: 2026-11-15. Recorded answers are checked for speech on the device before they are
uploaded. Verified on Windows in the built app with Chromium's fake microphone (a tone) and
with a synthesized spoken sample fed in as the microphone.

## What it does

- Silero VAD v5 (2.3 MB, from `@ricky0123/vad-web`) runs on ONNX Runtime Web, WASM, single
  thread, in a dedicated worker. An `AudioWorklet` on a 16 kHz `AudioContext` sends it
  512-sample frames over its own `MessagePort`, so neither the page nor main sees the audio.
  The worklet also reports the level ten times a second for the meter.
- `shared/voice/speech.ts` turns per-frame probabilities into speech time and bounds: a frame
  at 0.5 or more is speech, runs shorter than three frames (~100 ms) are clicks or coughs, and
  under 0.5 s of speech in all is an empty take.
- The interview's voice answers and the identity voice sample show a live level meter and
  refuse an empty take with the existing "No sound was captured" message.
- If the model cannot load or answer within 5 seconds, the take is accepted as before; the
  check never blocks a candidate on its own failure.

## Costs

- The renderer gains the 15 MB WASM runtime and the model; both load only when recording
  starts. ONNX Runtime and the VAD package are dev dependencies, since Vite bundles what is
  used and the packaged app would otherwise carry their whole folders.
- The CSP allows `'wasm-unsafe-eval'` (WebAssembly compilation, not string evaluation).

## Verified here

- A tone-only take was refused (proving the model ran: a failed model would have accepted it).
- The spoken sample was accepted with the meter near full, uploaded, and the interview
  completed.
- The identity step uses the same code but was not driven through its screen here.

## Not yet

- Speech bounds are computed but not used to trim or sent; the backend has no field for them.
