import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/confirm-dialog";
import type { AppIssue } from "../lib/build-issues";
import { AppIcon } from "./app-icon";

type ConfirmCloseProps = {
  apps: readonly AppIssue[];
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmClose({ apps, onCancel, onConfirm }: ConfirmCloseProps) {
  const { t } = useTranslation();
  const count = apps.length;
  return (
    <ConfirmDialog
      open={count > 0}
      title={t("preflightResults.killConfirmTitle", { count })}
      body={t("preflightResults.killConfirmBody", { count })}
      cancelLabel={t("preflightResults.killConfirmCancel")}
      confirmLabel={t("preflightResults.killConfirmAction", { count })}
      onCancel={onCancel}
      onConfirm={onConfirm}
    >
      <ul className="mt-6 max-h-60 overflow-y-auto rounded-lg border short:mt-4">
        {apps.map((app) => (
          <li
            key={app.key}
            className="flex items-center gap-3 border-t px-4 py-2.5 text-sm font-medium first:border-t-0"
          >
            <AppIcon app={app} />
            <span className="truncate">{app.name}</span>
          </li>
        ))}
      </ul>
    </ConfirmDialog>
  );
}
