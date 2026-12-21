import type { ContractApi } from "@main/api/contract.api";
import type { IpcHandlers } from "@main/ipc/ipc-router";
import { freeMegabytes, runCheckup } from "@main/support/checkup";
import type { DeviceGovernor } from "@main/vision/device-governor";

export const createCheckupHandlers = (
  contract: ContractApi,
  governor: DeviceGovernor,
): Pick<IpcHandlers, "checkup.run" | "checkup.disk"> => ({
  "checkup.run": () => runCheckup(contract, governor),
  "checkup.disk": async () => ({ freeMegabytes: await freeMegabytes() }),
});
