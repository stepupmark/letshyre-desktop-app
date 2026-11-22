import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Fill } from "@/components/ui/motion";
import { FORGOT_STEPS, type ForgotStep } from "../../lib/forgot";
import { PageTitle } from "@/components/ui/page-title";

export function Frame({ step, children }: { step: ForgotStep; children: ReactNode }) {
  const { t } = useTranslation();
  const index = FORGOT_STEPS.indexOf(step);
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <img src="/logo.png" alt="LetsHyre" className="h-7 self-start" />
        <section className="flex flex-col gap-6 rounded-xl border bg-card p-6">
          <div className="flex flex-col gap-2">
            <div aria-hidden className="grid grid-cols-3 gap-1.5">
              {FORGOT_STEPS.map((each, i) => (
                <Fill
                  key={each}
                  amount={i <= index ? 1 : 0}
                  play={false}
                  className="h-1 rounded-full bg-muted"
                  fillClassName="bg-primary"
                />
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {t("forgot.stepOf", { step: index + 1 })}
            </p>
          </div>
          {children}
        </section>
      </div>
    </main>
  );
}

export function Heading({ title, lead }: { title: string; lead?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <PageTitle size="notice">{title}</PageTitle>
      {lead && <p className="text-sm text-pretty text-muted-foreground">{lead}</p>}
    </div>
  );
}
