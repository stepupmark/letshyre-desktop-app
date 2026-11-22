import { useMutation } from "@tanstack/react-query";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { VIOLATION_COOLDOWN_MS } from "@shared/interview/violation-policy";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { dismissWarning } from "../api/interview.api";
import { IDENTITY_COPY, OBJECT_NAMES, VIOLATION_COPY } from "../lib/interview-copy";

const keepOpen = (event: Event) => event.preventDefault();

// Seconds until a problem left in place counts again, from when the warning opened.
function useRestrikeIn(): number {
  const [openedAt] = useState(() => performance.now());
  const [now, setNow] = useState(openedAt);
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((VIOLATION_COOLDOWN_MS - (now - openedAt)) / 1000));
}

function LiveState({ still }: { still: boolean }) {
  const { t } = useTranslation("interview");
  const seconds = useRestrikeIn();
  if (!still) {
    return (
      <p className="flex items-center gap-1.5 text-sm font-medium text-success" role="status">
        <CircleCheck aria-hidden className="size-4" />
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

// Shown for every strike and counted identity mismatch. Main counts it; dismissing only
// hides the notice.
export function ViolationWarning({ warning }: ViolationWarningProps) {
  const { t, i18n } = useTranslation("interview");
  const dismiss = useMutation({
    mutationKey: ["interview", "dismissWarning"],
    mutationFn: dismissWarning,
  });
  const isStrike = warning.kind === "strike";
  const copy = isStrike ? VIOLATION_COPY[warning.code] : IDENTITY_COPY;
  const isDevice = isStrike && warning.code === "device";
  const objects = isDevice
    ? new Intl.ListFormat(i18n.language, { type: "conjunction" }).format(
        warning.apps.filter(isObjectLabel).map((label) => t(OBJECT_NAMES[label])),
      )
    : "";

  return (
    <Dialog open>
      <DialogContent
        role="alertdialog"
        className="max-w-lg gap-5"
        onEscapeKeyDown={keepOpen}
        onPointerDownOutside={keepOpen}
        onInteractOutside={keepOpen}
      >
        <div className="flex items-start gap-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-destructive-soft text-destructive">
            <TriangleAlert aria-hidden className="size-5" />
          </span>
          <div className="flex flex-col gap-1.5">
            <DialogTitle>{t(copy.title)}</DialogTitle>
            <DialogDescription className="text-pretty">
              {t(copy.description, { object: objects })}
            </DialogDescription>
          </div>
        </div>
        {isStrike && !CAMERA_CODES.has(warning.code) && warning.apps.length > 0 && (
          <p className="rounded-md border bg-muted/50 px-3 py-2 text-sm font-medium">
            {warning.apps.join(", ")}
          </p>
        )}
        <div className="flex flex-col gap-2">
          <p className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium">
              {isStrike
                ? t("violationWarning.securityFlag", {
                    violationCount: warning.count,
                    total: warning.of,
                  })
                : t("violationWarning.identityCheck", { count: warning.count, total: warning.of })}
            </span>
          </p>
          {/* How close this is to the limit, drawn like the attempts bar on the dashboard. */}
          <div aria-hidden className="flex gap-1">
            {Array.from({ length: Math.min(warning.of, 10) }, (_, index) => (
              <span
                key={index}
                className={cn(
                  "h-1.5 flex-1 rounded-full",
                  index < warning.count
                    ? "bg-destructive"
                    : "bg-muted ring-1 ring-border ring-inset",
                )}
              />
            ))}
          </div>
          {isStrike && warning.count === warning.of - 1 && (
            <p className="text-sm font-medium text-destructive">
              {t("violationWarning.finalWarning")}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          {isStrike ? <LiveState key={warning.count} still={warning.stillDetected} /> : <span />}
          <Button disabled={dismiss.isPending} onClick={() => dismiss.mutate()}>
            {t("violationWarning.defaultButtonText")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
