import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { Spinner } from "@/components/motion";
import { AlertDialogAction } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { closeAppsMutation, dismissWarningMutation } from "../mutations/interview.mutations";
import { APP_STATE_COPY, IDENTITY_COPY, OBJECT_NAMES, VIOLATION_COPY } from "../lib/interview-copy";
import { IDENTITY_ICON, VIOLATION_ICONS } from "../lib/violation-icons";
import { AppClosedWarning } from "./app-closed-warning";
import { RestrikeTimer } from "./restrike-timer";
import { WarningDialog } from "./warning-dialog";

// Camera strikes name what was seen in the message, not as a list of apps.
const CAMERA_CODES = new Set(["no_face", "multiple_faces", "phone", "device"]);

const isObjectLabel = (label: string): label is keyof typeof OBJECT_NAMES => label in OBJECT_NAMES;

type Warning = NonNullable<InterviewView["warning"]>;
type CountedProps = { warning: Exclude<Warning, { kind: "appClosed" }> };

// Main has already counted it; dismissing only hides the dialog.
function CountedWarning({ warning }: CountedProps) {
  const { t, i18n } = useTranslation("interview");
  const dismiss = useMutation(dismissWarningMutation());
  const close = useMutation(closeAppsMutation());
  const confirmRef = useRef<HTMLButtonElement>(null);
  const isStrike = warning.kind === "strike";
  const app = isStrike ? warning.app : null;
  const copy = isStrike ? VIOLATION_COPY[warning.code] : IDENTITY_COPY;
  const list = new Intl.ListFormat(i18n.language, { type: "conjunction" });
  const objects =
    isStrike && warning.code === "device"
      ? list.format(warning.apps.filter(isObjectLabel).map((label) => t(OBJECT_NAMES[label])))
      : "";
  const apps = isStrike && !CAMERA_CODES.has(warning.code) ? warning.apps : [];
  const isLast = warning.count >= warning.of - 1;
  const appCopy =
    isStrike && app
      ? APP_STATE_COPY[app === "open" && !warning.stillDetected ? "closed" : app]
      : null;
  const canClose = isStrike && app === "open" && warning.stillDetected;

  return (
    <WarningDialog
      icon={isStrike ? VIOLATION_ICONS[warning.code] : IDENTITY_ICON}
      tone={isLast ? "danger" : "warning"}
      title={t(appCopy?.title ?? copy.title, { count: apps.length })}
      description={
        appCopy
          ? t(appCopy.description, { count: apps.length })
          : t(copy.description, { object: objects })
      }
      initialFocus={confirmRef}
      error={
        dismiss.isError
          ? t("strike.dismissFailed")
          : close.isError || close.data === false
            ? t("strike.app.closeFailed", { count: apps.length })
            : null
      }
      actions={
        <>
          {canClose && (
            <Button
              ref={confirmRef}
              className="h-11.5 w-full"
              disabled={close.isPending}
              onClick={() => close.mutate()}
            >
              <Spinner show={close.isPending} />
              {t("strike.app.close", { name: apps[0] ?? "", count: apps.length })}
            </Button>
          )}
          {/* Takes the focus over when the Close button goes away. */}
          <AlertDialogAction
            key={String(canClose)}
            autoFocus={!canClose}
            ref={canClose ? undefined : confirmRef}
            variant={canClose ? "outline" : "default"}
            className="h-11.5 w-full"
            disabled={dismiss.isPending}
            onClick={() => dismiss.mutate()}
          >
            {t("strike.confirm")}
          </AlertDialogAction>
        </>
      }
    >
      <div className="mt-8 divide-y rounded-lg border text-sm short:mt-6">
        {isStrike && (
          <div className="flex min-h-15 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 short:min-h-13">
            <p className="min-w-0 flex-1 font-medium wrap-anywhere">
              {apps.length > 0
                ? list.format(apps)
                : t(warning.stillDetected ? "strike.notFixed" : "strike.nowClear")}
            </p>
            {app === "denied" ? (
              <p className="text-muted-foreground">{t("strike.app.countsOnce")}</p>
            ) : (
              <RestrikeTimer
                key={warning.count}
                still={warning.stillDetected}
                fixed={t(app ? "strike.app.closed" : "strike.fixed")}
              />
            )}
          </div>
        )}
        <div className="flex min-h-15 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 short:min-h-13">
          <p
            className={cn(
              "font-figures font-semibold",
              isLast ? "text-destructive" : "text-warning",
            )}
          >
            {t(isStrike ? "strike.count" : "strike.identityCheck", {
              count: warning.count,
              total: warning.of,
            })}
          </p>
          {isStrike && isLast && <p className="text-muted-foreground">{t("strike.last")}</p>}
        </div>
      </div>
    </WarningDialog>
  );
}

export function ViolationWarning({ warning }: { warning: Warning }) {
  if (warning.kind === "appClosed") return <AppClosedWarning apps={warning.apps} />;
  return <CountedWarning warning={warning} />;
}
