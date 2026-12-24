import { AxiosError, AxiosHeaders } from "axios";
import { expect, test } from "vitest";
import { classifyLoginError, parseLoginResponse } from "./auth.api";

const body = (data: Record<string, unknown>, success = true) => ({
  success,
  data: {
    access_token: "a",
    refresh_token: "r",
    id: 7,
    email: "c@example.test",
    name: "C",
    ...data,
  },
});

test("only an active candidate account gets in", () => {
  expect(parseLoginResponse(body({ role: "Candidate" }))).toMatchObject({
    ok: true,
    user: { id: "7", role: "Candidate" },
    tokens: { accessToken: "a", refreshToken: "r" },
  });
  expect(parseLoginResponse(body({ role: "Recruiter" }))).toEqual({ ok: false, code: "wrongRole" });
  expect(parseLoginResponse(body({ role: undefined }))).toEqual({ ok: false, code: "wrongRole" });
  expect(parseLoginResponse(body({ role: "Candidate", is_active: false }))).toEqual({
    ok: false,
    code: "accountInactive",
  });
});

test.each([
  [401, "invalidCredentials"],
  [403, "refused"],
])("a sign-in answered with %i reads as %s", (status, code) => {
  const error = new AxiosError("no", undefined, undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: null,
  });
  expect(classifyLoginError(error)).toEqual({ ok: false, code });
});

test("a 200 with success false is a bad login, a broken body is malformed", () => {
  expect(parseLoginResponse(body({ role: "Candidate" }, false))).toEqual({
    ok: false,
    code: "invalidCredentials",
  });
  expect(parseLoginResponse({ success: true, data: { id: 1 } })).toEqual({
    ok: false,
    code: "malformedResponse",
  });
});
