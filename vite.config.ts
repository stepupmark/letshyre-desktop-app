import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  resolve: { tsconfigPaths: true },
  // Finds every dependency at dev server start. One found later reloads the page, which the
  // app window misses and stays blank.
  optimizeDeps: { entries: ["src/renderer/app/**/*.tsx"] },
  // The voice model's worker imports ONNX Runtime, which splits into chunks.
  worker: { format: "es" },
});
