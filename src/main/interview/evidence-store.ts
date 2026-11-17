import { join } from "node:path";
import { app } from "electron";
import type { ViolationCode } from "@shared/interview/violation-policy";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { protectedFile } from "@main/platform/protected-file";

// The camera frame behind each camera strike, encrypted on this computer so a reviewer or
// an appeal can see what was seen. Uploading it with the strike event waits on the backend.
export const saveEvidence = async (
  sessionId: string,
  code: ViolationCode,
  jpeg: Uint8Array,
): Promise<void> => {
  const name = `${Date.now()}-${code}.enc`;
  const file = protectedFile(join(app.getPath("userData"), "evidence", sessionId, name));
  if (await file.write(Buffer.from(jpeg).toString("base64"))) {
    record({ type: "evidence.saved", code, file: name });
  } else {
    logger.warn("OS keystore unavailable; strike evidence was not kept");
  }
};
