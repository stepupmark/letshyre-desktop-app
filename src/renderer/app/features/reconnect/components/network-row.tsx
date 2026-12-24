import { Lock, LoaderCircle, Wifi, WifiHigh, WifiLow } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InternetLevel, WifiNetwork } from "@shared/wifi/wifi.schema";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { WifiControls } from "../hooks/use-wifi";
import { PasswordForm } from "./password-form";

const SIGNALS = { 1: WifiLow, 2: WifiHigh, 3: Wifi } as const;
const SIGNAL_LABELS = {
  1: "reconnect.signal.weak",
  2: "reconnect.signal.fair",
  3: "reconnect.signal.good",
} as const;

const barsOf = (bars: number): keyof typeof SIGNALS => (bars <= 1 ? 1 : bars === 2 ? 2 : 3);

type NetworkRowProps = { network: WifiNetwork; internet: InternetLevel; wifi: WifiControls };

export function NetworkRow({ network, internet, wifi }: NetworkRowProps) {
  const { t } = useTranslation();
  const { chosen, joiningId, settling } = wifi;
  const bars = barsOf(network.bars);
  const Signal = SIGNALS[bars];
  const joining = joiningId === network.id;
  const mine = chosen?.network.id === network.id ? chosen : null;
  const asksPassword = Boolean(mine?.asksPassword);
  const failed = Boolean(mine?.problem) && !asksPassword;
  const joinable =
    network.kind === "open" ||
    network.kind === "password" ||
    (network.kind === "account" && network.saved);
  const connected = network.connected && !joiningId;

  const note = joining
    ? "reconnect.row.connecting"
    : failed
      ? bars === 1
        ? "reconnect.row.weak"
        : "reconnect.row.failed"
      : connected
        ? settling || internet === "internet"
          ? "reconnect.row.checking"
          : internet === "login"
            ? "reconnect.row.login"
            : "reconnect.row.noInternet"
        : network.kind === "unsupported"
          ? "reconnect.row.unsupported"
          : !joinable
            ? "reconnect.row.account"
            : network.saved
              ? "reconnect.row.saved"
              : network.kind === "open"
                ? "reconnect.row.open"
                : "reconnect.row.secured";

  const face = (
    <>
      <span aria-hidden className="relative size-5 shrink-0">
        <Wifi className="absolute inset-0 size-5 text-input" strokeWidth={1.75} />
        <Signal className="absolute inset-0 size-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium">{network.name}</span>
        <span
          role={joining || failed ? "status" : undefined}
          className={cn(
            "block text-note font-normal whitespace-normal text-muted-foreground",
            joining && "text-brand-text",
            failed && "text-destructive",
            connected && !settling && internet !== "internet" && "text-warning",
          )}
        >
          {t(note)}
        </span>
      </span>
      <span className="sr-only">{t(SIGNAL_LABELS[bars])}</span>
    </>
  );

  const isButton = joinable && !connected && !asksPassword && !failed && !joining;

  return (
    <li className={cn((mine || connected) && "bg-muted")}>
      {isButton ? (
        <Button
          variant="ghost"
          disabled={joiningId !== null}
          className="h-auto w-full justify-start gap-4 rounded-none px-6 py-2 text-start"
          onClick={() => wifi.choose(network)}
        >
          {face}
          {network.kind !== "open" && <Lock aria-hidden className="text-muted-foreground" />}
        </Button>
      ) : (
        <div className="flex items-center gap-4 px-6 py-2">
          {face}
          {joining && !asksPassword && (
            <LoaderCircle
              aria-hidden
              className="size-4 animate-spin text-brand-text motion-reduce:animate-none"
            />
          )}
          {failed && (
            <Button
              variant="outline"
              className="h-8.5 px-3.5"
              disabled={joiningId !== null}
              onClick={() => wifi.choose(network)}
            >
              {t("reconnect.tryAgain")}
            </Button>
          )}
        </div>
      )}
      {asksPassword && (
        <PasswordForm
          name={network.name}
          problem={mine?.problem ?? null}
          joining={joining}
          onConnect={(password) => wifi.connect(network, password)}
          onCancel={wifi.cancel}
        />
      )}
    </li>
  );
}
