import { execFile, execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import manifest from "../package.json" with { type: "json" };

// Starts the packaged Windows app and fails unless its sign-in window opens.
const LAUNCH_MS = 60_000;
const run = promisify(execFile);

// A packaged app always uses the real profile, so this stays on throwaway CI machines.
if (!process.env["CI"]) throw new Error("check-launch runs only in CI");

const app = resolve(join("dist", "win-unpacked", `${manifest.productName}.exe`));
if (!existsSync(app)) throw new Error(`${app} was not built`);

const child = spawn(app, { stdio: "ignore" });
const windowTitle = async (): Promise<string> => {
  const { stdout } = await run("powershell", [
    "-NoProfile",
    "-Command",
    `(Get-Process -Id ${child.pid} -ErrorAction SilentlyContinue).MainWindowTitle`,
  ]).catch(() => ({ stdout: "" }));
  return stdout.trim();
};

let title = "";
try {
  const until = Date.now() + LAUNCH_MS;
  while (!title.startsWith("Sign in") && child.exitCode === null && Date.now() < until) {
    await new Promise((done) => setTimeout(done, 1000));
    title = await windowTitle();
  }
} finally {
  if (child.exitCode === null) execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
}
if (!title.startsWith("Sign in"))
  throw new Error(`The packaged app did not open its sign-in window (title: "${title}")`);
console.log(`The packaged app opened "${title}"`);
