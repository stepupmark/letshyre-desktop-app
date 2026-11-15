import type { SessionStep } from "@shared/session/session-machine";

export const routeForStep = (step: SessionStep): string =>
  step === "idle" ? "/login" : "/dashboard";
