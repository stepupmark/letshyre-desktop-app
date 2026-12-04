import { redirect } from "react-router";
import type { SessionStep } from "@shared/session/session-machine";
import { getSession } from "../services/session.service";
import { useSessionStore } from "../stores/session.store";
import { routeForStep } from "../lib/route-for-step";

// Main's step decides which screen may show.
export const requireStep = async (allowed: readonly SessionStep[]) => {
  const snapshot = await getSession();
  useSessionStore.getState().setSnapshot(snapshot);
  if (!allowed.includes(snapshot.step)) throw redirect(routeForStep(snapshot.step));
  return snapshot;
};
