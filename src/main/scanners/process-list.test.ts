import { expect, test } from "vitest";
import { matchMacCommands, matchWindowsImages } from "./process-list";

const blocked = ["zoom.exe", "chrome.exe", "zoom.us.app", "obs.app"];

test("windows: matches whole quoted image names, ignoring case", () => {
  const stdout = [
    '"System Idle Process","0","Services","0","8 K"',
    '"Zoom.exe","4412","Console","1","90,000 K"',
    '"notchrome.exe","10","Console","1","1 K"',
    "",
  ].join("\r\n");
  expect(matchWindowsImages(stdout, blocked)).toEqual(["zoom.exe"]);
});

test("macos: matches the command name with or without a bundle suffix", () => {
  const stdout = "launchd\n/Applications/zoom.us\nOBS\nobsidian\n";
  expect(matchMacCommands(stdout, blocked)).toEqual(["zoom.us.app", "obs.app"]);
});
