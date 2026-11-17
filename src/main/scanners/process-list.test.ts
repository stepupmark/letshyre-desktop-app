import { expect, test } from "vitest";
import { appBundleOf } from "@shared/blocklist/blocklist";
import { matchRunning } from "./process-list";

test("matches image names ignoring case and macOS bundle suffixes", () => {
  const blocked = ["zoom.exe", "chrome.exe", "zoom.us.app", "obs.app"];
  expect(
    matchRunning(["Zoom.exe", "notchrome.exe", "zoom.us", "obs", "obsidian"], blocked),
  ).toEqual(["zoom.exe", "zoom.us.app", "obs.app"]);
});

test("a macOS helper is matched by the app bundle it lives in", () => {
  const helper = "/Applications/Brave Browser.app/Contents/Frameworks/Helper.app/Contents/MacOS/x";
  expect(matchRunning([appBundleOf(helper) ?? ""], ["brave browser.app"])).toEqual([
    "brave browser.app",
  ]);
});
