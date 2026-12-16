import { Lock, UserRoundPen } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import { cn } from "@/lib/cn";
import { CheckProfileAgain, OpenProfileWeb } from "./profile-gate-actions";

export function ProfileGateNote() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3 border-t bg-warning-muted px-6 py-4 @3xl:px-7">
      <div className="flex items-start gap-3">
        <Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
        <div className="flex flex-col gap-0.5 text-sm text-pretty">
          <p className="font-semibold text-warning">{t("profileGate.title")}</p>
          <p>{t("profileGate.note")}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 ps-7">
        <OpenProfileWeb />
        <CheckProfileAgain />
      </div>
    </div>
  );
}

export function ProfileGateCard() {
  const { t } = useTranslation();
  const titleId = useId();
  const steps = [
    { key: "profileGate.stepFinish", current: true },
    { key: "profileGate.stepCheck", current: false },
    { key: "profileGate.stepInterview", current: false },
  ] as const;

  return (
    <section
      aria-labelledby={titleId}
      className="grid gap-6 rounded-xl border border-warning/40 bg-card p-6 lg:p-7 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-warning-muted text-warning">
            <UserRoundPen aria-hidden className="size-5" />
          </span>
          <div className="flex flex-col gap-1">
            <SectionTitle id={titleId}>{t("profileGate.title")}</SectionTitle>
            <p className="max-w-[52ch] text-sm text-pretty text-muted-foreground">
              {t("profileGate.pageBody")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 @md:ps-14">
          <OpenProfileWeb />
          <CheckProfileAgain />
        </div>
      </div>

      <ol className="flex flex-col border-t pt-5 @3xl:border-s @3xl:border-t-0 @3xl:ps-6 @3xl:pt-0">
        {steps.map((step, index) => (
          <li key={step.key} className="relative flex gap-3 pb-5 last:pb-0">
            {index < steps.length - 1 && (
              <span aria-hidden className="absolute start-3.5 top-8 bottom-1 w-px bg-border" />
            )}
            <span
              aria-hidden
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold",
                step.current
                  ? "bg-warning text-primary-foreground"
                  : "border bg-card text-muted-foreground",
              )}
            >
              {index === steps.length - 1 ? <Lock className="size-3.5" /> : index + 1}
            </span>
            <span
              aria-current={step.current ? "step" : undefined}
              className={cn(
                "pt-1 text-sm",
                step.current ? "font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              {t(step.key)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
