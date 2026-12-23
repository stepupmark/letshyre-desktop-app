import type { ReactNode } from "react";
import type { MediaErrorKey } from "@/features/permissions";
import type { Readiness } from "@/features/readiness";
import type { IpcOutput } from "@shared/ipc/contract";

export type CheckupResult = {
  machine: IpcOutput<"checkup.run">;
  camera: MediaErrorKey | null;
  microphone: MediaErrorKey | null;
  readiness: Readiness;
};

export type CheckStatus = "good" | "warn" | "bad" | "unknown";

export type CheckId = "uplink" | "speed" | "power" | "disk" | "camera" | "microphone" | "screen";

export type Check = {
  id: CheckId;
  label: string;
  detail: string;
  value: string;
  status: CheckStatus;
  fix?: ReactNode;
};
