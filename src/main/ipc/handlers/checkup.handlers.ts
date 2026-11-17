import type { ContractApi } from "@main/api/contract.api";
import type { IpcHandlers } from "@main/ipc/ipc-router";
import { runCheckup } from "@main/support/checkup";
import type { DeviceGovernor } from "@main/vision/device-governor";

export const createCheckupHandlers = (
  contract: ContractApi,
  governor: DeviceGovernor,
): Pick<IpcHandlers, "checkup.run"> => ({
  "checkup.run": () => runCheckup(contract, governor),
});
