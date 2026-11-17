import { CircleAlert, CircleCheck, CircleHelp } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Verdict } from "@shared/policy/scan.schema";
import { cn } from "@/lib/cn";
import { CHECK_COPY } from "../lib/check-copy";
import { ThreatList } from "./ThreatList";

const ICONS = { pass: CircleCheck, fail: CircleAlert, unverified: CircleHelp } as const;

type CheckCardProps = { verdict: Verdict; onClosed: () => void };

export function CheckCard({ verdict, onClosed }: CheckCardProps) {
  const { t } = useTranslation();
  const copy = CHECK_COPY[verdict.id];
  const Icon = ICONS[verdict.status];

  const detail = (() => {
    if (verdict.status === "pass") return t(copy.clear);
    if (verdict.status === "unverified") {
      const key =
        verdict.id === "hdmi"
          ? "preflightResults.hdmiUnverified"
          : verdict.id === "deep"
            ? "preflightResults.agentUnverified"
            : "preflightResults.checkUnverified";
      return t(key, { rescan: t("preflight.rescan") });
    }
    if (verdict.duplicate) return t("preflightResults.hdmiDuplicate");
    if (verdict.displayNames?.length) {
      return t("preflightResults.hdmiNamed", { names: verdict.displayNames.join(", ") });
    }
    return t(copy.failing, {
      count: verdict.displayCount ?? 0,
      n: verdict.threats?.length ?? 0,
      rescan: t("preflight.rescan"),
    });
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
        <ThreatList
          apps={verdict.apps}
          threats={verdict.threats}
          notices={verdict.notices}
          onClosed={onClosed}
        />
        {verdict.status !== "pass" && (
          <p className="text-xs text-faint-foreground">{t(copy.why)}</p>
        )}
      </div>
    </li>
  );
}
