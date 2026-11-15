// Turns Silero's per-frame speech probabilities into what a recording holds. A blip of a
// frame or two (a cough, a click) is not speech.

export const FRAME_MS = 32;
const SPEECH_AT = 0.5;
const MIN_RUN_FRAMES = 3;
// Less speech than this and the take is treated as empty.
export const MIN_SPEECH_MS = 500;

export type SpeechSummary = { speechMs: number; startMs: number | null; endMs: number | null };

export const summarizeSpeech = (probabilities: readonly number[]): SpeechSummary => {
  let frames = 0;
  let first: number | null = null;
  let last: number | null = null;
  let run = 0;
  const close = (end: number) => {
    if (run >= MIN_RUN_FRAMES) {
      frames += run;
      first ??= end - run;
      last = end;
    }
    run = 0;
  };
  probabilities.forEach((probability, index) => {
    if (probability >= SPEECH_AT) run += 1;
    else close(index);
  });
  close(probabilities.length);
  return {
    speechMs: frames * FRAME_MS,
    startMs: first === null ? null : first * FRAME_MS,
    endMs: last === null ? null : last * FRAME_MS,
  };
};

export const hasSpeech = (summary: SpeechSummary): boolean => summary.speechMs >= MIN_SPEECH_MS;
