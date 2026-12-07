import { expect, test } from "vitest";
import { backspace, newline, shiftLines, typeChar } from "./code-editing";

test("Enter keeps the indent, opens a block and splits a bracket pair", () => {
  expect(newline("  x = 1", 7, 7)).toEqual({ text: "  x = 1\n  ", start: 10, end: 10 });
  expect(newline("if (a) {}", 8, 8)).toEqual({ text: "if (a) {\n  \n}", start: 11, end: 11 });
});

test("brackets and quotes pair up, and typing the closer steps over it", () => {
  expect(typeChar("f", 1, 1, "(")).toEqual({ text: "f()", start: 2, end: 2 });
  expect(typeChar("f()", 2, 2, ")")).toEqual({ text: "f()", start: 3, end: 3 });
  expect(typeChar("ab", 0, 2, '"')).toEqual({ text: '"ab"', start: 1, end: 3 });
  expect(typeChar("it", 2, 2, "'")).toBeNull();
  expect(backspace("f()", 2, 2)).toEqual({ text: "f", start: 1, end: 1 });
});

test("Shift+Tab outdents every selected line and keeps the selection on them", () => {
  expect(shiftLines("  a\n  b\nc", 2, 7, true)).toEqual({ text: "a\nb\nc", start: 0, end: 3 });
  expect(shiftLines("a", 0, 0, true)).toBeNull();
});
