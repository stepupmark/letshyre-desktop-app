import { join } from "node:path";
import { utilityProcess, type UtilityProcess } from "electron";
import { logger } from "./logger";

export type UtilityName = "sentinel" | "uploader";

export const startUtility = (name: UtilityName): UtilityProcess => {
  const child = utilityProcess.fork(join(__dirname, `${name}.cjs`), [], {
    serviceName: `proctor-${name}`,
  });
  child.once("spawn", () => logger.info(`${name} started (pid ${child.pid})`));
  child.once("exit", (code) => logger.warn(`${name} exited with code ${code}`));
  child.on("message", (message) => logger.info(`${name} says`, message));
  return child;
};
