import { useMutation, type UseQueryResult } from "@tanstack/react-query";
import { MonitorUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { invoke } from "@/lib/ipc-client";

type ScreenAccess = { required: boolean; granted: boolean };

// macOS only: the recording needs Screen Recording, which has no prompt of its own and
// takes effect after a restart.
export function ScreenAccessRow({ access }: { access: UseQueryResult<ScreenAccess> }) {
  const { t } = useTranslation();
  const open = useMutation({
    mutationKey: ["permissions", "openScreenSettings"],
    mutationFn: () => invoke("permissions.openScreenSettings"),
  });
  if (!access.data?.required) return null;

  return (
    <li className="flex flex-col gap-3 rounded-lg border bg-card p-4">
      <div className="flex items-center gap-3">
        <MonitorUp aria-hidden className="size-5 text-primary" />
        <div className="flex flex-1 flex-col">
          <p className="font-medium">{t("perm.screenName")}</p>
          <p className="text-sm text-muted-foreground">{t("perm.screenDesc")}</p>
        </div>
        {access.data.granted ? (
          <span className="text-sm font-medium text-primary">{t("perm.allowed")}</span>
        ) : (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => void access.refetch()}>
              {t("perm.screenCheckAgain")}
            </Button>
            <Button disabled={open.isPending} onClick={() => open.mutate()}>
              {t("perm.screenOpenSettings")}
            </Button>
          </div>
        )}
      </div>
      {!access.data.granted && (
        <p className="text-sm text-muted-foreground">{t("perm.screenRestart")}</p>
      )}
    </li>
  );
}
