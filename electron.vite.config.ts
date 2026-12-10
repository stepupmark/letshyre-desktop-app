import { defineConfig, loadEnv } from "electron-vite";
import { nativeFiles } from "./scripts/native-files";

const cjsOutput = {
  format: "cjs",
  entryFileNames: "[name].cjs",
  chunkFileNames: "chunks/[name]-[hash].cjs",
} as const;

// No renderer entry: React Router needs Vite's buildApp(), which electron-vite
// does not call. The renderer is built and served through vite.config.ts.
const config = {
  main: {
    resolve: { tsconfigPaths: true },
    define: { NATIVE_FILE_HASHES: JSON.stringify(nativeFiles()) },
    build: {
      outDir: "out/main",
      bytecode: true,
      rolldownOptions: {
        input: {
          main: "src/main/main.ts",
          sentinel: "src/utility/sentinel/sentinel.ts",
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
};

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode);
  const missing = ["MAIN_VITE_API_BASE_URL", "MAIN_VITE_AI_DETECTION_URL"].filter(
    (key) => !env[key],
  );
  if (command === "build" && mode === "production" && missing.length > 0) {
    throw new Error(`${missing.join(" and ")} required for a production build (see .env.example).`);
  }
  return config;
});
