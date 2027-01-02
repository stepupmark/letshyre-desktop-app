import { useMutation, type UseQueryResult } from "@tanstack/react-query";
import { Monitor } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { openScreenSettingsMutation } from "../mutations/permissions.mutations";
import { GrantedMark, PermissionRow } from "./permission-row";

type ScreenTone = "idle" | "checking" | "granted" | "blocked";

type ScreenAccess = { required: boolean; granted: boolean };

// Windows records the screen without asking. macOS needs Screen Recording, which has no prompt
// of its own and takes effect after a restart.
export function ScreenAccessRow({
  access,
  tone,
}: {
  access: UseQueryResult<ScreenAccess>;
  tone: ScreenTone;
}) {
  const { t } = useTranslation();
  const open = useMutation(openScreenSettingsMutation());

  return (
    <PermissionRow
      icon={Monitor}
      name={t("perm.screenName")}
      desc={t("perm.screenDesc")}
      action={
        tone === "granted" ? (
          <GrantedMark />
        ) : tone === "checking" ? (
          <Button variant="outline" className="h-8.5 px-3.5" disabled>
            <Spinner show />
            {t("perm.checking")}
          </Button>
        ) : tone === "blocked" ? (
          <Button className="h-8.5 px-3.5" disabled={open.isPending} onClick={() => open.mutate()}>
            {t("perm.screenOpenSettings")}
          </Button>
        ) : null
      }
      note={
        tone === "blocked" && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="min-w-0 flex-1 basis-60 text-muted-foreground">
              {t("perm.screenRestart")}
            </p>
            <Button variant="outline" onClick={() => void access.refetch()}>
              {t("perm.screenCheckAgain")}
            </Button>
          </div>
        )
      }
    />
  );
}
