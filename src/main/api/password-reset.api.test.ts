import { expect, test } from "vitest";
import { resetErrorOf } from "./password-reset.api";

test("an unknown email is recognised, so the page can hide it", () => {
  const error = {
    isAxiosError: true,
    response: { status: 404, data: { message: "No account found with this email address." } },
  };
  expect(resetErrorOf(error, "sendFailed")).toBe("noAccount");
});
