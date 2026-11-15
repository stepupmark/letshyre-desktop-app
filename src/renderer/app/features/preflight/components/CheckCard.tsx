import { CircleAlert, CircleCheck, CircleHelp } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Verdict } from "@shared/policy/scan.schema";
import { cn } from "@/lib/cn";
import { CHECK_COPY } from "../lib/check-copy";

const ICONS = { pass: CircleCheck, fail: CircleAlert, unverified: CircleHelp } as const;

type CheckCardProps = { verdict: Verdict };

export function CheckCard({ verdict }: CheckCardProps) {
  const { t } = useTranslation();
  const copy = CHECK_COPY[verdict.id];
  const Icon = ICONS[verdict.status];

  const detail = (() => {
    if (verdict.status === "pass") return t(copy.clear);
    if (verdict.status === "unverified") {
      const key =
        verdict.id === "hdmi"
          ? "preflightResults.hdmiUnverified"
          : "preflightResults.checkUnverified";
      return t(key, { rescan: t("preflight.rescan") });
    }
    return t(copy.failing, { count: verdict.displayCount ?? 0 });
  })();

  return (
    <li className="flex gap-3 rounded-lg border bg-card p-4">
      <Icon
        aria-hidden
        className={cn(
          "mt-0.5 size-5 shrink-0",
          verdict.status === "pass" && "text-primary",
          verdict.status === "fail" && "text-destructive",
          verdict.status === "unverified" && "text-muted-foreground",
        )}
      />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-medium">{t(copy.title)}</p>
        <p className="text-sm text-muted-foreground">{detail}</p>
        {verdict.apps.length > 0 && (
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {verdict.apps.map((app) => (
              <li
                key={app.process}
                className="rounded-md border border-destructive-border bg-destructive-soft px-2 py-0.5 text-sm text-destructive"
              >
                {app.name}
              </li>
            ))}
          </ul>
        )}
        {verdict.status !== "pass" && (
          <p className="text-xs text-faint-foreground">{t(copy.why)}</p>
        )}
      </div>
    </li>
  );
}
