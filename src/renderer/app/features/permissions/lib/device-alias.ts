// Windows lists its default and communications devices again under these ids.
export const DEVICE_ALIASES = new Set(["default", "communications"]);

// A track opened on an alias reports the alias, so the real device is found through its group.
export const resolveAlias = (
  devices: readonly Pick<MediaDeviceInfo, "deviceId" | "groupId" | "kind">[],
  kind: MediaDeviceKind,
  id: string,
): string => {
  if (!DEVICE_ALIASES.has(id)) return id;
  const alias = devices.find((device) => device.kind === kind && device.deviceId === id);
  const real = devices.find(
    (device) =>
      device.kind === kind &&
      !DEVICE_ALIASES.has(device.deviceId) &&
      device.groupId === alias?.groupId,
  );
  return real?.deviceId ?? id;
};
