import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { openScreenSettingsMutation, screenAccessQuery } from "@/features/permissions";

export function ScreenFix() {
  const { t } = useTranslation();
  const screen = useQuery({ ...screenAccessQuery(), enabled: false });
  const openSettings = useMutation(openScreenSettingsMutation());
  return (
    <div className="flex flex-col gap-3">
      <p>{t(screen.isError ? "perm.screenCheckFailed" : "perm.screenRestart")}</p>
      <div className="flex flex-wrap gap-2">
        {!screen.isError && (
          <Button disabled={openSettings.isPending} onClick={() => openSettings.mutate()}>
            {t("perm.screenOpenSettings")}
          </Button>
        )}
        <Button
          variant="outline"
          disabled={screen.isFetching}
          onClick={() => void screen.refetch()}
        >
          {t("perm.screenCheckAgain")}
        </Button>
      </div>
      {openSettings.isError && <p role="alert">{t("checkup.screenSettingsFailed")}</p>}
    </div>
  );
}
