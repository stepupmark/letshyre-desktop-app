import { openMicrophone, release } from "./compositor-media";

const RETRY_MS = 5000;

type SoundOptions = {
  // The microphone that passed the identity step; null opens the default.
  microphoneId: string | null;
  onMicrophone: (stream: MediaStream) => void;
  onWorking: (working: boolean) => void;
};

// One audio track for the whole recording, silent while no microphone works: chunks with and
// without a sound track may not join into one video.
export const createSound = ({ microphoneId, onMicrophone, onWorking }: SoundOptions) => {
  const context = new AudioContext();
  const output = new MediaStreamAudioDestinationNode(context, { channelCount: 1 });
  // With nothing connected the track carries no data at all, and the recorder waits for it.
  const silence = new ConstantSourceNode(context, { offset: 0 });
  silence.connect(output);
  silence.start();
  let chosen = microphoneId;
  let stream: MediaStream | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let onDefault = false;
  let working: boolean | null = null;
  let closed = false;

  const tell = (now: boolean) => {
    if (closed || now === working) return;
    working = now;
    onWorking(now);
  };

  const disconnect = () => {
    source?.disconnect();
    release(stream);
    source = null;
    stream = null;
  };

  const connect = async () => {
    if (closed || (stream && !onDefault)) return;
    const wanted = chosen;
    let opened = await openMicrophone(wanted);
    const fallBack = !opened && !stream && wanted !== null;
    if (fallBack) opened = await openMicrophone(null);
    if (closed || wanted !== chosen) return release(opened);
    if (!opened) {
      if (!stream) tell(false);
      return;
    }
    disconnect();
    stream = opened;
    onDefault = fallBack;
    source = context.createMediaStreamSource(opened);
    source.connect(output);
    opened.getAudioTracks()[0]?.addEventListener("ended", () => {
      if (closed || stream !== opened) return;
      disconnect();
      tell(false);
      reconnect();
    });
    onMicrophone(opened);
    tell(true);
  };

  // Queued, so a burst of device events opens the microphone once.
  let connecting = Promise.resolve();
  function reconnect() {
    connecting = connecting.then(connect).catch(() => tell(false));
  }
  const timer = setInterval(() => {
    if (!stream) reconnect();
  }, RETRY_MS);
  navigator.mediaDevices.addEventListener("devicechange", reconnect);
  reconnect();

  return {
    tracks: output.stream.getAudioTracks(),
    setMicrophone: (next: string) => {
      chosen = next;
      disconnect();
      reconnect();
    },
    close: () => {
      closed = true;
      clearInterval(timer);
      navigator.mediaDevices.removeEventListener("devicechange", reconnect);
      disconnect();
      void context.close().catch(() => undefined);
    },
  };
};
