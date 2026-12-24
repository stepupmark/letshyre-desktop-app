import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createLiveCamera } from "./live-camera";

class FakeTrack extends EventTarget {
  readyState = "live";
  muted = false;
  stop() {
    this.readyState = "ended";
  }
}

const camera = () => {
  const track = new FakeTrack();
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  return { track, stream: stream as unknown as MediaStream };
};

const unplug = (track: FakeTrack) => {
  track.readyState = "ended";
  track.dispatchEvent(new Event("ended"));
};

const devices = new EventTarget();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("navigator", { mediaDevices: devices });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const start = (open: () => Promise<MediaStream>) => {
  const states: string[] = [];
  const onStream = vi.fn();
  const live = createLiveCamera({ open, onStream, report: (state) => states.push(state) });
  return { live, states, onStream };
};

test("an unplugged camera is not judged, and comes back as soon as it is plugged in", async () => {
  const first = camera();
  let plugged = true;
  const open = vi.fn(async () => {
    if (!plugged) throw new Error("NotFoundError");
    return open.mock.calls.length === 1 ? first.stream : camera().stream;
  });
  const { live, states, onStream } = start(open);
  await vi.advanceTimersByTimeAsync(0);
  expect(live.isLive()).toBe(true);

  plugged = false;
  unplug(first.track);
  expect(live.isLive()).toBe(false);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(open.mock.calls.length).toBeGreaterThan(10);

  plugged = true;
  devices.dispatchEvent(new Event("devicechange"));
  await vi.advanceTimersByTimeAsync(0);
  expect(live.isLive()).toBe(true);
  expect(onStream).toHaveBeenCalledTimes(2);
  expect(states).toEqual(["live", "ended", "live"]);
  live.stop();
});

test("a camera another program holds at the start opens once it is free", async () => {
  let busy = true;
  const { live, states } = start(async () => {
    if (busy) throw new Error("NotReadableError");
    return camera().stream;
  });
  await vi.advanceTimersByTimeAsync(10_000);
  busy = false;
  await vi.advanceTimersByTimeAsync(5000);
  expect(live.isLive()).toBe(true);
  expect(states).toEqual(["ended", "live"]);
  live.stop();
});

test("a short mute is waited out; a long one lets go of the camera and opens it again", async () => {
  const first = camera();
  const open = vi.fn(async () => (open.mock.calls.length === 1 ? first.stream : camera().stream));
  const { live } = start(open);
  await vi.advanceTimersByTimeAsync(0);
  const mute = (muted: boolean) => {
    first.track.muted = muted;
    first.track.dispatchEvent(new Event(muted ? "mute" : "unmute"));
  };

  mute(true);
  expect(live.isLive()).toBe(false);
  await vi.advanceTimersByTimeAsync(2000);
  mute(false);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(open).toHaveBeenCalledTimes(1);

  mute(true);
  await vi.advanceTimersByTimeAsync(4000);
  expect(first.track.readyState).toBe("ended");
  expect(open).toHaveBeenCalledTimes(2);
  expect(live.isLive()).toBe(true);
  live.stop();
});

test("after stop nothing is reopened, and a camera still opening is let go", async () => {
  const late = camera();
  const open = vi.fn(async () => {
    await new Promise((resolve) => setTimeout(resolve, 100));
    return late.stream;
  });
  const { live } = start(open);
  live.stop();
  devices.dispatchEvent(new Event("devicechange"));
  await vi.advanceTimersByTimeAsync(20_000);
  expect(open).toHaveBeenCalledTimes(1);
  expect(late.track.readyState).toBe("ended");
});
