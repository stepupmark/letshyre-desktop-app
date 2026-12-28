export const WIDTH = 1920;
export const HEIGHT = 540;
const H264 = "video/webm;codecs=h264,opus";
const FALLBACKS = ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp8", "video/webm"];

type Tile = { left: number; width: number };

export const softwareMime = (): string =>
  FALLBACKS.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";

// Hardware H.264 when the device says it is power-efficient, otherwise VP8.
export const pickMime = async (fps: number, bitrate: number): Promise<string> => {
  if (MediaRecorder.isTypeSupported(H264)) {
    const info = await navigator.mediaCapabilities
      .encodingInfo({
        type: "record",
        video: {
          contentType: 'video/webm;codecs="avc1.42E01E"',
          width: WIDTH,
          height: HEIGHT,
          bitrate,
          framerate: fps,
        },
      })
      .catch(() => null);
    if (info?.powerEfficient) return H264;
  }
  return softwareMime();
};

export const playing = async (stream: MediaStream): Promise<HTMLVideoElement> => {
  const video = document.createElement("video");
  video.muted = true;
  video.srcObject = stream;
  await video.play();
  return video;
};

export const drawInto = (
  context: CanvasRenderingContext2D,
  video: HTMLVideoElement | null,
  tile: Tile,
) => {
  if (!video?.videoWidth) return;
  const scale = Math.min(tile.width / video.videoWidth, HEIGHT / video.videoHeight);
  const width = video.videoWidth * scale;
  const height = video.videoHeight * scale;
  context.drawImage(
    video,
    tile.left + (tile.width - width) / 2,
    (HEIGHT - height) / 2,
    width,
    height,
  );
};

export const release = (stream: MediaStream | null) =>
  stream?.getTracks().forEach((track) => track.stop());

export const openCamera = (cameraId: string | null) =>
  navigator.mediaDevices
    .getUserMedia({ video: cameraId ? { deviceId: { exact: cameraId } } : true, audio: false })
    .catch(() => null);

export const openMicrophone = (microphoneId: string | null) =>
  navigator.mediaDevices
    .getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        ...(microphoneId ? { deviceId: { exact: microphoneId } } : {}),
      },
      video: false,
    })
    .catch(() => null);
