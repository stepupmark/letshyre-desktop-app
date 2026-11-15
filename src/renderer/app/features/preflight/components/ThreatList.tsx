import { useTranslation } from "react-i18next";
import type { BlockedApp } from "@shared/policy/scan.schema";
import type { Threat } from "@shared/sentinel/threat.schema";
import { THREAT_HINTS, THREAT_LABELS } from "../lib/threat-copy";
import { CloseAppButton } from "./CloseAppButton";

type ThreatListProps = {
  apps?: readonly BlockedApp[] | undefined;
  threats?: readonly Threat[] | undefined;
  notices?: readonly string[] | undefined;
  onClosed: () => void;
};

// Everything a check found, each with a Close button where the app can be closed for them.
export function ThreatList({ apps = [], threats = [], notices = [], onClosed }: ThreatListProps) {
  const { t } = useTranslation();
  if (apps.length + threats.length + notices.length === 0) return null;
  // One process can show up for several reasons; it gets one Close button.
  const closable = new Set<number>();

  return (
    <ul className="mt-1 flex flex-col gap-2">
      {apps.map((app) => (
        <li key={app.process} className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium text-destructive">{app.name}</span>
          <CloseAppButton
            target={{ kind: "app", process: app.process }}
            name={app.name}
            onSettled={onClosed}
          />
        </li>
      ))}
      {threats.map((threat) => {
        const hint = THREAT_HINTS[threat.type];
        const closePid = threat.pid !== undefined && !closable.has(threat.pid) ? threat.pid : null;
        if (closePid !== null) closable.add(closePid);
        return (
          <li key={`${threat.type}:${threat.pid ?? threat.name}`} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-destructive">
                {t(THREAT_LABELS[threat.type])}
                {threat.name && `: ${threat.name}`}
              </span>
              {closePid !== null && (
                <CloseAppButton
                  target={{ kind: "pid", pid: closePid }}
                  name={threat.name}
                  onSettled={onClosed}
                />
              )}
            </div>
            {hint && <p className="text-xs text-muted-foreground">{t(hint)}</p>}
          </li>
        );
      })}
      {notices.map((notice) => (
        <li key={notice} className="flex flex-col gap-0.5">
          <span className="text-sm font-medium">
            {t("preflightResults.noticeVirtualCamera")}: {notice}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("preflightResults.noticeVirtualCameraHint")}
          </span>
        </li>
      ))}
    </ul>
  );
}
