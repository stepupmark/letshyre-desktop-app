import { AxiosError, AxiosHeaders } from "axios";
import { expect, test } from "vitest";
import { refreshFailureAction } from "./auth-manager";

const answered = (status: number) =>
  new AxiosError("refused", "ERR_BAD_REQUEST", undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: null,
  });

test("a refresh that never reached the server keeps the session", () => {
  expect(refreshFailureAction(new AxiosError("down", "ERR_NETWORK"), "authenticated")).toBe(
    "retry",
  );
  expect(refreshFailureAction(answered(503), "interviewing")).toBe("retry");
});

test("a rejected refresh signs out, but only after the interview", () => {
  expect(refreshFailureAction(answered(401), "role")).toBe("signOut");
  expect(refreshFailureAction(null, "authenticated")).toBe("signOut");
  expect(refreshFailureAction(answered(401), "interviewing")).toBe("signOutAfterInterview");
  expect(refreshFailureAction(answered(400), "submitting")).toBe("signOutAfterInterview");
});
