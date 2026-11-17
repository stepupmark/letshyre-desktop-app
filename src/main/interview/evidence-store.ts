import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { app } from "electron";
import type { ViolationCode } from "@shared/interview/violation-policy";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { protectedFile } from "@main/platform/protected-file";

// The camera frame behind each camera strike, encrypted on this computer so a reviewer or
// an appeal can see what was seen. Uploaded after submit and deleted once the server has it.
const dirOf = (sessionId: string) => join(app.getPath("userData"), "evidence", sessionId);

// Each kept frame for the session, to upload; `remove` deletes it once the server has it.
export const listEvidence = async (sessionId: string) => {
  const names = await readdir(dirOf(sessionId)).catch(() => []);
  return names.map((name) => {
    const file = protectedFile(join(dirOf(sessionId), name));
    return {
      name: name.replace(/\.enc$/, ".jpg"),
      read: async () => {
        const text = await file.read();
        return text ? new Uint8Array(Buffer.from(text, "base64")) : null;
      },
      remove: () => rm(join(dirOf(sessionId), name), { force: true }),
    };
  });
};

export const saveEvidence = async (
  sessionId: string,
  code: ViolationCode,
  jpeg: Uint8Array,
): Promise<void> => {
  const name = `${Date.now()}-${code}.enc`;
  const file = protectedFile(join(dirOf(sessionId), name));
  if (await file.write(Buffer.from(jpeg).toString("base64"))) {
    record({ type: "evidence.saved", code, file: name });
  } else {
    logger.warn("OS keystore unavailable; strike evidence was not kept");
  }
};
