import { expect, test } from "vitest";
import { firstNameOf } from "./first-name";

test("one-case names get a capital and mixed case is left alone", () => {
  expect(firstNameOf("shivaji kondeti")).toBe("Shivaji");
  expect(firstNameOf("  ASHA RAO")).toBe("Asha");
  expect(firstNameOf("mary-jane")).toBe("Mary-Jane");
  expect(firstNameOf("McKenzie")).toBe("McKenzie");
  expect(firstNameOf("   ")).toBeNull();
});
