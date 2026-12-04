import { ViewTransition } from "react";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";
import { SETUP_STEPS } from "@shared/session/session-machine";
import { DisplayMenu } from "@/features/display";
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
    <div className="min-h-screen" data-setup>
      {isIndicatorStep(current) && (
        <header className="border-b bg-card">
          <div className="mx-auto flex min-h-16 max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-2 sm:flex-nowrap">
            <StepIndicator current={current} />
            <DisplayMenu />
          </div>
        </header>
      )}
      <main className="mx-auto flex max-w-4xl flex-col gap-5 px-6 pt-6 pb-4">
        {practice && (
          <p className="rounded-lg border bg-accent p-3 text-sm text-accent-foreground">
            <strong className="me-1.5">{t("practice.badge")}</strong>
            {t("practice.setupNote")}
          </p>
        )}
        <ViewTransition default="step-forward">
          <Outlet />
        </ViewTransition>
      </main>
      <GuardModal />
    </div>
  );
}
