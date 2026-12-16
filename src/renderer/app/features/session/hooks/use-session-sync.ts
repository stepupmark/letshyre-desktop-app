import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useRevalidator } from "react-router";
import { subscribe } from "@/lib/ipc-client";
import {
  isSetupStep,
  type SessionSnapshot,
  type SessionStep,
} from "@shared/session/session-machine";
import { getSession } from "../services/session.service";
import { useSessionStore } from "../stores/session.store";

const INTERVIEW_STEPS: readonly SessionStep[] = ["locked", "interviewing", "submitting", "done"];

const isInterviewStep = (step: SessionStep): boolean => INTERVIEW_STEPS.includes(step);

// Re-runs route guards whenever main moves the session, including forced logouts.
export function useSessionSync() {
  const { revalidate } = useRevalidator();
  const queryClient = useQueryClient();

  useEffect(() => {
    const apply = (snapshot: SessionSnapshot) => {
      const before = useSessionStore.getState().snapshot.step;
      useSessionStore.getState().setSnapshot(snapshot);
      if (snapshot.step === "idle") queryClient.clear();
      // A new setup starts from nothing; an old answer would flash before the refetch.
      else if (snapshot.step === "authenticated" && isSetupStep(before)) {
        queryClient.removeQueries({ predicate: (query) => query.meta?.["setup"] === true });
      }
      // An interview just ended: attempts left and score cards have changed.
      else if (isInterviewStep(before) && !isInterviewStep(snapshot.step)) {
        void queryClient.invalidateQueries();
      }
      void revalidate();
    };
    const unsubscribe = subscribe("session.changed", apply);
    // Main may have moved before this subscribed, e.g. a restored session that a loader's
    // first request found expired. Catch up once.
    const catchUp = async () => {
      const snapshot = await getSession();
      if (snapshot.step !== useSessionStore.getState().snapshot.step) apply(snapshot);
    };
    catchUp().catch(() => undefined);
    return unsubscribe;
  }, [queryClient, revalidate]);
}
