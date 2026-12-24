import { useMutation, useQuery } from "@tanstack/react-query";
import { Wifi } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { openLocationSettingsMutation } from "../mutations/permissions.mutations";
import { wifiAccessQuery } from "../queries/permissions.queries";
import { PermissionRow } from "./permission-row";

// Windows hides nearby networks from apps without its location permission. Never required: without
// it only the network list in the interview is missing.
export function WifiAccessRow() {
  const { t } = useTranslation();
  const access = useQuery(wifiAccessQuery());
  const open = useMutation(openLocationSettingsMutation());
  if (!access.data?.hidden) return null;

  return (
    <PermissionRow
      icon={Wifi}
      name={t("perm.wifiName")}
      desc={t("perm.wifiDesc")}
      tone="idle"
      action={
        <Button
          variant="outline"
          className="h-8.5 px-3.5"
          disabled={open.isPending}
          onClick={() => open.mutate()}
        >
          {t("perm.screenOpenSettings")}
        </Button>
      }
      note={<p className="text-muted-foreground">{t("perm.wifiNote")}</p>}
    />
  );
}
