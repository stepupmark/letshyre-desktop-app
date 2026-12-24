import { ArrowRight, CircleCheck, LoaderCircle } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { LeaveButton } from "./leave-button";

export type DraftState = "none" | "saving" | "saved";

type QuestionFooterProps = {
  busy: boolean;
  paused: boolean;
  isLast: boolean;
  draft: DraftState;
  status: ReactNode;
  onLeave: () => void;
  onNext: () => void;
  canFinish: () => boolean;
};

export function QuestionFooter({
  busy,
  paused,
  isLast,
  draft,
  status,
  onLeave,
  onNext,
  canFinish,
}: QuestionFooterProps) {
  const { t } = useTranslation("questions");
  const { t: tDesktop } = useTranslation();
  const finalId = useId();
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <footer className="sticky bottom-0 z-10 mt-auto border-t bg-card cramped:static">
      <div className="mx-auto flex min-h-18 w-full max-w-interview flex-wrap items-center gap-x-3 gap-y-2 px-5 py-2.5 sm:px-8 lg:px-12 short:min-h-15.5">
        <div className="flex min-w-0 flex-1 basis-40 flex-wrap items-center gap-x-6 gap-y-0.5 text-sm">
          {busy ? (
            <p role="status" className="flex items-center gap-2 font-medium">
              <LoaderCircle aria-hidden className="size-4 animate-spin" />
              {isLast
                ? tDesktop("interviewWindow.sendingFinal")
                : tDesktop("interviewWindow.preparingNext")}
            </p>
          ) : draft === "none" ? (
            status
          ) : (
            <p className="flex items-center gap-2 text-muted-foreground">
              {draft === "saved" && <CircleCheck aria-hidden className="size-4 text-success" />}
              {t(draft === "saved" ? "shell.draftSaved" : "shell.saving")}
            </p>
          )}
        </div>
        <span className="sr-only" id={finalId}>
          {t("shell.answersFinal")}
        </span>
        <LeaveButton onLeave={onLeave} />
        <Button
          className="h-10 press px-4"
          disabled={busy}
          aria-describedby={finalId}
          onClick={() => {
            if (!isLast) onNext();
            else if (canFinish()) setIsConfirming(true);
          }}
        >
          {busy
            ? t("shell.submitting")
            : isLast
              ? t("shell.submitInterview")
              : t("shell.nextQuestion")}
          {!busy && <ArrowRight aria-hidden className="rtl:-scale-x-100" />}
        </Button>
      </div>

      <ConfirmDialog
        open={isConfirming && !paused}
        title={t("shell.finalConfirmTitle")}
        body={t("shell.finalConfirmBody")}
        cancelLabel={t("shell.goBack")}
        confirmLabel={t("shell.submitInterview")}
        onCancel={() => setIsConfirming(false)}
        onConfirm={() => {
          setIsConfirming(false);
          onNext();
        }}
      />
    </footer>
  );
}
