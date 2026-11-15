// Runs on the audio thread of a 16 kHz AudioContext. Hands Silero 512-sample frames over its
// own port to the VAD worker, and the page a level reading about ten times a second.

declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: typeof AudioWorkletProcessor): void;

const FRAME = 512;
const LEVEL_EVERY = Math.round(sampleRate / 10);

class VadCapture extends AudioWorkletProcessor {
  private frame = new Float32Array(FRAME);
  private filled = 0;
  private peak = 0;
  private sinceLevel = 0;
  private worker: MessagePort | null = null;

  constructor() {
    super();
    this.port.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
      if (data instanceof MessagePort) this.worker = data;
    });
    this.port.start();
  }

  process(inputs: Float32Array[][]): boolean {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (const sample of channel) {
      this.frame[this.filled++] = sample;
      this.peak = Math.max(this.peak, Math.abs(sample));
      if (this.filled === FRAME) {
        this.worker?.postMessage(this.frame, [this.frame.buffer]);
        this.frame = new Float32Array(FRAME);
        this.filled = 0;
      }
    }
    this.sinceLevel += channel.length;
    if (this.sinceLevel >= LEVEL_EVERY) {
      this.port.postMessage(this.peak);
      this.peak = 0;
      this.sinceLevel = 0;
    }
    return true;
  }
}

registerProcessor("vad-capture", VadCapture);
