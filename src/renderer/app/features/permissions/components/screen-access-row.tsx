import { useMutation, type UseQueryResult } from "@tanstack/react-query";
import { MonitorUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { openScreenSettingsMutation } from "../mutations/permissions.mutations";
import { AllowedMark, PermissionRow } from "./device-row";

type ScreenAccess = { required: boolean; granted: boolean };

// macOS only: the recording needs Screen Recording, which has no prompt of its own and
// takes effect after a restart.
export function ScreenAccessRow({ access }: { access: UseQueryResult<ScreenAccess> }) {
  const { t } = useTranslation();
  const open = useMutation(openScreenSettingsMutation());
  if (!access.data?.required) return null;

  return (
    <PermissionRow
      icon={MonitorUp}
      name={t("perm.screenName")}
      desc={t("perm.screenDesc")}
      state={access.data.granted ? <AllowedMark /> : null}
      stateKey={access.data.granted ? "granted" : "missing"}
      note={
        !access.data.granted && (
          <div className="flex flex-col gap-3 ps-12">
            <p className="text-sm text-pretty text-muted-foreground">{t("perm.screenRestart")}</p>
            <div className="flex gap-2">
              <Button size="sm" disabled={open.isPending} onClick={() => open.mutate()}>
                {t("perm.screenOpenSettings")}
              </Button>
              <Button size="sm" variant="outline" onClick={() => void access.refetch()}>
                {t("perm.screenCheckAgain")}
              </Button>
            </div>
          </div>
        )
      }
    />
  );
}
