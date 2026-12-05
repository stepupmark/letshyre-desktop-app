import { ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { DisplayMenu } from "@/features/display";
import type { ForgotStep } from "../lib/forgot";
import { CandidateScene } from "./art/candidate-scene";
import { ResetScene } from "./art/reset-scene";
import "./art/auth-art.css";

export function AuthLayout({
  children,
  resetStep,
}: {
  children: ReactNode;
  resetStep?: ForgotStep;
}) {
  const { t } = useTranslation();

  return (
    <main className="grid min-h-screen content-start bg-card min-[44rem]:grid-cols-2 min-[44rem]:content-stretch">
      <div className="bg-surface-tint px-6 py-5 min-[44rem]:grid min-[44rem]:grid-rows-[auto_1fr_auto] min-[44rem]:gap-6 min-[44rem]:px-[clamp(1.5rem,3.5vw,5rem)] min-[44rem]:py-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <img src="/logo.png" alt="LetsHyre" className="h-7 min-[44rem]:h-8" />
          <DisplayMenu />
        </header>
        <div
          aria-hidden="true"
          data-slot="auth-art"
          className="hidden w-full max-w-xl place-self-center min-[44rem]:block"
        >
          {resetStep ? <ResetScene step={resetStep} /> : <CandidateScene />}
        </div>
        <p className="hidden items-start gap-2.5 text-sm text-pretty text-muted-foreground min-[44rem]:flex">
          <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-text" />
          {t("login.footSecured")}
        </p>
      </div>
      <div className="grid min-w-0 place-items-center px-6 py-10 min-[44rem]:px-10">
        <div className="flex w-full max-w-sm flex-col gap-7">{children}</div>
      </div>
    </main>
  );
}
