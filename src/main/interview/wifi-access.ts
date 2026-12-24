import { BROWSER_APPS } from "@shared/blocklist/app-list";
import { displayName } from "@shared/blocklist/blocklist";
import type { WifiJoin, WifiNetwork, WifiStatus } from "@shared/wifi/wifi.schema";
import { IpcError } from "@shared/ipc/result";
import { record } from "@main/journal/event-journal";
import {
  closeWithSentinel,
  internetLevel,
  joinWifi,
  lookForWifi,
  onProcessStarted,
  turnWifiOn,
} from "@main/sentinel/sentinel-client";

// Windows asks for location once, the first time an app lists Wi-Fi. That question must come up
// in setup, so a list never looked at there is not asked for behind the lock.
let looked = false;

export const isWifiListHidden = async (): Promise<boolean> => {
  const found = await lookForWifi();
  looked ||= found !== null;
  return found?.state === "blocked";
};

// Joining an open network can make Windows open its login page in a browser.
const LOGIN_PAGE_MS = 60_000;

const BROWSERS: ReadonlySet<string> = new Set(BROWSER_APPS);
const BROWSER_NAMES: ReadonlySet<string> = new Set(BROWSER_APPS.map(displayName));

// Networks keep their place while the list refreshes, so a click never lands on another one.
export const keepOrder = (
  networks: readonly WifiNetwork[],
  order: readonly string[],
): WifiNetwork[] => {
  const place = new Map(order.map((id, index) => [id, index]));
  const last = order.length;
  return networks.toSorted(
    (a, b) =>
      Number(b.connected) - Number(a.connected) ||
      (place.get(a.id) ?? last) - (place.get(b.id) ?? last),
  );
};

// Wi-Fi for the reconnect screen, and only while that screen is showing.
export const createWifiAccess = (isOffline: () => boolean) => {
  let networks: WifiNetwork[] = [];
  let loginPageUntil = -Infinity;

  const assertOffline = () => {
    if (!isOffline()) throw new IpcError("WRONG_STATE");
  };

  const expectsLoginPage = () => performance.now() < loginPageUntil;

  const offStarts = onProcessStarted((image) => {
    if (!expectsLoginPage() || !BROWSERS.has(image)) return;
    void closeWithSentinel({ kind: "app", process: image }).then((outcome) =>
      record({ type: "wifi.loginPageClosed", image, outcome }),
    );
  });

  return {
    status: async (): Promise<WifiStatus> => {
      assertOffline();
      const [internet, found] = await Promise.all([
        internetLevel(),
        looked ? lookForWifi() : Promise.resolve(null),
      ]);
      networks = keepOrder(
        found?.networks ?? [],
        networks.map(({ id }) => id),
      );
      return { state: found?.state ?? "unavailable", networks, internet };
    },

    join: async (input: WifiJoin) => {
      assertOffline();
      const network = networks.find(({ id }) => id === input.id);
      if (!network) return "outOfReach";
      if (network.kind === "open") loginPageUntil = performance.now() + LOGIN_PAGE_MS;
      const outcome = (await joinWifi(input)) ?? "failed";
      // The network's name says where the candidate is, so it stays out of the record.
      record({ type: "wifi.join", outcome, kind: network.kind, saved: network.saved });
      return outcome;
    },

    turnOn: async (): Promise<boolean> => {
      assertOffline();
      const on = await turnWifiOn();
      record({ type: "wifi.turnedOn", on });
      return on;
    },

    expectsLoginPage,

    isLoginPage: (apps: readonly string[]): boolean =>
      expectsLoginPage() && apps.length > 0 && apps.every((name) => BROWSER_NAMES.has(name)),

    stop: offStarts,
  };
};

export type WifiAccess = ReturnType<typeof createWifiAccess>;
