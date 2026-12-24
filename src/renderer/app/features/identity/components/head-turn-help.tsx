import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";

// Another way through for someone who cannot turn their head. A reviewer checks instead.
export function HeadTurnHelp({ onDecline }: { onDecline: () => void }) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);

  return (
    <>
      <Button
        variant="outline"
        className="mt-5 h-8.5 w-full short:mt-3"
        onClick={() => setAsking(true)}
      >
        {t("identity.headTurn.action")}
      </Button>
      <ConfirmDialog
        open={asking}
        title={t("identity.headTurn.title")}
        body={t("identity.headTurn.body")}
        cancelLabel={t("identity.headTurn.cancel")}
        confirmLabel={t("identity.headTurn.confirm")}
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          onDecline();
        }}
      />
    </>
  );
}
