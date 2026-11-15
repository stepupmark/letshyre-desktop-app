import type { SessionStep } from "@shared/session/session-machine";

// Steps past rules belong to the interview window.
const ROUTES: Record<SessionStep, string> = {
  idle: "/login",
  authenticated: "/dashboard",
  security: "/setup/security",
  permissions: "/setup/permissions",
  identity: "/setup/identity",
  role: "/setup/role",
  rules: "/setup/rules",
  locked: "/interview",
  interviewing: "/interview",
  submitting: "/interview",
  done: "/interview",
};

export const routeForStep = (step: SessionStep): string => ROUTES[step];
