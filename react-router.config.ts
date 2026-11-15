import type { Config } from "@react-router/dev/config";

export default {
  ssr: false,
  appDirectory: "src/renderer/app",
  buildDirectory: "out/renderer",
} satisfies Config;
