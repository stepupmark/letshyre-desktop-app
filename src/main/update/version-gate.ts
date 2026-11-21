import { app } from "electron";
import { UNSUPPORTED, type ContractApi } from "@main/api/contract.api";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";

let required = false;

// Whether this build is older than the oldest one the server still accepts.
export const isUpdateRequired = (): boolean => required;

const parts = (text: string): number[] =>
  text
    .split(/[.-]/)
    .slice(0, 3)
    .map((part) => Number(part) || 0);

export const isOlder = (version: string, minimum: string): boolean => {
  const [a, b] = [parts(version), parts(minimum)];
  for (let i = 0; i < 3; i += 1) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) < (b[i] ?? 0);
  }
  return false;
};

// Asked at every sign-in. A server without the endpoint, or one that cannot be reached,
// leaves the last answer in place.
export const checkAllowedVersion = async (api: ContractApi): Promise<void> => {
  try {
    const minimum = await api.allowedVersion();
    if (minimum === UNSUPPORTED || !minimum) return;
    required = isOlder(app.getVersion(), minimum);
    if (required) record({ type: "update.required", minimum, version: app.getVersion() });
  } catch (error) {
    logger.warn("allowed version check failed", error);
  }
};
