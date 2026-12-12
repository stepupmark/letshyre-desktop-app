import { expect, test } from "vitest";
import { unexpectedSwitches } from "./launch-switches";

test("only the updater's and restore guard's flags and plain arguments are allowed", () => {
  expect(unexpectedSwitches(["--updated", "letshyre://open"], "win32")).toEqual([]);
  expect(unexpectedSwitches(["--restore-guard=4120:1765526400000"], "win32")).toEqual([]);
  expect(
    unexpectedSwitches(
      [
        "--proxy-server=127.0.0.1:8080",
        "-ignore-certificate-errors",
        "/remote-debugging-port=9222",
      ],
      "win32",
    ),
  ).toHaveLength(3);
  expect(unexpectedSwitches(["-proxy-server=127.0.0.1:8080", "/Users/x"], "darwin")).toEqual([
    "-proxy-server=127.0.0.1:8080",
  ]);
});
