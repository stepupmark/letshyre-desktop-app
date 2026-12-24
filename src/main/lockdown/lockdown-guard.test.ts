import { EventEmitter } from "node:events";
import type { BrowserWindow } from "electron";
import { expect, test, vi } from "vitest";
import type { ForegroundOwner } from "@shared/sentinel/sentinel-protocol";
import {
  classifyFocusLoss,
  coversDisplay,
  shieldSpots,
  startLockdownGuard,
} from "./lockdown-guard";

vi.mock("electron", () => {
  const home = { id: 1, bounds: { x: 0, y: 0, width: 100, height: 100 } };
  return {
    app: { focus: () => undefined },
    globalShortcut: { register: () => true, unregister: () => undefined },
    screen: {
      on: () => undefined,
      off: () => undefined,
      getDisplayMatching: () => home,
      getAllDisplays: () => [home],
    },
  };
});
vi.mock("@main/journal/event-journal", () => ({ record: () => undefined }));
vi.mock("@main/platform/logger", () => ({ logger: { warn: () => undefined } }));

const display = (id: number, x: number) => ({ id, bounds: { x, y: 0, width: 1920, height: 1080 } });

test("shields go on every other display, and the same displays give the same key", () => {
  const first = shieldSpots([display(1, 0), display(2, 1920)], 1);
  expect(first.spots.map((spot) => spot.id)).toEqual([2]);
  expect(shieldSpots([display(1, 0), display(2, 1920)], 1).key).toBe(first.key);
  expect(shieldSpots([display(1, 0), display(2, 2560)], 1).key).not.toBe(first.key);
});

test("a window covers its display past its border, and not at 80% of it", () => {
  const screen = { x: 0, y: 0, width: 1536, height: 864 };
  expect(coversDisplay(screen, screen)).toBe(true);
  // What Windows reports for a kiosk window at 125%.
  expect(coversDisplay({ x: 0, y: 0, width: 1548, height: 871 }, screen)).toBe(true);
  expect(coversDisplay({ x: 0, y: 0, width: 1229, height: 691 }, screen)).toBe(false);
  expect(coversDisplay({ ...screen, x: 1536 }, screen)).toBe(false);
});

const owner = (name: string | null, pid: number | null, fromWindows = false) => ({
  name,
  pid,
  fromWindows,
});

test("focus counts as ours only by PID, and as a Windows prompt only from Windows itself", () => {
  const own = "letshyre secure interview.exe";
  expect(classifyFocusLoss(owner(own, 10), 10)).toBe("ours");
  expect(classifyFocusLoss(owner(own, 11), 10)).toBe("violation");
  expect(classifyFocusLoss(owner("smartscreen.exe", 12, true), 10)).toBe("system");
  expect(classifyFocusLoss(owner("smartscreen.exe", 12), 10)).toBe("violation");
  expect(classifyFocusLoss(owner("notepad.exe", 13, true), 10)).toBe("violation");
  expect(classifyFocusLoss(owner(null, null), 10)).toBe("nobody");
});

// The window loses focus for a second, then the watchdog brings it back.
const loseFocus = async (found: ForegroundOwner | null) => {
  vi.useFakeTimers();
  let focused = true;
  const window = Object.assign(new EventEmitter(), {
    isDestroyed: () => false,
    isFocused: () => focused,
    isVisible: () => true,
    isMinimized: () => false,
    isKiosk: () => true,
    isFullScreen: () => true,
    getBounds: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    moveTop: () => undefined,
    focus: () => {
      focused = true;
    },
  });
  const onViolation = vi.fn();
  const stop = startLockdownGuard(window as unknown as BrowserWindow, {
    onViolation,
    onBlockedFocus: ({ name }) => name === "slack.exe",
    onEmergency: () => undefined,
    foregroundOwner: async () => found,
    dialogOpen: () => false,
  });
  focused = false;
  window.emit("blur");
  await vi.advanceTimersByTimeAsync(3000);
  stop();
  vi.useRealTimers();
  return onViolation.mock.calls;
};

test("lost focus counts when the sentinel gives no answer", async () => {
  expect(await loseFocus(null)).toEqual([["focus_lost"]]);
});

test("focus taken by an app the scan deals with is not a second strike", async () => {
  expect(await loseFocus(owner("slack.exe", 99))).toEqual([]);
  expect(await loseFocus(owner("notepad.exe", 99))).toEqual([["focus_lost"]]);
});

test.runIf(process.platform === "win32")(
  "focus that no window holds for a moment does not count",
  async () => {
    expect(await loseFocus(owner(null, null))).toEqual([]);
  },
);
