import type { CloseTarget } from "@shared/sentinel/close-plan";
import { invoke } from "@/lib/ipc-client";

export const runPreflight = () => invoke("preflight.run");

export const getGuard = () => invoke("guard.get");

export const checkGuard = () => invoke("guard.check");

export const getAppIcon = (target: CloseTarget) => invoke("apps.icon", target);

export const closeApp = (target: CloseTarget) => invoke("apps.close", target);
