export const WIDTH = 1920;
export const HEIGHT = 540;
// No H.264: the server accepts it only in MP4, and these are WebM files.
const TYPES = ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp8", "video/webm"];

type Tile = { left: number; width: number };

export const pickMime = (): string =>
  TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";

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
