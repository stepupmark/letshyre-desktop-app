import { ArrowRight, CircleCheck, LoaderCircle } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export type DraftState = "none" | "saving" | "saved";

type QuestionFooterProps = {
  busy: boolean;
  isLast: boolean;
  draft: DraftState;
  count: ReactNode;
  status: ReactNode;
  onNext: () => void;
  canFinish: () => boolean;
};

export function QuestionFooter({
  busy,
  isLast,
  draft,
  count,
  status,
  onNext,
  canFinish,
}: QuestionFooterProps) {
  const { t } = useTranslation("questions");
  const { t: tDesktop } = useTranslation();
  const finalId = useId();
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <footer className="sticky bottom-0 z-10 mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 border-t bg-card px-5 py-4 sm:px-8 lg:px-12 cramped:static">
      <div className="flex min-w-0 flex-1 basis-40 flex-wrap items-center gap-x-6 gap-y-0.5 text-sm">
        {busy ? (
          <p role="status" className="flex items-center gap-2 font-medium">
            <LoaderCircle aria-hidden className="size-4 animate-spin" />
            {isLast
              ? tDesktop("interviewWindow.sendingFinal")
              : tDesktop("interviewWindow.preparingNext")}
          </p>
        ) : (
          <>
            {count}
            {draft === "saved" && (
              <p className="flex items-center gap-1.5 text-muted-foreground">
                <CircleCheck aria-hidden className="size-3.5 text-success" />
                {t("shell.draftSaved")}
              </p>
            )}
            {draft === "saving" && <p className="text-muted-foreground">{t("shell.saving")}</p>}
            {status}
          </>
        )}
      </div>
      <span className="sr-only" id={finalId}>
        {t("shell.answersFinal")}
      </span>
      <Button
        size="lg"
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

      <Dialog open={isConfirming} onOpenChange={setIsConfirming}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle className="text-section font-semibold">
            {t("shell.finalConfirmTitle")}
          </DialogTitle>
          <DialogDescription className="text-base">{t("shell.finalConfirmBody")}</DialogDescription>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setIsConfirming(false)}>
              {t("shell.goBack")}
            </Button>
            <Button
              onClick={() => {
                setIsConfirming(false);
                onNext();
              }}
            >
              {t("shell.submitInterview")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </footer>
  );
}
