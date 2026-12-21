import { useEffect, useState } from "react";

// Windows lists its default and communications devices again under these ids.
const ALIASES = new Set(["default", "communications"]);

// The cameras or microphones on this computer, kept current as devices come and go. Labels
// are only filled in once access is allowed, so the list waits for that.
export function useMediaDevices(kind: "videoinput" | "audioinput", allowed: boolean) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);

  useEffect(() => {
    if (!allowed) return undefined;
    let live = true;
    const load = async () => {
      const all = await navigator.mediaDevices.enumerateDevices();
      if (live) {
        setDevices(all.filter((device) => device.kind === kind && !ALIASES.has(device.deviceId)));
      }
    };
    const reload = () => void load().catch(() => undefined);
    reload();
    navigator.mediaDevices.addEventListener("devicechange", reload);
    return () => {
      live = false;
      navigator.mediaDevices.removeEventListener("devicechange", reload);
    };
  }, [kind, allowed]);

  return devices;
}
