import { readdir, rm, stat } from "node:fs/promises";
import { release } from "node:os";
import { join } from "node:path";
import { app, clipboard, safeStorage } from "electron";
import { recentHttpFailures } from "@main/api/backend-client";
import { getConfig } from "@main/config/app-config";
import { record } from "@main/journal/event-journal";
import { protectedFile } from "@main/platform/protected-file";
import { openExternal } from "@main/security/external-links";

const count = async (dir: string, suffix: string) =>
  (await readdir(dir).catch((): string[] => [])).filter((name) => name.endsWith(suffix)).length;

// Clipboard diagnostics use explicit fields. Raw application logs stay on the machine.
export const copyDiagnostics = async (): Promise<void> => {
  const { apiBaseUrl, aiDetectionUrl } = getConfig();
  const lines = [
    `${app.getName()} ${app.getVersion()} (${app.isPackaged ? "packaged" : "development"})`,
    `${process.platform} ${release()} ${process.arch}, Electron ${process.versions.electron}`,
    `api ${new URL(apiBaseUrl).host}, vision ${new URL(aiDetectionUrl).host}`,
    `crash dumps ${await count(app.getPath("crashDumps"), ".dmp")}`,
    `journals ${await count(join(app.getPath("userData"), "journal"), ".journal")}`,
    "",
    ...recentHttpFailures(),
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
  await protectedFile(join(data, "session.enc")).purge();
  await rm(join(data, "pending-submission.enc.corrupt"), { force: true });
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
