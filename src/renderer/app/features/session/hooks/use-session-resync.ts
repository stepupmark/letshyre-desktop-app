import { useRevalidator } from "react-router";
import { getSession } from "../services/session.service";
import { useSessionStore } from "../stores/session.store";

// After a refused or failed move, catch up with main so the guards show its step.
export function useSessionResync() {
  const { revalidate } = useRevalidator();
  return async () => {
    const snapshot = await getSession().catch(() => null);
    if (snapshot) useSessionStore.getState().setSnapshot(snapshot);
    await revalidate();
  };
}
