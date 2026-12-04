import { join } from "node:path";
import { _electron, test } from "@playwright/test";

const root = join(import.meta.dirname, "../..");

export const launchDesktop = (args: string[] = [], env: NodeJS.ProcessEnv = {}) =>
  _electron.launch({
    args: [root, `--user-data-dir=${test.info().outputPath("profile")}`, ...args],
    env: { ...process.env, PROCTOR_FAKE_SCAN: "clean", ...env },
  });
