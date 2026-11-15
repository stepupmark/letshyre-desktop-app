import { invoke } from "@/lib/ipc-client";

export const runPreflight = () => invoke("preflight.run");

export const getGuard = () => invoke("guard.get");

export const checkGuard = () => invoke("guard.check");
