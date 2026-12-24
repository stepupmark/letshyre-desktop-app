import { expect, test, vi } from "vitest";
import type { WifiNetwork } from "@shared/wifi/wifi.schema";
import { createWifiAccess, isWifiListHidden, keepOrder } from "./wifi-access";

const network = (id: string, extra: Partial<WifiNetwork> = {}): WifiNetwork => ({
  id,
  name: id,
  bars: 3,
  kind: "password",
  saved: false,
  connected: false,
  ...extra,
});

const order = (list: WifiNetwork[]) => list.map(({ id }) => id);

const sentinel = vi.hoisted(() => ({
  lookForWifi: vi.fn(),
  joinWifi: vi.fn(async () => "joined"),
  turnWifiOn: vi.fn(async () => true),
  internetLevel: vi.fn(async () => "none"),
  closeWithSentinel: vi.fn(async () => "closed"),
  onProcessStarted: vi.fn((_listener: (image: string) => void) => () => undefined),
}));
const record = vi.hoisted(() => vi.fn());
vi.mock("@main/sentinel/sentinel-client", () => sentinel);
vi.mock("@main/journal/event-journal", () => ({ record }));

test("Wi-Fi can be used only while the interview is offline", async () => {
  const access = createWifiAccess(() => false);
  await expect(access.status()).rejects.toMatchObject({ code: "WRONG_STATE" });
  await expect(access.join({ id: "aa", password: null })).rejects.toMatchObject({
    code: "WRONG_STATE",
  });
  await expect(access.turnOn()).rejects.toMatchObject({ code: "WRONG_STATE" });
  expect(sentinel.joinWifi).not.toHaveBeenCalled();
  expect(sentinel.turnWifiOn).not.toHaveBeenCalled();
});

test("the list is never asked for behind the lock unless setup asked first", async () => {
  sentinel.lookForWifi.mockResolvedValue({ state: "ready", networks: [network("aa")] });
  const access = createWifiAccess(() => true);
  expect(await access.status()).toMatchObject({ state: "unavailable", networks: [] });
  expect(sentinel.lookForWifi).not.toHaveBeenCalled();

  await isWifiListHidden();
  expect(await access.status()).toMatchObject({ state: "ready", networks: [{ id: "aa" }] });
});

test("only a network on the list can be joined, and neither its name nor password is recorded", async () => {
  sentinel.lookForWifi.mockResolvedValue({ state: "ready", networks: [network("aa")] });
  const access = createWifiAccess(() => true);
  await isWifiListHidden();
  await access.status();
  expect(await access.join({ id: "bb", password: "secret-pass" })).toBe("outOfReach");
  expect(await access.join({ id: "aa", password: "secret-pass" })).toBe("joined");
  expect(JSON.stringify(record.mock.calls)).not.toMatch(/secret-pass|"aa"/);
});

test("a login page Windows opens after an open network is closed, not held against anyone", async () => {
  sentinel.lookForWifi.mockResolvedValue({
    state: "ready",
    networks: [network("aa", { kind: "open" })],
  });
  const access = createWifiAccess(() => true);
  const started = sentinel.onProcessStarted.mock.lastCall?.[0];
  await isWifiListHidden();
  await access.status();
  started?.("msedge.exe");
  expect(sentinel.closeWithSentinel).not.toHaveBeenCalled();
  expect(access.isLoginPage(["Microsoft Edge"])).toBe(false);

  await access.join({ id: "aa", password: null });
  started?.("msedge.exe");
  started?.("anydesk.exe");
  expect(sentinel.closeWithSentinel).toHaveBeenCalledExactlyOnceWith({
    kind: "app",
    process: "msedge.exe",
  });
  expect(access.isLoginPage(["Microsoft Edge"])).toBe(true);
  expect(access.isLoginPage(["Microsoft Edge", "AnyDesk"])).toBe(false);
});

test("networks keep their place as signals change", () => {
  const next = [network("cc"), network("bb"), network("aa")];
  expect(order(keepOrder(next, ["aa", "bb"]))).toEqual(["aa", "bb", "cc"]);
  expect(
    order(keepOrder([network("aa"), network("bb", { connected: true })], ["aa", "bb"])),
  ).toEqual(["bb", "aa"]);
});
