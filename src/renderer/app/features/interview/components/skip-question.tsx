import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";

type SkipQuestionProps = { isLast: boolean; paused: boolean; onSkip: () => void };

export function SkipQuestion({ isLast, paused, onSkip }: SkipQuestionProps) {
  const { t } = useTranslation("questions");
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-sm text-muted-foreground">{t("voice.skip.note")}</p>
      <Button variant="outline" className="h-10 px-4" onClick={() => setConfirming(true)}>
        {t("voice.skip.action")}
      </Button>
      <ConfirmDialog
        open={confirming && !paused}
        title={t("voice.skip.title")}
        body={t(isLast ? "voice.skip.bodyLast" : "voice.skip.body")}
        cancelLabel={t("shell.goBack")}
        confirmLabel={t("voice.skip.action")}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onSkip();
        }}
      />
    </div>
  );
}
