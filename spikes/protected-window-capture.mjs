// Spike: can we still get frames of our own window once content protection hides
// it from screen capture? Run with: pnpm exec electron spikes/protected-window-capture.mjs
import { createServer } from "node:http";
import { app, BrowserWindow, desktopCapturer, screen, session } from "electron";

const STEP_TIMEOUT_MS = 8000;
const withTimeout = (promise, label) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(label + " timed out")), STEP_TIMEOUT_MS),
    ),
  ]);
const attempt = async (label, run) => {
  try {
    return await withTimeout(run(), label);
  } catch (error) {
    return `failed: ${error.message}`;
  }
};

const GREEN = { r: 0, g: 255, b: 0 };
const isGreen = ({ r, g, b }) => r < 60 && g > 200 && b < 60;

// Electron bitmaps are BGRA.
const centrePixel = (image) => {
  const { width, height } = image.getSize();
  const offset = (Math.floor(height / 2) * width + Math.floor(width / 2)) * 4;
  const bitmap = image.toBitmap();
  return { r: bitmap[offset + 2], g: bitmap[offset + 1], b: bitmap[offset] };
};

const screenPixelAtWindow = async (window) => {
  const display = screen.getDisplayMatching(window.getBounds());
  const { width, height } = display.size;
  const scale = display.scaleFactor;
  const [source] = await desktopCapturer.getSources({
    types: ["screen"],
    thumbnailSize: { width: width * scale, height: height * scale },
  });
  const bounds = window.getBounds();
  const x = Math.floor((bounds.x - display.bounds.x + bounds.width / 2) * scale);
  const y = Math.floor((bounds.y - display.bounds.y + bounds.height / 2) * scale);
  const size = source.thumbnail.getSize();
  const bitmap = source.thumbnail.toBitmap();
  const offset = (y * size.width + x) * 4;
  return { r: bitmap[offset + 2], g: bitmap[offset + 1], b: bitmap[offset] };
};

const tabStreamPixel = (window) =>
  window.webContents.executeJavaScript(
    `(async () => {
      window.__step = "getDisplayMedia";
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      window.__step = "play";
      const video = document.createElement("video");
      video.srcObject = stream;
      await video.play();
      window.__step = "first frame";
      await new Promise((resolve) => video.requestVideoFrameCallback(resolve));
      const canvas = new OffscreenCanvas(video.videoWidth, video.videoHeight);
      const context = canvas.getContext("2d");
      context.drawImage(video, 0, 0);
      const [r, g, b] = context.getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data;
      stream.getTracks().forEach((track) => track.stop());
      return { r, g, b, width: canvas.width, height: canvas.height };
    })()`,
    true,
  );

// Awaiting whenReady() at the top level of an ESM entry deadlocks: Electron
// fires ready only after this module has finished loading.
const run = async () => {
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    callback({ video: request.frame });
  });

  const window = new BrowserWindow({ width: 640, height: 480, alwaysOnTop: true });
  // getDisplayMedia needs a secure context, which a data: URL is not.
  const server = createServer((_request, response) => {
    response.setHeader("content-type", "text/html");
    // The spinner keeps the compositor producing frames; a static page yields none.
    response.end(
      `<body style="margin:0;background:rgb(${GREEN.r},${GREEN.g},${GREEN.b})">` +
        `<style>@keyframes s{to{transform:rotate(1turn)}}</style>` +
        `<div style="width:8px;height:8px;background:#000;animation:s 1s linear infinite"></div>`,
    );
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  await window.loadURL(`http://127.0.0.1:${server.address().port}/`);
  window.moveTop();
  await new Promise((resolve) => setTimeout(resolve, 1500));

  const results = {};
  results.screenBefore = await attempt("screen capture", async () =>
    isGreen(await screenPixelAtWindow(window)),
  );

  window.setContentProtection(true);
  await new Promise((resolve) => setTimeout(resolve, 1500));

  results.screenAfter = await attempt("screen capture", async () =>
    isGreen(await screenPixelAtWindow(window)),
  );
  results.capturePage = await attempt("capturePage", async () =>
    isGreen(centrePixel(await window.webContents.capturePage())),
  );
  results.tabStream = await attempt("tab stream", async () =>
    isGreen(await tabStreamPixel(window)),
  );

  console.log(JSON.stringify({ platform: process.platform, ...results }, null, 2));
};

app
  .whenReady()
  .then(run)
  .catch((error) => console.error(error))
  .finally(() => app.exit(0));
