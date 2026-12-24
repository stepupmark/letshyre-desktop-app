import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { IconTile } from "@/components/icon-tile";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/cn";
import { dismissWarningMutation } from "../mutations/interview.mutations";
import { IDENTITY_COPY, OBJECT_NAMES, VIOLATION_COPY } from "../lib/interview-copy";
import { IDENTITY_ICON, VIOLATION_ICONS } from "../lib/violation-icons";
import { RestrikeTimer } from "./restrike-timer";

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
  const list = new Intl.ListFormat(i18n.language, { type: "conjunction" });
  const objects =
    isStrike && warning.code === "device"
      ? list.format(warning.apps.filter(isObjectLabel).map((label) => t(OBJECT_NAMES[label])))
      : "";
  const apps = isStrike && !CAMERA_CODES.has(warning.code) ? warning.apps : [];
  const isLast = warning.count >= warning.of - 1;

  return (
    <AlertDialog open>
      <AlertDialogContent
        initialFocus={confirmRef}
        className="block max-h-dvh overflow-y-auto p-9 data-[size=default]:sm:max-w-135 short:p-7"
      >
        <div className="flex items-start gap-5">
          <IconTile
            icon={isStrike ? VIOLATION_ICONS[warning.code] : IDENTITY_ICON}
            tone={isLast ? "danger" : "warning"}
            className="size-13 rounded-lg [&_svg]:size-6.5"
          />
          <div className="min-w-0 flex-1">
            <AlertDialogTitle className="text-section font-semibold">
              {t(copy.title)}
            </AlertDialogTitle>
            <AlertDialogDescription className="mt-1.5 text-base">
              {t(copy.description, { object: objects })}
            </AlertDialogDescription>
          </div>
        </div>

        <div className="mt-8 divide-y rounded-lg border text-sm short:mt-6">
          {isStrike && (
            <div className="flex min-h-15 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 short:min-h-13">
              <p className="min-w-0 flex-1 font-medium wrap-anywhere">
                {apps.length > 0
                  ? list.format(apps)
                  : t(warning.stillDetected ? "strike.notFixed" : "strike.nowClear")}
              </p>
              <RestrikeTimer key={warning.count} still={warning.stillDetected} />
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

        <AlertDialogAction
          ref={confirmRef}
          className="mt-8 h-11.5 w-full short:mt-6"
          disabled={dismiss.isPending}
          onClick={() => dismiss.mutate()}
        >
          {t("strike.confirm")}
        </AlertDialogAction>
        {dismiss.isError && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {t("strike.dismissFailed")}
          </p>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
