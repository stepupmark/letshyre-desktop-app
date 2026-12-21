import { useMutation, type UseQueryResult } from "@tanstack/react-query";
import { LoaderCircle, MonitorUp } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { openScreenSettingsMutation } from "../mutations/permissions.mutations";
import { AllowedMark, PermissionCard } from "./permission-card";

type ScreenAccess = { required: boolean; granted: boolean };

// Windows records the screen without asking. macOS needs Screen Recording, which has no prompt
// of its own and takes effect after a restart.
export function ScreenAccessCard({ access }: { access: UseQueryResult<ScreenAccess> }) {
  const { t } = useTranslation();
  const open = useMutation(openScreenSettingsMutation());
  const granted = access.data ? !access.data.required || access.data.granted : false;
  const [wasGranted] = useState(granted);
  const missing = access.data ? access.data.required && !access.data.granted : false;

  return (
    <PermissionCard
      icon={MonitorUp}
      name={t("perm.screenName")}
      desc={t("perm.screenDesc")}
      state={
        granted ? (
          <AllowedMark quiet={wasGranted} />
        ) : access.isPending ? (
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <LoaderCircle aria-hidden className="size-4 animate-spin" />
            {t("perm.screenChecking")}
          </span>
        ) : missing ? (
          <Button disabled={open.isPending} onClick={() => open.mutate()}>
            {t("perm.screenOpenSettings")}
          </Button>
        ) : null
      }
      stateKey={granted ? "granted" : access.isPending ? "checking" : "missing"}
      done={granted}
      noteTone="info"
      note={
        missing && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="min-w-0 flex-1 text-sm text-pretty text-muted-foreground">
              {t("perm.screenRestart")}
            </p>
            <Button size="sm" variant="outline" onClick={() => void access.refetch()}>
              {t("perm.screenCheckAgain")}
            </Button>
          </div>
        )
      }
    />
  );
}
