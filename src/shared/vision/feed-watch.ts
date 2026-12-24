// Whether the camera picture itself is real, from the on-device thumbnail. A real sensor
// always shows some noise; a still photo fed through a virtual camera, or a frozen driver,
// shows none. A covered lens is near black.

export const FEED_HOLD_MS = 10_000;
// No frame for this long while live means the camera is gone.
export const FRAME_GAP_MS = 20_000;
const DARK_AT = 0.06;
const STILL_AT = 0.0002;

export type FeedState = "ok" | "frozen" | "covered";

export type FeedSample = { brightness: number; change: number };

// Returns the new state when it changes, otherwise null.
export const createFeedWatch = () => {
  let darkSince: number | null = null;
  let stillSince: number | null = null;
  let state: FeedState = "ok";
  return ({ brightness, change }: FeedSample, now: number): FeedState | null => {
    darkSince = brightness < DARK_AT ? (darkSince ?? now) : null;
    stillSince = change < STILL_AT ? (stillSince ?? now) : null;
    const next: FeedState =
      darkSince !== null && now - darkSince >= FEED_HOLD_MS
        ? "covered"
        : stillSince !== null && now - stillSince >= FEED_HOLD_MS
          ? "frozen"
          : "ok";
    if (next === state) return null;
    state = next;
    return next;
  };
};
