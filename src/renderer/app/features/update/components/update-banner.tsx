import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { subscribe } from "@/lib/ipc-client";
import { installUpdateMutation } from "../mutations/update.mutations";
import { updateStateQuery } from "../queries/update.queries";

// Shows a download in progress or a downloaded update. A ready update also installs on
// its own when the app is closed.
export function UpdateBanner() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data } = useQuery(updateStateQuery());
  const install = useMutation(installUpdateMutation());

  useEffect(
    () =>
      subscribe("update.changed", (state) =>
        queryClient.setQueryData(updateStateQuery().queryKey, state),
      ),
    [queryClient],
  );

  if (!data || data.status === "idle") return null;
  const ready = data.status === "ready";
  return (
    <div role="status" className="flex items-center gap-3 rounded-lg border bg-card p-4">
      <Download aria-hidden className="size-5 shrink-0 text-primary" />
      <div className="flex-1">
        <p className="font-medium">
          {ready ? t("updater.ready") : t("updater.downloading")}
          {data.version && ` · ${data.version}`}
        </p>
        <p className="text-sm text-muted-foreground">
          {ready
            ? t("updater.readyBody")
            : t("updater.downloadingInBackground", { size: ` (${data.percent ?? 0}%)` })}
        </p>
      </div>
      {ready && (
        <Button disabled={install.isPending} onClick={() => install.mutate()}>
          {t("updater.updateNow")}
        </Button>
      )}
    </div>
  );
}
