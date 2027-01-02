import { Camera, CircleDashed, Mic } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { Button } from "@/components/ui/button";
import type { DeviceKind, DeviceState } from "../hooks/use-device-check";
import { DevicePicker } from "./device-picker";
import { GrantedMark, PermissionRow } from "./permission-row";

const COPY = {
  camera: { icon: Camera, name: "perm.cameraName", desc: "perm.cameraDesc" },
  microphone: { icon: Mic, name: "perm.micName", desc: "perm.micDesc" },
} as const;

type DeviceRowProps = {
  kind: DeviceKind;
  state: DeviceState;
  onRequest: (id?: string) => void;
};

export function DeviceRow({ kind, state, onRequest }: DeviceRowProps) {
  const { t } = useTranslation();
  const copy = COPY[kind];
  const label = t(copy.name);
  const allowed = state.status === "allowed";
  // Another camera or microphone may work where this one did not; blocked access hides them all.
  const broken = state.status === "denied" && state.errorKey !== "perm.errorBlocked";

  return (
    <PermissionRow
      icon={copy.icon}
      name={label}
      desc={t(copy.desc)}
      picker={
        (allowed && <DevicePicker kind={kind} />) ||
        (broken && <DevicePicker kind={kind} showSingle={false} onPick={onRequest} />)
      }
      action={
        allowed ? (
          <GrantedMark />
        ) : state.status === "denied" ? (
          <Button
            variant="outline"
            className="h-8.5 px-3.5"
            aria-label={t("perm.tryDevice", { label })}
            onClick={() => onRequest()}
          >
            {t("perm.tryAgain")}
          </Button>
        ) : state.status === "requesting" ? (
          <span
            role="status"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Spinner show />
            {t("perm.checking")}
          </span>
        ) : (
          <CircleDashed aria-hidden strokeWidth={1.75} className="size-5 text-input" />
        )
      }
      note={
        state.status === "denied" && (
          <p role="alert" className="text-destructive">
            {t(state.errorKey, { label })}
          </p>
        )
      }
    />
  );
}
