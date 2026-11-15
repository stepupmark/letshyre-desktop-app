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
  useGuardSync();
  const step = useSessionStore((state) => state.snapshot.step);
  const current = step === "authenticated" ? "language" : step;

  return (
    <div className="min-h-screen">
      <header className="flex flex-col gap-4 border-b bg-card px-6 py-4">
        <img src="/logo.png" alt="LetsHyre" className="h-7 self-start" />
        {isIndicatorStep(current) && <StepIndicator current={current} />}
      </header>
      <main className="mx-auto max-w-3xl p-6">
        <Outlet />
      </main>
      <GuardModal />
    </div>
  );
}
