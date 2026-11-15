import { defineConfig } from "electron-vite";

const cjsOutput = {
  format: "cjs",
  entryFileNames: "[name].cjs",
  chunkFileNames: "chunks/[name]-[hash].cjs",
} as const;

// No renderer entry: React Router needs Vite's buildApp(), which electron-vite
// does not call. The renderer is built and served through vite.config.ts.
export default defineConfig({
  main: {
    resolve: { tsconfigPaths: true },
    build: {
      outDir: "out/main",
      bytecode: true,
      rolldownOptions: {
        input: {
          main: "src/main/main.ts",
          sentinel: "src/utility/sentinel/sentinel.ts",
          uploader: "src/utility/uploader/uploader.ts",
        },
        output: cjsOutput,
      },
    },
  },
  preload: {
    resolve: { tsconfigPaths: true },
    build: {
      outDir: "out/preload",
      // A sandboxed preload cannot require node_modules, so everything is inlined.
      isolatedEntries: true,
      externalizeDeps: false,
      rolldownOptions: {
        input: { app: "src/preload/app.preload.ts" },
        output: cjsOutput,
      },
    },
  },
});
