import { createServer as startElectron } from "electron-vite";
import { createServer as createRendererServer } from "vite";

// Tools used while building this app stay out of the scan; PROCTOR_DEV_ALLOW=none scans them again.
process.env["PROCTOR_DEV_ALLOW"] ??= "chrome.exe,chatgpt.exe,claude.exe";
// The interview window can be screenshotted; PROCTOR_ALLOW_CAPTURE=0 blocks capture again.
process.env["PROCTOR_ALLOW_CAPTURE"] ??= "1";

const renderer = await createRendererServer({ server: { port: 5173, strictPort: true } });
await renderer.listen();

const url = renderer.resolvedUrls?.local[0];
if (!url) throw new Error("Renderer dev server has no local URL");
process.env["ELECTRON_RENDERER_URL"] = url;

await startElectron({ build: { watch: {} } }, {});
