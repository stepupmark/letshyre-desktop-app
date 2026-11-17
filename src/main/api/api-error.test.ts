import { AxiosError, AxiosHeaders } from "axios";
import { expect, test } from "vitest";
import { toIpcError } from "./api-error";

const answered = (status: number) =>
  new AxiosError("refused", "ERR_BAD_REQUEST", undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: null,
  });

test("the server's own refusals keep their meaning", () => {
  expect(toIpcError(answered(422)).code).toBe("REJECTED");
  expect(toIpcError(answered(429)).code).toBe("RATE_LIMITED");
  expect(toIpcError(answered(401)).code).toBe("UNAUTHENTICATED");
  expect(toIpcError(answered(503)).code).toBe("SERVER");
});
