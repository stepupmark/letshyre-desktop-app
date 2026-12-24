import type { CameraState } from "@shared/vision/camera-incidents";

// Most drops are a USB or driver reset, so the first retries come quickly.
const RETRY_MS = [500, 1000, 2000, 4000];
const RETRY_MAX_MS = 5000;
// A camera muted for longer than this rarely comes back until it is opened again.
const MUTED_REOPEN_MS = 3000;

const release = (stream: MediaStream) => stream.getTracks().forEach((track) => track.stop());

type LiveCameraOptions = {
  open: () => Promise<MediaStream>;
  onStream: (stream: MediaStream) => void;
  report: (state: CameraState) => void;
};

// Keeps one camera open. A camera that drops out, stays muted or is busy at the start is
// opened again until it works, sooner when a device is plugged in.
export const createLiveCamera = ({ open, onStream, report }: LiveCameraOptions) => {
  let stream: MediaStream | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let opening = false;
  let stopped = false;
  let retries = 0;
  let told: CameraState | null = null;

  const tell = (state: CameraState) => {
    if (state !== told) report(state);
    told = state;
  };

  const retry = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void connect(), RETRY_MS[retries] ?? RETRY_MAX_MS);
    retries += 1;
  };

  // Released first: opening a camera that is still held returns the same dead picture.
  const drop = (lost: MediaStream) => {
    if (stopped || lost !== stream) return;
    release(lost);
    stream = null;
    retry();
  };

  const onLive = () => {
    clearTimeout(timer);
    retries = 0;
    tell("live");
  };

  const watch = (opened: MediaStream) => {
    const [track] = opened.getVideoTracks();
    if (!track) return;
    const onMute = () => {
      tell("muted");
      clearTimeout(timer);
      timer = setTimeout(() => drop(opened), MUTED_REOPEN_MS);
    };
    track.addEventListener("mute", onMute);
    track.addEventListener("unmute", onLive);
    track.addEventListener("ended", () => {
      tell("ended");
      drop(opened);
    });
    if (track.muted) onMute();
    else onLive();
  };

  async function connect() {
    if (stopped || stream || opening) return;
    opening = true;
    clearTimeout(timer);
    try {
      const opened = await open();
      if (stopped) return release(opened);
      stream = opened;
      watch(opened);
      onStream(opened);
    } catch (error) {
      if (stopped) return;
      const denied = error instanceof DOMException && error.name === "NotAllowedError";
      tell(denied ? "denied" : "ended");
      retry();
    } finally {
      opening = false;
    }
  }

  const onDeviceChange = () => {
    if (stream) return;
    retries = 0;
    void connect();
  };
  navigator.mediaDevices.addEventListener("devicechange", onDeviceChange);
  void connect();

  return {
    // An ended or muted camera still paints a picture, a black one, which proves nothing.
    isLive: (): boolean => {
      const track = stream?.getVideoTracks()[0];
      return track?.readyState === "live" && !track.muted;
    },
    stop: () => {
      stopped = true;
      clearTimeout(timer);
      navigator.mediaDevices.removeEventListener("devicechange", onDeviceChange);
      if (stream) release(stream);
    },
  };
};
