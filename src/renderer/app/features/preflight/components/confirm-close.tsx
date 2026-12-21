import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { AppIssue } from "../lib/build-issues";

export function ConfirmClose({
  apps,
  onCancel,
  onConfirm,
}: {
  apps: readonly AppIssue[];
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const count = apps.length;
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={count > 0} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent initialFocus={cancel}>
        <DialogTitle>{t("preflightResults.killConfirmTitle", { count })}</DialogTitle>
        <DialogDescription>{t("preflightResults.killConfirmBody", { count })}</DialogDescription>
        {count > 1 && (
          <ul className="flex flex-col gap-1 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
            {apps.map((app) => (
              <li key={app.key} className="truncate">
                {app.name}
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-end gap-3">
          <Button ref={cancel} variant="outline" onClick={onCancel}>
            {t("preflightResults.killConfirmCancel")}
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            {t("preflightResults.killConfirmAction", { count })}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
