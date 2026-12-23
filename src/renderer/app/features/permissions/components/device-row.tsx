import { Camera, Mic } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/motion";
import { Button } from "@/components/ui/button";
import type { DeviceKind, DeviceState } from "../hooks/use-device-check";
import type { MediaErrorKey } from "../lib/media-errors";
import { DevicePicker } from "./device-picker";
import { BlockedMark, GrantedMark, PermissionRow, type PermissionTone } from "./permission-row";

const COPY = {
  camera: { icon: Camera, name: "perm.cameraName", desc: "perm.cameraDesc" },
  microphone: { icon: Mic, name: "perm.micName", desc: "perm.micDesc" },
} as const;

type DeviceRowProps = {
  kind: DeviceKind;
  state: DeviceState;
  tone: PermissionTone;
  // An allowed device that stopped working, and how to try it again.
  lost?: { errorKey: MediaErrorKey; retry: () => void } | null;
  onRequest: () => void;
};

export function DeviceRow({ kind, state, tone, lost = null, onRequest }: DeviceRowProps) {
  const { t } = useTranslation();
  const copy = COPY[kind];
  const label = t(copy.name);
  const allowed = state.status === "allowed";
  const requesting = state.status === "requesting";
  const errorKey = state.status === "denied" ? state.errorKey : lost?.errorKey;

  return (
    <PermissionRow
      icon={copy.icon}
      name={label}
      tone={tone}
      desc={t(copy.desc)}
      detail={allowed && <DevicePicker kind={kind} />}
      action={
        <>
          {tone === "granted" && <GrantedMark />}
          {tone === "blocked" && <BlockedMark />}
          {!allowed && (
            <Button
              variant="outline"
              size="lg"
              aria-label={t("perm.allowDevice", { label })}
              disabled={requesting}
              onClick={onRequest}
            >
              <Spinner show={requesting} />
              {requesting
                ? t("perm.checking")
                : state.status === "denied"
                  ? t("perm.tryAgain")
                  : t("perm.allowShort")}
            </Button>
          )}
        </>
      }
      note={
        errorKey && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p role="alert" className="min-w-0 flex-1 basis-60 text-destructive">
              {t(errorKey, { label })}
            </p>
            {lost && (
              <Button variant="outline" onClick={lost.retry}>
                {t("perm.tryAgain")}
              </Button>
            )}
          </div>
        )
      }
    />
  );
}
