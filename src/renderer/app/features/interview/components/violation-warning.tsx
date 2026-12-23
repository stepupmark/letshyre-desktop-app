import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { RoomPlan, VIOLATION_PART } from "@/components/room-plan";
import { Stage } from "@/components/stage";
import { StrikeMarks, strikeTone } from "@/components/strike-marks";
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
import { IdentityMark } from "./identity-mark";
import { RestrikeTimer } from "./restrike-timer";

// Camera strikes name what was seen in the message, not as a list of apps.
const CAMERA_CODES = new Set(["no_face", "multiple_faces", "phone", "device"]);

// These are drawn larger; the other parts need the whole room in view.
const AT_THE_SCREEN = new Set<string>(["screen", "camera", "microphone", "keyboard"]);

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
  const isLast = strikeTone(warning.count, warning.of) === "final";
  const list = new Intl.ListFormat(i18n.language, { type: "conjunction" });

  return (
    <AlertDialog open>
      <AlertDialogContent
        initialFocus={confirmRef}
        className="max-h-dvh gap-0 overflow-y-auto p-0 data-[size=default]:max-w-lg sm:grid-cols-[17rem_minmax(0,1fr)] data-[size=default]:sm:max-w-3xl"
      >
        <Stage className="hidden place-items-center rounded-s-xl p-6 sm:grid">
          {isStrike ? (
            <RoomPlan
              closeUp={AT_THE_SCREEN.has(VIOLATION_PART[warning.code])}
              parts={{
                [VIOLATION_PART[warning.code]]: !warning.stillDetected
                  ? "passed"
                  : isLast
                    ? "fault"
                    : "warning",
              }}
            />
          ) : (
            <IdentityMark className="w-full" />
          )}
        </Stage>

        <div className="flex min-w-0 flex-col gap-5 p-6">
          <div className="flex flex-col gap-2">
            <AlertDialogTitle className="text-heading font-semibold">
              {t(copy.title)}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              {t(copy.description, { object: objects })}
            </AlertDialogDescription>
          </div>

          <div
            className={cn(
              "flex flex-wrap items-center gap-x-3 gap-y-1 font-medium",
              isLast ? "text-destructive" : "text-warning",
            )}
          >
            <span className="font-figures">
              {t(isStrike ? "strike.count" : "strike.identityCheck", {
                count: warning.count,
                total: warning.of,
              })}
            </span>
            <StrikeMarks key={warning.count} count={warning.count} max={warning.of} play />
            {isStrike && isLast && <p className="w-full">{t("strike.last")}</p>}
          </div>

          {(apps.length > 0 || isStrike) && (
            <div className="flex flex-col gap-3 border-t pt-4">
              {apps.length > 0 && (
                <p className="wrap-anywhere">
                  <span className="text-muted-foreground">{t("strike.found")}</span>{" "}
                  <span className="font-medium">{list.format(apps)}</span>
                </p>
              )}
              {isStrike && <RestrikeTimer key={warning.count} still={warning.stillDetected} />}
            </div>
          )}

          <div className="mt-1 flex flex-col gap-2">
            <AlertDialogAction
              ref={confirmRef}
              size="lg"
              className="self-start"
              disabled={dismiss.isPending}
              onClick={() => dismiss.mutate()}
            >
              {t("strike.confirm")}
            </AlertDialogAction>
            {dismiss.isError && (
              <p role="alert" className="text-sm text-destructive">
                {t("strike.dismissFailed")}
              </p>
            )}
          </div>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
