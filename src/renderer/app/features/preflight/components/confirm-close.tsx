import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
    <AlertDialog open={count > 0} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent className="p-6 data-[size=default]:sm:max-w-md" initialFocus={cancel}>
        <AlertDialogTitle className="text-section font-semibold">
          {t("preflightResults.killConfirmTitle", { count })}
        </AlertDialogTitle>
        <AlertDialogDescription className="text-base">
          {t("preflightResults.killConfirmBody", { count })}
        </AlertDialogDescription>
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
      </AlertDialogContent>
    </AlertDialog>
  );
}
