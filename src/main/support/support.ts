import { readdir, readFile, rm } from "node:fs/promises";
import { release } from "node:os";
import { join } from "node:path";
import { app, clipboard, safeStorage, shell } from "electron";
import { getConfig } from "@main/config/app-config";
import { record } from "@main/journal/event-journal";

const LOG_LINES = 200;

const count = async (dir: string, suffix: string) =>
  (await readdir(dir).catch((): string[] => [])).filter((name) => name.endsWith(suffix)).length;

// What support needs to look into a problem, copied for the candidate to paste: versions,
// the hosts in use, crash and journal counts, and the end of the log. No answers, tokens or
// personal details are in any of these.
export const copyDiagnostics = async (): Promise<void> => {
  const { apiBaseUrl, aiDetectionUrl } = getConfig();
  const logs = app.getPath("logs");
  const log = await readFile(join(logs, "main.log"), "utf8").catch(() => "");
  const lines = [
    `${app.getName()} ${app.getVersion()} (${app.isPackaged ? "packaged" : "development"})`,
    `${process.platform} ${release()} ${process.arch}, Electron ${process.versions.electron}`,
    `api ${new URL(apiBaseUrl).host}, vision ${new URL(aiDetectionUrl).host}`,
    `crash dumps ${await count(app.getPath("crashDumps"), ".dmp")}`,
    `journals ${await count(join(app.getPath("userData"), "journal"), ".journal")}`,
    "",
    ...log.trimEnd().split("\n").slice(-LOG_LINES),
  ];
  await clipboard.writeText(lines.join("\n"));
  record({ type: "support.diagnosticsCopied" });
};

export const keystoreAvailable = (): Promise<boolean> => safeStorage.isAsyncEncryptionAvailable();

export const openPrivacyNotice = async (): Promise<void> => {
  const url = import.meta.env.MAIN_VITE_PRIVACY_URL;
  if (url?.startsWith("https://")) await shell.openExternal(url);
};

// Clears what a past interview left on a shared computer: strike frames, earlier journals
// and a saved sign-in. A recording or a submission the server has not taken yet is kept,
// because deleting it would lose the interview; those are counted instead.
export const removeLocalData = async (): Promise<{ keptUploads: number }> => {
  const data = app.getPath("userData");
  await rm(join(data, "evidence"), { recursive: true, force: true });
  await rm(join(data, "session.enc"), { force: true });
  const journals = join(data, "journal");
  const names = await readdir(journals).catch((): string[] => []);
  const newest = names
    .filter((name) => name.endsWith(".journal"))
    .toSorted()
    .at(-1);
  for (const name of names) {
    if (name === newest || name === "journal.key") continue;
    await rm(join(journals, name), { force: true });
  }
  const recordings = (await readdir(join(data, "recordings")).catch((): string[] => [])).filter(
    (name) => name !== "recording.key",
  ).length;
  const submission = (await readdir(data).catch((): string[] => [])).includes(
    "pending-submission.enc",
  );
  const keptUploads = recordings + (submission ? 1 : 0);
  record({ type: "support.localDataRemoved", keptUploads });
  return { keptUploads };
};
