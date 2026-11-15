import { expect, test } from "vitest";
import { isSameOrigin } from "./same-origin";

test("accepts only the trusted scheme and host", () => {
  expect(isSameOrigin("app://bundle/setup/security", "app://bundle")).toBe(true);
  expect(isSameOrigin("http://localhost:5173/", "http://localhost:5173")).toBe(true);

  expect(isSameOrigin("app://evil/", "app://bundle")).toBe(false);
  expect(isSameOrigin("file:///C:/x.html", "app://bundle")).toBe(false);
  expect(isSameOrigin("http://localhost:5174/", "http://localhost:5173")).toBe(false);
  expect(isSameOrigin("https://bundle/", "app://bundle")).toBe(false);
  expect(isSameOrigin("not a url", "app://bundle")).toBe(false);
});
