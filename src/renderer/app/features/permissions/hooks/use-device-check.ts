import { useEffect, useState } from "react";
import { resolveAlias } from "../lib/device-alias";
import { mediaErrorKey, type MediaErrorKey } from "../lib/media-errors";
import { requestMediaAccess } from "../services/permissions.service";
import { useDevicesStore } from "../stores/devices.store";

export type DeviceKind = "camera" | "microphone";

export type DeviceState =
  { status: "idle" | "requesting" | "allowed" } | { status: "denied"; errorKey: MediaErrorKey };

const constraints = (kind: DeviceKind, id: string | null): MediaStreamConstraints => {
  const track = id ? { deviceId: { exact: id } } : true;
  return kind === "camera" ? { video: track } : { audio: track };
};

const knownDevice = (kind: DeviceKind) => {
  const devices = useDevicesStore.getState();
  return kind === "camera" ? devices.cameraId : devices.microphoneId;
};

// Opens the device once to prove it works, records which one, and closes it again. A recheck
// opens the one already chosen, so a camera that went away shows here instead of being swapped.
const openDevice = async (kind: DeviceKind, id: string | null = null): Promise<DeviceState> => {
  try {
    const access = await requestMediaAccess();
    if (access[kind] === "denied" || access[kind] === "restricted") {
      return { status: "denied", errorKey: "perm.errorBlocked" };
    }
    const stream = await navigator.mediaDevices.getUserMedia(constraints(kind, id));
    const reported = stream.getTracks()[0]?.getSettings().deviceId;
    const deviceId =
      reported &&
      resolveAlias(
        await navigator.mediaDevices.enumerateDevices(),
        kind === "camera" ? "videoinput" : "audioinput",
        reported,
      );
    stream.getTracks().forEach((track) => track.stop());
    if (deviceId) useDevicesStore.getState().setDevice(kind, deviceId);
    return { status: "allowed" };
  } catch (error) {
    return { status: "denied", errorKey: mediaErrorKey(error) };
  }
};

// A device allowed earlier in this session shows as allowed straight away, then is checked
// again quietly, so coming back to this step doesn't ask twice.
export function useDeviceCheck(kind: DeviceKind) {
  const [state, setState] = useState<DeviceState>(() =>
    knownDevice(kind) ? { status: "allowed" } : { status: "idle" },
  );

  useEffect(() => {
    const known = knownDevice(kind);
    if (!known) return undefined;
    let live = true;
    const recheck = async () => {
      const next = await openDevice(kind, known);
      if (live) setState(next);
    };
    void recheck();
    return () => {
      live = false;
    };
  }, [kind]);

  const request = async (id?: string) => {
    setState({ status: "requesting" });
    setState(await openDevice(kind, id));
  };

  return { kind, state, request };
}
