import { readdir, readFile, rm, stat } from "node:fs/promises";
import { release } from "node:os";
import { join } from "node:path";
import { app, clipboard, safeStorage } from "electron";
import { getConfig } from "@main/config/app-config";
import { record } from "@main/journal/event-journal";
import { openExternal } from "@main/security/external-links";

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

export const openPrivacyNotice = (): Promise<void> => openExternal("privacyNotice");

export const removeLocalData = async (): Promise<{ keptUploads: number }> => {
  const data = app.getPath("userData");
  const hasSubmission = await stat(join(data, "pending-submission.enc")).then(
    () => true,
    (error: unknown) => {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") return false;
      throw error;
    },
  );
  const reviews = await count(join(data, "review"), ".enc");
  const keepEvidence = hasSubmission || reviews > 0;
  if (!keepEvidence) await rm(join(data, "evidence"), { recursive: true, force: true });
  await rm(join(data, "session.enc"), { force: true });
  const journals = join(data, "journal");
  const names = await readdir(journals).catch((): string[] => []);
  const newest = names
    .filter((name) => name.endsWith(".journal") && !name.startsWith("interview-"))
    .toSorted()
    .at(-1);
  for (const name of names) {
    if (name === newest || name === "journal.key") continue;
    if (keepEvidence && name.startsWith("interview-")) continue;
    await rm(join(journals, name), { force: true });
  }
  const recordings = (await readdir(join(data, "recordings")).catch((): string[] => [])).filter(
    (name) => name !== "recording.key",
  ).length;
  const keptUploads = recordings + reviews + (hasSubmission ? 1 : 0);
  record({ type: "support.localDataRemoved", keptUploads });
  return { keptUploads };
};
