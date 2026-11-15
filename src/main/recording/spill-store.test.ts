import { randomBytes } from "node:crypto";
import { expect, test } from "vitest";
import { open, seal } from "./spill-store";

test("a sealed chunk opens only at its own index and with its own key", () => {
  const key = randomBytes(32);
  const chunk = new Uint8Array([1, 2, 3, 4]);
  const sealed = seal(key, 7, chunk);

  expect([...open(key, 7, sealed)]).toEqual([1, 2, 3, 4]);
  expect(() => open(key, 8, sealed)).toThrow();
  expect(() => open(randomBytes(32), 7, sealed)).toThrow();
});
