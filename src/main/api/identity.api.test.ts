import { expect, test } from "vitest";
import { photoBodySchema } from "./identity.api";

test("only an explicit true match passes the photo check", () => {
  expect(photoBodySchema.parse({ success: true, data: { match: true } })).toBe(true);
  expect(photoBodySchema.parse({ match: true })).toBe(true);
  expect(photoBodySchema.parse({ data: { match: "true" } })).toBe(false);
  expect(photoBodySchema.parse({ success: true })).toBe(false);
});
