import { useState, ViewTransition } from "react";
import { usePageMotion } from "@/lib/use-page-motion";
import { useTranslation } from "react-i18next";
import { Outlet, useNavigate } from "react-router";
import { SETUP_STEPS } from "@shared/session/session-machine";
import { DevicesReadyBadge } from "@/features/permissions";
import { GuardModal, useGuardSync } from "@/features/preflight";
import { requireStep, routeForStep, useSessionStore } from "@/features/session";
import {
  indicatorStage,
  LeaveSetupDialog,
  SetupHeader,
  useHoldHistoryButtons,
  useIdentityStageStore,
  useShownStep,
} from "@/features/setup";

export async function clientLoader() {
  await requireStep(SETUP_STEPS);
  return null;
}

const PAST_PERMISSIONS = new Set(["identity", "role", "rules"]);

export default function SetupLayout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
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
  const [leaveTo, setLeaveTo] = useState<(() => void) | null>(null);

  return (
    <div className="flex min-h-screen flex-col" data-setup>
      <SetupHeader
        current={indicatorStage(step, identityStage)}
        status={PAST_PERMISSIONS.has(step) && <DevicesReadyBadge />}
        onExit={() => setLeaveTo(() => () => void navigate(routeForStep("authenticated")))}
      />
      <main className="mx-auto flex w-full max-w-account flex-1 flex-col gap-4 px-4 pt-6 pb-4 sm:px-8 short:pt-3">
        {practice && (
          <p className="rounded-lg border bg-accent p-3 text-sm text-accent-foreground">
            <strong className="me-1.5">{t("practice.badge")}</strong>
            {t("practice.setupNote")}
          </p>
        )}
        <ViewTransition default={motion}>
          <Outlet />
        </ViewTransition>
      </main>
      <GuardModal />
      <LeaveSetupDialog go={leaveTo} onStay={() => setLeaveTo(null)} />
    </div>
  );
}
