import { SETUP_STEPS, type SessionStep, type SetupStep } from "@shared/session/session-machine";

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

// The setup step whose page is showing, which can trail main's step while a page changes.
export const setupStepAt = (pathname: string): SetupStep | null =>
  pathname === "/setup/language"
    ? "authenticated"
    : (SETUP_STEPS.find((step) => ROUTES[step] === pathname) ?? null);
