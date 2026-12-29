import { expect, test } from "vitest";
import { monthsFromYears } from "./experience";

test("reads the API's years.months, not decimal years", () => {
  expect(monthsFromYears(3.5)).toBe(41);
  expect(monthsFromYears(1.1)).toBe(22);
  expect(monthsFromYears("1.10")).toBe(22);
  expect(monthsFromYears("0.11")).toBe(11);
  expect(monthsFromYears("1.70")).toBe(19);
  expect(monthsFromYears("Jan 2021 – Present")).toBeNull();
});
