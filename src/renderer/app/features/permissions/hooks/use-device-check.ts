import { useState } from "react";
import { mediaErrorKey, type MediaErrorKey } from "../lib/media-errors";
import { requestMediaAccess } from "../services/permissions.service";
import { useDevicesStore } from "../stores/devices.store";

export type DeviceKind = "camera" | "microphone";

export type DeviceState =
  { status: "idle" | "requesting" | "allowed" } | { status: "denied"; errorKey: MediaErrorKey };

const CONSTRAINTS: Record<DeviceKind, MediaStreamConstraints> = {
  camera: { video: true },
  microphone: { audio: true },
};

// Opens the device once to prove it works, records which one, and closes it again.
export function useDeviceCheck(kind: DeviceKind) {
  const [state, setState] = useState<DeviceState>({ status: "idle" });

  const request = async () => {
    setState({ status: "requesting" });
    try {
      const access = await requestMediaAccess();
      if (access[kind] === "denied" || access[kind] === "restricted") {
        setState({ status: "denied", errorKey: "perm.errorBlocked" });
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia(CONSTRAINTS[kind]);
      const deviceId = stream.getTracks()[0]?.getSettings().deviceId;
      stream.getTracks().forEach((track) => track.stop());
      if (deviceId) useDevicesStore.getState().setDevice(kind, deviceId);
      setState({ status: "allowed" });
    } catch (error) {
      setState({ status: "denied", errorKey: mediaErrorKey(error) });
    }
  };

  return { state, request };
}
