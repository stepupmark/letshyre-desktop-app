import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useRevalidator } from "react-router";
import { subscribe } from "@/lib/ipc-client";
import type { SessionStep } from "@shared/session/session-machine";
import { useSessionStore } from "../stores/session.store";

const INTERVIEW_STEPS: readonly SessionStep[] = ["locked", "interviewing", "submitting", "done"];

const isInterviewStep = (step: SessionStep): boolean => INTERVIEW_STEPS.includes(step);

// Re-runs route guards whenever main moves the session, including forced logouts.
export function useSessionSync() {
  const { revalidate } = useRevalidator();
  const queryClient = useQueryClient();

  useEffect(
    () =>
      subscribe("session.changed", (snapshot) => {
        const before = useSessionStore.getState().snapshot.step;
        useSessionStore.getState().setSnapshot(snapshot);
        if (snapshot.step === "idle") queryClient.clear();
        // An interview just ended: attempts left and score cards have changed.
        else if (isInterviewStep(before) && !isInterviewStep(snapshot.step)) {
          void queryClient.invalidateQueries();
        }
        void revalidate();
      }),
    [queryClient, revalidate],
  );
}
