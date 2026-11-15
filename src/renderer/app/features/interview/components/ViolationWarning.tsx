import { useMutation } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { dismissWarning } from "../api/interview.api";
import { VIOLATION_COPY } from "../lib/interview-copy";

const keepOpen = (event: Event) => event.preventDefault();

type ViolationWarningProps = { warning: NonNullable<InterviewView["warning"]>; maxStrikes: number };

// Shown for every strike. Main counts it; dismissing only hides the notice.
export function ViolationWarning({ warning, maxStrikes }: ViolationWarningProps) {
  const { t } = useTranslation("interview");
  const dismiss = useMutation({
    mutationKey: ["interview", "dismissWarning"],
    mutationFn: dismissWarning,
  });
  const copy = VIOLATION_COPY[warning.code];

  return (
    <Dialog open>
      <DialogContent
        onEscapeKeyDown={keepOpen}
        onPointerDownOutside={keepOpen}
        onInteractOutside={keepOpen}
      >
        <p className="flex items-center gap-2 text-sm font-semibold text-destructive">
          <TriangleAlert aria-hidden className="size-4" />
          {t("violationWarning.securityFlag", {
            violationCount: warning.strike,
            total: maxStrikes,
          })}
        </p>
        <DialogTitle>{t(copy.title)}</DialogTitle>
        <DialogDescription>{t(copy.description)}</DialogDescription>
        {warning.apps.length > 0 && (
          <p className="text-sm font-medium">{warning.apps.join(", ")}</p>
        )}
        {warning.strike === maxStrikes - 1 && (
          <p className="text-sm font-medium text-destructive">
            {t("violationWarning.finalWarning")}
          </p>
        )}
        <div className="flex justify-end">
          <Button disabled={dismiss.isPending} onClick={() => dismiss.mutate()}>
            {t("violationWarning.defaultButtonText")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
