import type { SessionStep } from "@shared/session/session-machine";

// Steps past rules belong to the interview window, which arrives in Phase 4.
const ROUTES: Record<SessionStep, string> = {
  idle: "/login",
  authenticated: "/dashboard",
  security: "/setup/security",
  permissions: "/setup/permissions",
  identity: "/setup/identity",
  role: "/setup/role",
  rules: "/setup/rules",
  locked: "/setup/rules",
  interviewing: "/setup/rules",
  submitting: "/setup/rules",
  done: "/dashboard",
};

export const routeForStep = (step: SessionStep): string => ROUTES[step];
