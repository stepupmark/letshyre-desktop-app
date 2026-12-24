import { CircleAlert, CircleCheck, CircleDashed, CircleHelp } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Verdict } from "@shared/policy/scan.schema";
import { IconTile } from "@/components/icon-tile";
import { Panel, PanelHeader } from "@/components/panel";
import { cn } from "@/lib/cn";
import { CHECK_COPY, SHOWN_CHECKS } from "../lib/check-copy";

// The scan reports once at the end, so every check waits together.
export function WaitingChecks() {
  const { t } = useTranslation();
  return (
    <Panel>
      <ul>
        {SHOWN_CHECKS.map(({ id, icon }) => (
          <li
            key={id}
            className="flex min-h-16 items-center gap-4 border-t px-6 py-2 first:border-t-0 short:min-h-13 short:py-1"
          >
            <IconTile icon={icon} className="short:size-8 short:[&_svg]:size-4.5" />
            <div className="min-w-0 flex-1">
              <p className="font-medium short:text-sm">{t(CHECK_COPY[id].title)}</p>
              <p className="text-sm text-muted-foreground short:text-note">
                {t(CHECK_COPY[id].why)}
              </p>
            </div>
            <CircleDashed aria-hidden strokeWidth={1.75} className="size-5 text-input" />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function ClearChecks() {
  const { t } = useTranslation();
  return (
    <Panel className="px-6 py-5">
      <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2 short:gap-y-3.5">
        {SHOWN_CHECKS.map(({ id }) => (
          <li key={id} className="flex gap-4">
            <CircleCheck
              aria-hidden
              strokeWidth={1.75}
              className="mt-0.5 size-5 shrink-0 text-success"
            />
            <div className="min-w-0">
              <p className="font-medium">{t(CHECK_COPY[id].title)}</p>
              <p className="text-sm text-muted-foreground">{t(CHECK_COPY[id].clear)}</p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const STATES = {
  pass: { icon: CircleCheck, tone: "text-success", label: null },
  fail: { icon: CircleAlert, tone: "text-destructive", label: "preflight.needsFix" },
  unverified: { icon: CircleHelp, tone: "text-warning", label: "preflight.didntFinish" },
} as const;

export function CheckSummary({ verdicts }: { verdicts: readonly Verdict[] }) {
  const { t } = useTranslation();
  const byId = new Map(verdicts.map((verdict) => [verdict.id, verdict.status]));
  const shown = SHOWN_CHECKS.flatMap(({ id }) => {
    const status = byId.get(id);
    return status ? [{ id, status }] : [];
  });
  const clear = shown.filter(({ status }) => status === "pass").length;
  return (
    <Panel>
      <PanelHeader title={t("preflight.checks")}>
        <span className="font-figures text-note text-muted-foreground">
          {t("preflight.clearCount", { clear, total: shown.length })}
        </span>
      </PanelHeader>
      <ul className="flex flex-col gap-5 px-6 py-5 short:gap-3.5 short:py-4">
        {shown.map(({ id, status }) => {
          const { icon: Icon, tone, label } = STATES[status];
          return (
            <li key={id} className={cn("flex items-center gap-3", label && "font-semibold")}>
              <Icon aria-hidden strokeWidth={1.75} className={cn("size-5 shrink-0", tone)} />
              <span className="text-sm">
                {t(CHECK_COPY[id].title)}
                {label && <span className="sr-only">. {t(label)}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
