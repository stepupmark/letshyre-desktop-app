import { join } from "node:path";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { cn } from "cn/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    // Full tables, so the committed file changes only when the theme does.
    cn({
      out: "src/renderer/app/lib/cn-tables.ts",
      css: "src/renderer/app/app.css",
      content: ["src/renderer/app/app.css"],
      full: true,
    }),
    tailwindcss(),
    reactRouter(),
  ],
  resolve: {
    tsconfigPaths: true,
    // components/ui imports cn from the package; it needs the app's sizes too.
    alias: [{ find: /^cn$/, replacement: join(import.meta.dirname, "src/renderer/app/lib/cn.ts") }],
  },
  // Finds every dependency at dev server start. One found later reloads the page, which the
  // app window misses and stays blank.
  optimizeDeps: { entries: ["src/renderer/app/**/*.tsx"] },
  // The voice model's worker imports ONNX Runtime, which splits into chunks.
  worker: { format: "es" },
});
