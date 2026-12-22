import { ViewTransition } from "react";
import { type PageMotion, usePageMotion } from "@/lib/use-page-motion";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";
import { SETUP_STEPS } from "@shared/session/session-machine";
import { GuardModal, useGuardSync } from "@/features/preflight";
import { requireStep, useSessionStore } from "@/features/session";
import {
  indicatorStage,
  StepCounter,
  useHoldHistoryButtons,
  useIdentityStageStore,
  useShownStep,
} from "@/features/setup";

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
  const { t } = useTranslation();
  useGuardSync();
  useHoldHistoryButtons();
  // The page on screen, not main's step, which moves a moment before the page does.
  const shown = useShownStep();
  const mainStep = useSessionStore((state) => state.snapshot.step);
  const step = shown ?? mainStep;
  const identityStage = useIdentityStageStore((state) => state.stage);
  const practice = useSessionStore((state) => state.snapshot.practice);
  const motion = usePageMotion(
    "setup",
    SETUP_STEPS.findIndex((each) => each === step),
  );

  return (
    <div className="flex min-h-screen flex-col bg-card" data-setup>
      <main className="mx-auto flex w-full max-w-setup flex-1 flex-col gap-3 px-5 py-7 sm:px-8 sm:py-9 short:gap-2 short:py-5 cramped:py-3">
        {practice && (
          <p className="rounded-lg border bg-accent p-3 text-sm text-accent-foreground short:py-2 short:text-xs">
            <strong className="me-1.5">{t("practice.badge")}</strong>
            {t("practice.setupNote")}
          </p>
        )}
        <StepCounter current={indicatorStage(step, identityStage)} />
        <ViewTransition default={SETUP_MOTION[motion]}>
          <Outlet />
        </ViewTransition>
      </main>
      <GuardModal />
    </div>
  );
}
