import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { InterviewRules } from "@shared/setup/setup.schema";
import { Loading } from "@/components/loading";
import { Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { emergencyKeys } from "@/lib/emergency-keys";
import { invokeQuietly } from "@/lib/ipc-client";

const STRIKES = ["window", "people", "devices", "screens", "camera", "apps"] as const;
const NEVERS = ["face", "light", "network"] as const;

function Row({ label, tone, children }: { label: string; tone?: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-2 border-t px-6 py-4 first:border-t-0 sm:grid-cols-[13.5rem_minmax(0,1fr)] short:py-3">
      <dt className={cn("font-medium", tone)}>{label}</dt>
      <dd className="text-sm leading-6 short:leading-5.5">{children}</dd>
    </div>
  );
}

type RulesTableProps = {
  limits: InterviewRules | undefined;
  loading: boolean;
  practice: boolean;
  recordedId: string;
  onRetry: () => void;
};

export function RulesTable({ limits, loading, practice, recordedId, onRetry }: RulesTableProps) {
  const { t } = useTranslation();
  const [before = "", after = ""] = t("rules.table.leave", { keys: "\u0000" }).split("\u0000");
  return (
    <Panel>
      <dl>
        <Row label={t("rules.table.ends")} tone="text-destructive">
          {limits ? (
            <>
              <p>{t("rules.table.endStrikes", { max: limits.strikes })}</p>
              <p>
                {t("rules.table.endFace", { inARow: limits.faceInARow, total: limits.faceTotal })}
              </p>
            </>
          ) : loading ? (
            <Loading label={t("rules.loading")}>
              <Skeleton className="h-5 w-80 max-w-full" />
            </Loading>
          ) : (
            <p>
              {t("rules.limitsLater")}{" "}
              <Button variant="link" className="h-auto p-0" onClick={onRetry}>
                {t("rules.retryLimits")}
              </Button>
            </p>
          )}
        </Row>
        <Row label={t("rules.table.strike")} tone="text-warning">
          <ul className="grid gap-x-6 sm:grid-cols-[auto_1fr]">
            {STRIKES.map((key) => (
              <li key={key}>{t(`rules.table.strikes.${key}`)}</li>
            ))}
          </ul>
          <p className="mt-1.5 text-muted-foreground short:mt-0.5">{t("rules.table.closing")}</p>
        </Row>
        <Row label={t("rules.table.never")} tone="text-success">
          <ul>
            {NEVERS.map((key) => (
              <li key={key}>{t(`rules.table.nevers.${key}`)}</li>
            ))}
          </ul>
        </Row>
        <Row label={t("rules.table.recorded")}>
          <span id={recordedId}>
            {t(practice ? "rules.table.recordedPractice" : "rules.table.recordedText")}
          </span>{" "}
          <Button
            variant="link"
            className="h-auto p-0"
            onClick={() => invokeQuietly("app.privacy")}
          >
            {t("rules.table.data")}
          </Button>
        </Row>
        <Row label={t("rules.table.stuck")}>
          {before}
          <span className="inline-flex items-center gap-1 align-middle">
            {emergencyKeys()
              .split(" + ")
              .map((key) => (
                <Kbd key={key}>{key}</Kbd>
              ))}
          </span>
          {after}
        </Row>
      </dl>
    </Panel>
  );
}
