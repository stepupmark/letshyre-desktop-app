import { useMutation } from "@tanstack/react-query";
import { RefreshCw, Smartphone } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { InternetLevel } from "@shared/wifi/wifi.schema";
import { Panel, PanelHeader } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { WifiControls } from "../hooks/use-wifi";
import { refreshMutation } from "../mutations/reconnect.mutations";
import { NetworkRow } from "./network-row";

type NetworkListProps = { internet: InternetLevel; wifi: WifiControls };

export function NetworkList({ internet, wifi }: NetworkListProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const refresh = useMutation(refreshMutation());

  return (
    <>
      <Panel aria-labelledby={titleId} className="overflow-hidden">
        <PanelHeader titleId={titleId} title={t("reconnect.networks")}>
          <Button
            variant="outline"
            className="h-8.5 px-3.5"
            disabled={refresh.isPending || wifi.joiningId !== null}
            onClick={() => refresh.mutate()}
          >
            <RefreshCw
              aria-hidden
              className={cn(
                "text-muted-foreground",
                refresh.isPending && "animate-spin motion-reduce:animate-none",
              )}
            />
            {t("reconnect.refresh")}
          </Button>
        </PanelHeader>
        {wifi.networks.length > 0 ? (
          <ul className="divide-y">
            {wifi.networks.map((network) => (
              <NetworkRow key={network.id} network={network} internet={internet} wifi={wifi} />
            ))}
          </ul>
        ) : (
          <p className="px-6 py-5 text-muted-foreground">{t("reconnect.noNetworks")}</p>
        )}
      </Panel>
      <p className="flex items-start gap-3 text-sm text-muted-foreground">
        <Smartphone aria-hidden className="mt-0.5 size-4 shrink-0" />
        {t("reconnect.phoneTip")}
      </p>
    </>
  );
}
