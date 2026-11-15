import { redirect } from "react-router";
import type { SessionStep } from "@shared/session/session-machine";
import { getSession } from "../api/session.api";
import { useSessionStore } from "../stores/session.store";
import { routeForStep } from "./route-for-step";

// Route guard for clientLoaders: main's step decides which screen may show.
export const requireStep = async (allowed: readonly SessionStep[]) => {
  const snapshot = await getSession();
  useSessionStore.getState().setSnapshot(snapshot);
  if (!allowed.includes(snapshot.step)) throw redirect(routeForStep(snapshot.step));
  return snapshot;
};
