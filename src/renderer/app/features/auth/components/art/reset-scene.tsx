// Adapted from the forgot-password illustration in letshyre-frontends.
import { Check, KeyRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import type { ForgotStep } from "../../lib/forgot";

export function ResetScene({ step }: { step: ForgotStep }) {
  const { t } = useTranslation();
  const sent = step !== "email";
  const verified = step === "password";
  const rows = [
    { label: "forgot.codeTitle", done: sent },
    { label: "forgot.verify", done: verified },
    { label: "forgot.save", done: false },
  ] as const;

  return (
    <div className="flex flex-col items-center gap-5 min-[48rem]:gap-8">
      <svg viewBox="0 0 160 170" className="auth-art-settle max-h-[25vh] w-36 overflow-visible">
        <circle cx={80} cy={96} r={74} className="fill-brand/5" />
        <path
          d="M50 82 V58 a30 30 0 0 1 60 0 V82"
          strokeWidth={11}
          strokeLinecap="round"
          className={cn(
            "fill-none stroke-foreground/60 transition-[translate] duration-500 ease-out",
            verified && "-translate-y-4",
          )}
        />
        <rect x={34} y={78} width={92} height={74} rx={18} className="fill-primary" />
        <circle cx={80} cy={108} r={9} className="fill-primary-foreground" />
        <rect x={76} y={110} width={8} height={20} rx={4} className="fill-primary-foreground" />
        {sent && (
          <g className="auth-art-pop">
            <circle cx={130} cy={70} r={18} className="fill-card stroke-border" />
            <KeyRound
              x={120}
              y={60}
              width={20}
              height={20}
              strokeWidth={2}
              className="text-brand-text"
            />
          </g>
        )}
      </svg>
      <div className="auth-art-reset-card w-full max-w-sm rounded-3xl border bg-card p-6 shadow-md">
        <p className="text-sm font-medium">{t("forgot.emailTitle")}</p>
        <p className="text-sm text-muted-foreground">{t("forgot.emailLabel")}</p>
        <ul className="mt-5 flex flex-col gap-3 border-t pt-5">
          {rows.map(({ label, done }) => (
            <li key={label} className="flex items-center gap-3 text-sm">
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full border transition-colors duration-300",
                  done && "border-transparent bg-primary text-primary-foreground",
                )}
              >
                {done && <Check className="auth-art-pop size-3.5" strokeWidth={3} />}
              </span>
              <span className={done ? "text-foreground" : "text-muted-foreground"}>{t(label)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
