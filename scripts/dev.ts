import { createServer as startElectron } from "electron-vite";
import { createServer as createRendererServer } from "vite";

const renderer = await createRendererServer({ server: { port: 5173, strictPort: true } });
await renderer.listen();

const url = renderer.resolvedUrls?.local[0];
if (!url) throw new Error("Renderer dev server has no local URL");
process.env["ELECTRON_RENDERER_URL"] = url;

await startElectron({ build: { watch: {} } }, {});
