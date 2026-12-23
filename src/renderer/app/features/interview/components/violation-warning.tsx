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
      <p
        className="flex items-center gap-2 rounded-lg bg-success-muted px-4 py-3 text-sm font-medium text-success"
        role="status"
      >
        <DoneMark className="size-4" />
        {t("violationWarning.resolved")}
      </p>
    );
  }
  return (
    <p className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
      <span role="status">
        {t("violationWarning.stillDetected")} ·{" "}
        {seconds > 0 ? (
          // A live region that ticks would be read out every second.
          <span className="sr-only">
            {t("inInterview.held.restrikeIn", { time: `${VIOLATION_COOLDOWN_MS / 1000}s` })}
          </span>
        ) : (
          t("inInterview.held.restrikeNow")
        )}
      </span>
      {seconds > 0 && (
        <span aria-hidden>{t("inInterview.held.restrikeIn", { time: `${seconds}s` })}</span>
      )}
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
        <div className="flex flex-col gap-4 border-b p-6">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-destructive-muted px-2.5 py-1 font-figures text-sm font-semibold text-destructive">
              <Icon aria-hidden className="size-3.5" />
              {isStrike
                ? t("violationWarning.securityFlag", {
                    violationCount: warning.count,
                    total: warning.of,
                  })
                : t("violationWarning.identityCheck", { count: warning.count, total: warning.of })}
            </span>
            <div aria-hidden className="flex w-28 gap-1">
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
          <div className="flex flex-col gap-1.5">
            <DialogTitle className="text-section font-semibold">{t(copy.title)}</DialogTitle>
            <DialogDescription className="text-base">
              {t(copy.description, { object: objects })}
            </DialogDescription>
          </div>
        </div>

        <div className="flex flex-col gap-4 p-6 empty:hidden">
          {apps.length > 0 && (
            <section aria-labelledby="violation-found" className="flex flex-col gap-2">
              <h3 id="violation-found" className="text-sm font-medium text-muted-foreground">
                {t("violationWarning.detected")}
              </h3>
              <ul className="flex flex-col gap-2">
                {apps.map((app, index) => (
                  <li
                    key={`${app}-${index}`}
                    className="flex items-center gap-3 rounded-lg border bg-muted/40 px-3 py-2.5 text-sm font-medium"
                  >
                    <span
                      aria-hidden
                      className="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground"
                    >
                      <AppWindow className="size-4" />
                    </span>
                    <span className="min-w-0 wrap-anywhere">{app}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {isStrike && <LiveState key={warning.count} still={warning.stillDetected} />}

          {isStrike && warning.count === warning.of - 1 && (
            <Alert variant="destructive">
              <TriangleAlert aria-hidden />
              <AlertDescription className="font-medium">
                {t("violationWarning.finalWarning")}
              </AlertDescription>
            </Alert>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t px-6 py-4">
          <Button
            ref={confirmRef}
            size="lg"
            className="self-end"
            disabled={dismiss.isPending}
            onClick={() => dismiss.mutate()}
          >
            {t("violationWarning.defaultButtonText")}
          </Button>
          {dismiss.isError && (
            <p role="alert" className="text-sm text-destructive">
              {t("violationWarning.dismissFailed")}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
