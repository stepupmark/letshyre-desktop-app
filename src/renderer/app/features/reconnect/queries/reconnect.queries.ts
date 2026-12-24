import { queryOptions } from "@tanstack/react-query";
import { wifiStatus } from "../services/reconnect.service";

// Often enough to notice a hotspot coming up, without keeping the adapter scanning.
const REFRESH_MS = 4000;
// Windows' first list can hold only the network in use, until its scan is done.
const FIRST_REFRESH_MS = 1500;
const FIRST_LOOKS = 3;

export const refreshAfter = (looks: number): number =>
  looks <= FIRST_LOOKS ? FIRST_REFRESH_MS : REFRESH_MS;

export const reconnectKeys = {
  all: ["reconnect"] as const,
  wifi: () => [...reconnectKeys.all, "wifi"] as const,
  join: () => [...reconnectKeys.all, "join"] as const,
  turnOn: () => [...reconnectKeys.all, "turnOn"] as const,
  refresh: () => [...reconnectKeys.all, "refresh"] as const,
};

export const wifiQuery = () =>
  queryOptions({
    queryKey: reconnectKeys.wifi(),
    queryFn: wifiStatus,
    // A list from an earlier outage is worse than none.
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
