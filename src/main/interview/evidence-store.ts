import { randomUUID } from "node:crypto";
import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { app } from "electron";
import type { ViolationCode } from "@shared/interview/violation-policy";
import { interviewFileKey, record, type InterviewScope } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { protectedFile } from "@main/platform/protected-file";

// The camera frame behind each camera strike, encrypted on this computer so a reviewer or
// an appeal can see what was seen. Uploaded after submit and deleted once the server has it.
const dirOf = (scope: InterviewScope) =>
  join(app.getPath("userData"), "evidence", interviewFileKey(scope));

// Each kept frame for the session, to upload; `remove` deletes it once the server has it.
export const listEvidence = async (scope: InterviewScope) => {
  const directory = dirOf(scope);
  const names = await readdir(directory).catch((error: unknown) => {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return [];
    throw error;
  });
  return names
    .filter((name) => name.endsWith(".enc"))
    .map((name) => {
      const file = protectedFile(join(directory, name));
      return {
        name: name.replace(/\.enc$/, ".jpg"),
        read: async () => {
          const text = await file.read(true);
          return text ? new Uint8Array(Buffer.from(text, "base64")) : null;
        },
        remove: () => rm(join(directory, name), { force: true }),
      };
    });
};

export const saveEvidence = async (
  scope: InterviewScope,
  code: ViolationCode,
  jpeg: Uint8Array,
): Promise<void> => {
  const name = `${Date.now()}-${code}-${randomUUID()}.enc`;
  const file = protectedFile(join(dirOf(scope), name));
  if (await file.write(Buffer.from(jpeg).toString("base64"))) {
    record({ type: "evidence.saved", code, file: name });
  } else {
    logger.warn("OS keystore unavailable; strike evidence was not kept");
  }
};
