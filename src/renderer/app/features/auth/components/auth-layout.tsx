import { ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Stage, StageLayout } from "@/components/stage";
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
    <main>
      <StageLayout
        split="even"
        stage={
          <Stage className="px-6 py-5 md:not-cramped:grid md:not-cramped:grid-rows-[auto_1fr_auto] md:not-cramped:gap-6 md:not-cramped:px-[clamp(1.5rem,3.5vw,5rem)] md:not-cramped:py-8">
            <header className="flex flex-wrap items-center justify-between gap-3">
              <img src="/logo.png" alt="LetsHyre" className="h-7 md:not-cramped:h-8" />
              <DisplayMenu />
            </header>
            <div
              aria-hidden="true"
              data-slot="auth-art"
              className="hidden w-full max-w-xl place-self-center md:not-cramped:block"
            >
              {resetStep ? <ResetScene step={resetStep} /> : <CandidateScene />}
            </div>
            <p className="hidden items-start gap-2.5 text-sm text-muted-foreground md:not-cramped:flex">
              <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-text" />
              {t("login.footSecured")}
            </p>
          </Stage>
        }
      >
        <div className="grid min-w-0 place-items-center px-6 py-10 md:not-cramped:px-10">
          <div className="flex w-full max-w-sm flex-col gap-7">{children}</div>
        </div>
      </StageLayout>
    </main>
  );
}
