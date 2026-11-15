import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useRevalidator } from "react-router";
import { subscribe } from "@/lib/ipc-client";
import { useSessionStore } from "../stores/session.store";

// Re-runs route guards whenever main moves the session, including forced logouts.
export function useSessionSync() {
  const { revalidate } = useRevalidator();
  const queryClient = useQueryClient();

  useEffect(
    () =>
      subscribe("session.changed", (snapshot) => {
        useSessionStore.getState().setSnapshot(snapshot);
        if (snapshot.step === "idle") queryClient.clear();
        void revalidate();
      }),
    [queryClient, revalidate],
  );
}
