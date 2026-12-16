import { useLocation } from "react-router";
import { setupStepAt } from "@/features/session";

// The step on screen, not main's: a back or leave names this one.
export function useShownStep() {
  return setupStepAt(useLocation().pathname);
}
