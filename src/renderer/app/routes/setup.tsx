import { ViewTransition } from "react";
import { type PageMotion, usePageMotion } from "@/lib/use-page-motion";
import { Outlet } from "react-router";
import { SETUP_STEPS } from "@shared/session/session-machine";
import { GuardModal, useGuardSync } from "@/features/preflight";
import { requireStep, useSessionStore } from "@/features/session";
import { SetupFrame, useHoldHistoryButtons, useShownStep } from "@/features/setup";

const SETUP_MOTION: Record<PageMotion, string> = {
  "page-fade": "page-fade",
  "page-forward": "setup-forward",
  "page-back": "setup-back",
};

export async function clientLoader() {
  await requireStep(SETUP_STEPS);
  return null;
}

export default function SetupLayout() {
  useGuardSync();
  useHoldHistoryButtons();
  // The page on screen, not main's step, which moves a moment before the page does.
  const shown = useShownStep();
  const mainStep = useSessionStore((state) => state.snapshot.step);
  const step = shown ?? mainStep;
  const practice = useSessionStore((state) => state.snapshot.practice);
  const motion = usePageMotion(
    "setup",
    SETUP_STEPS.findIndex((each) => each === step),
  );

  return (
    <>
      <SetupFrame step={step} practice={practice}>
        <ViewTransition default={SETUP_MOTION[motion]}>
          <Outlet />
        </ViewTransition>
      </SetupFrame>
      <GuardModal />
    </>
  );
}
