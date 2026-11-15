import { expect, test } from "vitest";
import { matchRunning } from "./process-list";

test("matches image names ignoring case and macOS bundle suffixes", () => {
  const blocked = ["zoom.exe", "chrome.exe", "zoom.us.app", "obs.app"];
  expect(
    matchRunning(["Zoom.exe", "notchrome.exe", "zoom.us", "obs", "obsidian"], blocked),
  ).toEqual(["zoom.exe", "zoom.us.app", "obs.app"]);
});
