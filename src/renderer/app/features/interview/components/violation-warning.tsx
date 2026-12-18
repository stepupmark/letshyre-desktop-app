import { useMutation } from "@tanstack/react-query";
import { AppWindow, ShieldAlert, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { VIOLATION_COOLDOWN_MS } from "@shared/interview/violation-policy";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DoneMark, Fill } from "@/components/motion";
import { useCountdown } from "@/lib/use-countdown";
import { dismissWarningMutation } from "../mutations/interview.mutations";
import { IDENTITY_COPY, OBJECT_NAMES, VIOLATION_COPY } from "../lib/interview-copy";

// Seconds until a problem left in place counts again, from when the warning opened.
function useRestrikeIn(): number {
  const [restrikeAt] = useState(() => Date.now() + VIOLATION_COOLDOWN_MS);
  return useCountdown(restrikeAt);
}

function LiveState({ still }: { still: boolean }) {
  const { t } = useTranslation("interview");
  const seconds = useRestrikeIn();
  if (!still) {
    return (
      <p className="flex items-center gap-1.5 text-sm font-medium text-success" role="status">
        <DoneMark className="size-4" />
        {t("violationWarning.resolved")}
      </p>
    );
  }
  return (
    <p className="text-sm text-muted-foreground" role="status">
      {t("violationWarning.stillDetected")} ·{" "}
      {seconds > 0
        ? t("inInterview.held.restrikeIn", { time: `${seconds}s` })
        : t("inInterview.held.restrikeNow")}
    </p>
  );
}

// Camera strikes name what was seen in the message, not as a list of apps.
const CAMERA_CODES = new Set(["no_face", "multiple_faces", "phone", "device"]);

const isObjectLabel = (label: string): label is keyof typeof OBJECT_NAMES => label in OBJECT_NAMES;

type ViolationWarningProps = { warning: NonNullable<InterviewView["warning"]> };

// Main has already counted it; dismissing only hides the dialog.
export function ViolationWarning({ warning }: ViolationWarningProps) {
  const { t, i18n } = useTranslation("interview");
  const dismiss = useMutation(dismissWarningMutation());
  const confirmRef = useRef<HTMLButtonElement>(null);
  const isStrike = warning.kind === "strike";
  const copy = isStrike ? VIOLATION_COPY[warning.code] : IDENTITY_COPY;
  const isDevice = isStrike && warning.code === "device";
  const objects = isDevice
    ? new Intl.ListFormat(i18n.language, { type: "conjunction" }).format(
        warning.apps.filter(isObjectLabel).map((label) => t(OBJECT_NAMES[label])),
      )
    : "";
  const apps = isStrike && !CAMERA_CODES.has(warning.code) ? warning.apps : [];
  const Icon = isStrike ? TriangleAlert : ShieldAlert;

  return (
    <Dialog open disablePointerDismissal>
      <DialogContent
        role="alertdialog"
        initialFocus={confirmRef}
        showCloseButton={false}
        className="gap-0 p-0 sm:max-w-lg"
      >
        <div className="flex items-start gap-4 p-6">
          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-destructive-muted text-destructive">
            <Icon aria-hidden className="size-5" />
          </span>
          <div className="flex min-w-0 flex-col gap-1.5">
            <DialogTitle className="text-section">{t(copy.title)}</DialogTitle>
            <DialogDescription className="text-pretty">
              {t(copy.description, { object: objects })}
            </DialogDescription>
          </div>
        </div>

        <div className="flex flex-col gap-5 px-6 pb-6">
          {apps.length > 0 && (
            <section aria-labelledby="violation-found" className="flex flex-col gap-2">
              <h3 id="violation-found" className="text-xs font-medium text-muted-foreground">
                {t("violationWarning.detected")}
              </h3>
              <ul className="flex flex-col divide-y rounded-lg border">
                {apps.map((app, index) => (
                  <li
                    key={`${app}-${index}`}
                    className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium"
                  >
                    <AppWindow aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 wrap-anywhere">{app}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium tabular-nums">
              {isStrike
                ? t("violationWarning.securityFlag", {
                    violationCount: warning.count,
                    total: warning.of,
                  })
                : t("violationWarning.identityCheck", { count: warning.count, total: warning.of })}
            </p>
            <div aria-hidden className="flex gap-1">
              {Array.from({ length: Math.min(warning.of, 10) }, (_, index) => (
                <Fill
                  key={index}
                  amount={index < warning.count ? 1 : 0}
                  play={index === warning.count - 1}
                  delay={0.15}
                  className="h-1.5 flex-1 rounded-full bg-border"
                  fillClassName="bg-destructive"
                />
              ))}
            </div>
          </div>

          {isStrike && warning.count === warning.of - 1 && (
            <Alert variant="destructive">
              <TriangleAlert aria-hidden />
              <AlertDescription className="font-medium">
                {t("violationWarning.finalWarning")}
              </AlertDescription>
            </Alert>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t bg-muted/50 px-6 py-4">
          {isStrike ? <LiveState key={warning.count} still={warning.stillDetected} /> : <span />}
          <Button ref={confirmRef} disabled={dismiss.isPending} onClick={() => dismiss.mutate()}>
            {t("violationWarning.defaultButtonText")}
          </Button>
          {dismiss.isError && (
            <p role="alert" className="w-full text-sm text-destructive">
              {t("violationWarning.dismissFailed")}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
