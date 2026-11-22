import { ViewTransition } from "react";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";
import { SETUP_STEPS } from "@shared/session/session-machine";
import { GuardModal, useGuardSync } from "@/features/preflight";
import { requireStep, useSessionStore } from "@/features/session";
import { isIndicatorStep, StepIndicator } from "@/features/setup";

export async function clientLoader() {
  await requireStep(SETUP_STEPS);
  return null;
}

export default function SetupLayout() {
  const { t } = useTranslation();
  useGuardSync();
  const step = useSessionStore((state) => state.snapshot.step);
  const practice = useSessionStore((state) => state.snapshot.practice);
  const current = step === "authenticated" ? "language" : step;

  return (
    <div className="min-h-screen">
      {isIndicatorStep(current) && (
        <header className="border-b bg-card">
          <div className="mx-auto flex h-16 max-w-4xl items-center px-6">
            <StepIndicator current={current} />
          </div>
        </header>
      )}
      <main className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
        {practice && (
          <p className="rounded-lg border bg-accent p-3 text-sm text-accent-foreground">
            <strong className="me-1.5">{t("practice.badge")}</strong>
            {t("practice.setupNote")}
          </p>
        )}
        {/* Each step moves on in reading direction; the step bar above stays still. */}
        <ViewTransition default="step-forward">
          <Outlet />
        </ViewTransition>
      </main>
      <GuardModal />
    </div>
  );
}
