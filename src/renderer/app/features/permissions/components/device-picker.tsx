import { useTranslation } from "react-i18next";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useMediaDevices } from "../hooks/use-media-devices";
import { useDevicesStore } from "../stores/devices.store";
import type { DeviceKind } from "../hooks/use-device-check";

const KIND = { camera: "videoinput", microphone: "audioinput" } as const;

// With one device there is nothing to pick, so its name just shows, unless the caller hides it.
export function DevicePicker({
  kind,
  showSingle = true,
}: {
  kind: DeviceKind;
  showSingle?: boolean;
}) {
  const { t } = useTranslation();
  const devices = useMediaDevices(KIND[kind], true);
  const chosen = useDevicesStore((state) =>
    kind === "camera" ? state.cameraId : state.microphoneId,
  );
  const setDevice = useDevicesStore((state) => state.setDevice);
  const label = t(kind === "camera" ? "perm.chooseCamera" : "perm.chooseMic");

  if (devices.length === 0) return null;
  if (devices.length === 1) {
    if (!showSingle) return null;
    return <p className="truncate text-xs text-muted-foreground">{devices[0]?.label}</p>;
  }
  return (
    <NativeSelect
      size="sm"
      aria-label={label}
      value={chosen ?? ""}
      onChange={(event) => setDevice(kind, event.target.value)}
      className="max-w-72"
    >
      {devices.map((device, index) => (
        <NativeSelectOption key={device.deviceId} value={device.deviceId}>
          {device.label || t("perm.unnamedDevice", { number: index + 1 })}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
