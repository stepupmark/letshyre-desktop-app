import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { cn } from "@/lib/cn";
import { Fill } from "@/components/motion";
import { FORGOT_STEPS, type ForgotStep } from "../../lib/forgot";
import { PageTitle } from "@/components/page-title";
import { AuthLayout } from "../auth-layout";

const STEP_LABELS = {
  email: "forgot.emailLabel",
  code: "forgot.codeLabel",
  password: "forgot.newPassword",
} as const;

export function Frame({ step, children }: { step: ForgotStep; children: ReactNode }) {
  const { t } = useTranslation();
  const index = FORGOT_STEPS.indexOf(step);
  return (
    <AuthLayout resetStep={step}>
      <section className="flex flex-col gap-6">
        <Link
          to="/login"
          className="inline-flex min-h-8 items-center gap-2 self-start rounded-sm text-sm font-medium text-brand-text underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
        >
          <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
          {t("forgot.backToSignIn")}
        </Link>
        <ol aria-label={t("forgot.stepOf", { step: index + 1 })} className="grid grid-cols-3 gap-3">
          {FORGOT_STEPS.map((each, i) => (
            <li
              key={each}
              aria-current={each === step ? "step" : undefined}
              className="flex flex-col gap-2"
            >
              <Fill
                amount={i <= index ? 1 : 0}
                play={false}
                className="h-1 rounded-full bg-muted"
                fillClassName={i === index ? "bg-primary" : "bg-brand-text/45"}
              />
              <span
                className={cn(
                  "text-xs",
                  each === step ? "font-semibold text-foreground" : "text-muted-foreground",
                )}
              >
                {t(STEP_LABELS[each])}
              </span>
            </li>
          ))}
        </ol>
        {children}
      </section>
    </AuthLayout>
  );
}

export function Heading({ title, lead }: { title: string; lead?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <PageTitle size="page">{title}</PageTitle>
      {lead && <p className="text-sm text-pretty text-muted-foreground">{lead}</p>}
    </div>
  );
}
