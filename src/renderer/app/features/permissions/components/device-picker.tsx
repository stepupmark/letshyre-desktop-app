import { useTranslation } from "react-i18next";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useMediaDevices } from "../hooks/use-media-devices";
import { DEVICE_ALIASES } from "../lib/device-alias";
import { useDevicesStore } from "../stores/devices.store";
import type { DeviceKind } from "../hooks/use-device-check";

const KIND = { camera: "videoinput", microphone: "audioinput" } as const;

// With one device there is nothing to pick, so its name just shows, unless the caller hides it.
export function DevicePicker({
  kind,
  showSingle = true,
  onPick,
}: {
  kind: DeviceKind;
  showSingle?: boolean;
  // Takes the choice instead of storing it, for a device that has yet to be proved to work.
  onPick?: (id: string) => void;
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
    return <p className="truncate text-sm">{devices[0]?.label}</p>;
  }
  const known = devices.some((device) => device.deviceId === chosen);
  return (
    <NativeSelect
      aria-label={label}
      value={known && chosen ? chosen : ""}
      onChange={(event) =>
        onPick ? onPick(event.target.value) : setDevice(kind, event.target.value)
      }
      className="w-full [&>select]:h-9"
    >
      {!known && (
        <NativeSelectOption value="" disabled>
          {chosen && DEVICE_ALIASES.has(chosen) ? t("perm.systemDefault") : label}
        </NativeSelectOption>
      )}
      {devices.map((device, index) => (
        <NativeSelectOption key={device.deviceId} value={device.deviceId}>
          {device.label || t("perm.unnamedDevice", { number: index + 1 })}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
