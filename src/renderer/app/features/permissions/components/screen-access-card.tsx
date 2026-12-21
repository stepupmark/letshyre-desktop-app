import { useMutation, type UseQueryResult } from "@tanstack/react-query";
import { MonitorUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { openScreenSettingsMutation } from "../mutations/permissions.mutations";
import { GrantedPill, PermissionCard, type PermissionTone } from "./permission-card";

type ScreenAccess = { required: boolean; granted: boolean };

// Windows records the screen without asking. macOS needs Screen Recording, which has no prompt
// of its own and takes effect after a restart.
export function ScreenAccessCard({
  access,
  order,
  play,
}: {
  access: UseQueryResult<ScreenAccess>;
  order: number;
  play: boolean;
}) {
  const { t } = useTranslation();
  const open = useMutation(openScreenSettingsMutation());
  const granted = access.data ? !access.data.required || access.data.granted : false;
  const missing = access.data ? access.data.required && !access.data.granted : false;
  const tone: PermissionTone = granted
    ? "granted"
    : access.isPending
      ? "checking"
      : missing
        ? "blocked"
        : "idle";

  return (
    <PermissionCard
      order={order}
      play={play}
      icon={MonitorUp}
      name={t("perm.screenName")}
      desc={t("perm.screenDesc")}
      meta={t("perm.metaScreen")}
      tone={tone}
      state={
        granted ? (
          <GrantedPill />
        ) : access.isPending ? (
          <Button
            variant="outline"
            disabled
            className="h-9 min-w-22 bg-card px-3.5 text-[0.8125rem]"
          >
            <Spinner show />
            {t("perm.checking")}
          </Button>
        ) : missing ? (
          <Button
            disabled={open.isPending}
            onClick={() => open.mutate()}
            className="h-9 px-3.5 text-[0.8125rem]"
          >
            {t("perm.screenOpenSettings")}
          </Button>
        ) : null
      }
      stateKey={tone}
      note={
        missing && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="min-w-0 flex-1 text-pretty text-muted-foreground">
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
