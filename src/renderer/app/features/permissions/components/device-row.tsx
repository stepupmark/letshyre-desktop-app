import { Camera, Mic } from "lucide-react";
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

const TONE = {
  idle: "idle",
  requesting: "checking",
  allowed: "granted",
  denied: "blocked",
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
  const requesting = state.status === "requesting";
  // Another camera or microphone may work where this one did not; blocked access hides them all.
  const broken = state.status === "denied" && state.errorKey !== "perm.errorBlocked";

  return (
    <PermissionRow
      icon={copy.icon}
      name={label}
      tone={TONE[state.status]}
      desc={t(copy.desc)}
      picker={
        (allowed && <DevicePicker kind={kind} />) ||
        (broken && <DevicePicker kind={kind} showSingle={false} onPick={onRequest} />)
      }
      action={
        allowed ? (
          <GrantedMark />
        ) : (
          <Button
            variant="outline"
            className="h-8.5 px-3.5"
            aria-label={t("perm.allowDevice", { label })}
            disabled={requesting}
            onClick={() => onRequest()}
          >
            <Spinner show={requesting} />
            {requesting
              ? t("perm.checking")
              : state.status === "denied"
                ? t("perm.tryAgain")
                : t("perm.allowShort")}
          </Button>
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
