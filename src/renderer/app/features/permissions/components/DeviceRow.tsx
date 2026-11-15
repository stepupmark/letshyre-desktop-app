import { Camera, LoaderCircle, Mic } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { DeviceKind, DeviceState } from "../hooks/useDeviceCheck";

const COPY = {
  camera: {
    icon: Camera,
    name: "perm.cameraName",
    desc: "perm.cameraDesc",
    allow: "perm.allowCamera",
  },
  microphone: { icon: Mic, name: "perm.micName", desc: "perm.micDesc", allow: "perm.allowMic" },
} as const;

type DeviceRowProps = { kind: DeviceKind; state: DeviceState; onRequest: () => void };

export function DeviceRow({ kind, state, onRequest }: DeviceRowProps) {
  const { t } = useTranslation();
  const copy = COPY[kind];
  const Icon = copy.icon;

  return (
    <li className="flex flex-col gap-3 rounded-lg border bg-card p-4">
      <div className="flex items-center gap-3">
        <Icon aria-hidden className="size-5 text-primary" />
        <div className="flex flex-1 flex-col">
          <p className="font-medium">{t(copy.name)}</p>
          <p className="text-sm text-muted-foreground">{t(copy.desc)}</p>
        </div>
        {state.status === "allowed" ? (
          <span className="text-sm font-medium text-primary">{t("perm.allowed")}</span>
        ) : (
          <Button
            variant={state.status === "denied" ? "outline" : "default"}
            disabled={state.status === "requesting"}
            onClick={onRequest}
          >
            {state.status === "requesting" && <LoaderCircle aria-hidden className="animate-spin" />}
            {state.status === "requesting"
              ? t("perm.requesting")
              : state.status === "denied"
                ? t("perm.tryAgain")
                : t(copy.allow)}
          </Button>
        )}
      </div>
      {state.status === "denied" && (
        <p role="alert" className="text-sm text-destructive">
          {t(state.errorKey, { label: t(copy.name) })}
        </p>
      )}
    </li>
  );
}
