import { expect, test } from "vitest";
import { countWords } from "./word-guide";

test("only real words count, in languages without spaces too", () => {
  expect(countWords("")).toBe(0);
  expect(countWords(" ... !? \n")).toBe(0);
  expect(countWords("I don't stop,  ever.")).toBe(4);
  expect(countWords("私は毎日コードを書きます。")).toBeGreaterThan(3);
});
