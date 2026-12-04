import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import type { SessionStep } from "@shared/session/session-machine";
import { REFUSAL_KEYS } from "../lib/refusal-messages";
import { advanceMutation } from "../mutations/setup.mutations";

type RefusalKey = NonNullable<(typeof REFUSAL_KEYS)[keyof typeof REFUSAL_KEYS]>;

// Asks main to move on. Within setup, main's session.changed re-runs the route guards,
// which redirect to the next step; a page outside setup passes onAdvanced to navigate.
export function useAdvance(to: SessionStep) {
  const [refusalKey, setRefusalKey] = useState<RefusalKey | null>(null);
  const mutation = useMutation(advanceMutation());

  const advance = (onRefused?: () => void, onAdvanced?: () => void) => {
    setRefusalKey(null);
    mutation.mutate(to, {
      onSuccess: (result) => {
        if (result.ok) {
          onAdvanced?.();
          return;
        }
        setRefusalKey(REFUSAL_KEYS[result.refusal]);
        onRefused?.();
      },
      onError: () => setRefusalKey("dashboard.startUnavailable"),
    });
  };

  return { advance, refusalKey, isPending: mutation.isPending };
}
