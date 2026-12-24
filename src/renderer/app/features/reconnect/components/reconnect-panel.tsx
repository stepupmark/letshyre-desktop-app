import { useMutation } from "@tanstack/react-query";
import {
  Bookmark,
  LoaderCircle,
  Plug,
  Router,
  ServerCrash,
  ToggleRight,
  WifiOff,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { OutageCause } from "@shared/interview/interview-machine";
import type { WifiStatus } from "@shared/wifi/wifi.schema";
import { Loading } from "@/components/loading";
import { Spinner } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useWifi } from "../hooks/use-wifi";
import { turnOnMutation } from "../mutations/reconnect.mutations";
import { NetworkList } from "./network-list";
import { ReconnectHeading } from "./reconnect-heading";
import { TipsPanel } from "./tips-panel";

type Heading = "offline" | "checking" | "login" | "noInternet" | "wifiOff" | "server";

const headingOf = (cause: OutageCause, status: WifiStatus | undefined, busy: boolean): Heading => {
  if (cause === "server") return "server";
  if (!status || busy) return "offline";
  if (status.internet === "internet") return "checking";
  if (status.state === "off") return "wifiOff";
  if (!status.networks.some(({ connected }) => connected)) return "offline";
  return status.internet === "login" ? "login" : "noInternet";
};

export function ReconnectPanel({ cause }: { cause: OutageCause }) {
  const { t } = useTranslation();
  const wifi = useWifi();
  const turnOn = useMutation(turnOnMutation());
  const [switching, setSwitching] = useState(false);
  const { data, isPending } = wifi.status;
  // A failed look leaves the ways that need no list.
  const state = wifi.status.isError ? "unavailable" : data?.state;
  const heading = headingOf(cause, data, wifi.joiningId !== null || wifi.settling);
  const name = data?.networks.find(({ connected }) => connected)?.name ?? "";
  const showsNetworks = cause === "network" || switching;

  const router = {
    icon: Router,
    title: t("reconnect.tips.router"),
    body: t("reconnect.tips.routerBody"),
  };
  const cable = {
    icon: Plug,
    title: t("reconnect.tips.cable"),
    body: t("reconnect.tips.cableBody"),
  };

  return (
    <div className="mx-auto flex w-full max-w-interview flex-col gap-5 px-5 pt-1.5 pb-8 sm:px-8 lg:px-12 short:gap-4 short:pb-6">
      <ReconnectHeading
        icon={heading === "server" ? ServerCrash : WifiOff}
        title={t(`reconnect.${heading}.title`)}
        body={t(`reconnect.${heading}.body`, { name })}
      >
        {heading === "server" && (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            <p className="flex items-center gap-2 font-medium">
              <LoaderCircle
                aria-hidden
                className="size-4 animate-spin motion-reduce:animate-none"
              />
              {t("reconnect.trying")}
            </p>
            {state === "ready" && !switching && (
              <Button variant="outline" className="h-10 px-4" onClick={() => setSwitching(true)}>
                {t("reconnect.server.switch")}
              </Button>
            )}
          </div>
        )}
        {state === "off" && showsNetworks && (
          <div className="mt-4">
            <Button
              className="h-10 px-4"
              disabled={turnOn.isPending}
              onClick={() => turnOn.mutate()}
            >
              <Spinner show={turnOn.isPending} />
              {t("reconnect.wifiOff.turnOn")}
            </Button>
            {(turnOn.isError || turnOn.data === false) && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {t("reconnect.wifiOff.failed")}
              </p>
            )}
          </div>
        )}
      </ReconnectHeading>

      {!showsNetworks ? null : isPending ? (
        <Loading label={t("reconnect.looking")} className="gap-3">
          <Skeleton className="h-14 rounded-xl" />
          <Skeleton className="h-14 rounded-xl" />
          <Skeleton className="h-14 rounded-xl" />
        </Loading>
      ) : state === "ready" ? (
        <>
          <NetworkList internet={data?.internet ?? "unknown"} wifi={wifi} />
          {wifi.networks.length === 0 && (
            <TipsPanel title={t("reconnect.tips.title")} tips={[router, cable]} />
          )}
        </>
      ) : state === "off" ? (
        <TipsPanel
          title={t("reconnect.tips.offTitle")}
          tips={[
            {
              icon: ToggleRight,
              title: t("reconnect.tips.switch"),
              body: t("reconnect.tips.switchBody"),
            },
            cable,
          ]}
        />
      ) : (
        <TipsPanel
          title={t("reconnect.tips.title")}
          tips={[
            router,
            {
              icon: Bookmark,
              title: t("reconnect.tips.saved"),
              body: t("reconnect.tips.savedBody"),
            },
            cable,
          ]}
        />
      )}
    </div>
  );
}
