import { useState, ViewTransition } from "react";
import { usePageMotion } from "@/lib/use-page-motion";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";
import { SETUP_STEPS } from "@shared/session/session-machine";
import { AccountBar } from "@/features/account";
import { GuardModal, useGuardSync } from "@/features/preflight";
import { requireStep, useSessionStore } from "@/features/session";
import {
  LeaveSetupDialog,
  SetupStepsBar,
  useHoldHistoryButtons,
  useShownStep,
} from "@/features/setup";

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
  const practice = useSessionStore((state) => state.snapshot.practice);
  const current = step === "authenticated" ? "language" : step;
  const motion = usePageMotion(
    "setup",
    SETUP_STEPS.findIndex((each) => each === step),
  );
  const [leaveTo, setLeaveTo] = useState<(() => void) | null>(null);

  return (
    <div className="flex min-h-screen flex-col" data-setup>
      <header className="border-b bg-card">
        <AccountBar className="max-w-account" confirmLeave={(go) => setLeaveTo(() => go)} />
        <SetupStepsBar current={current} />
      </header>
      <main className="mx-auto flex w-full max-w-account flex-1 flex-col gap-4 px-4 pt-5 pb-4 sm:px-8 short:pt-3">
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
