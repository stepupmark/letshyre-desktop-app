import { expect, test, vi } from "vitest";
import {
  createBackendClient,
  createHttp,
  describeFailure,
  endpointOf,
  type FetchFn,
} from "./backend-client";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const setup = (refreshResult: string | null) => {
  let token = "old";
  const fetch = vi.fn<FetchFn>(async (input) => {
    const auth = input instanceof Request ? input.headers.get("authorization") : null;
    return auth === "Bearer new" ? json(200, { ok: true }) : json(401, {});
  });
  const refreshTokens = vi.fn(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    if (refreshResult) token = refreshResult;
    return refreshResult;
  });
  const client = createBackendClient({
    baseURL: "http://api.test",
    fetch,
    getAccessToken: () => token,
    getLanguage: () => "en",
    refreshTokens,
  });
  return { client, refreshTokens };
};

test("concurrent 401s trigger one refresh and every request is replayed", async () => {
  const { client, refreshTokens } = setup("new");

  const responses = await Promise.all([client.get("/a"), client.get("/b"), client.get("/c")]);

  expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
  expect(refreshTokens).toHaveBeenCalledTimes(1);
});

test("a persistent 401 stops after one refresh and one replay", async () => {
  const fetch = vi.fn(async () => json(401, {}));
  const refreshTokens = vi
    .fn<() => Promise<string | null>>()
    .mockResolvedValueOnce("fresh")
    .mockResolvedValue(null);
  const client = createBackendClient({
    baseURL: "http://api.test",
    fetch,
    getAccessToken: () => "token",
    getLanguage: () => "en",
    refreshTokens,
  });

  await expect(client.get("/a")).rejects.toMatchObject({ response: { status: 401 } });
  expect(refreshTokens).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledTimes(2);
});

test("an outstanding request does not deliver data after the candidate switches", async () => {
  let session = 1;
  const response = Promise.withResolvers<Response>();
  const fetch = vi.fn(() => response.promise);
  const client = createBackendClient({
    baseURL: "http://api.test",
    fetch,
    getAccessToken: () => "token",
    getSessionId: () => session,
    getLanguage: () => "en",
    refreshTokens: async () => null,
  });

  const request = client.get("/profile");
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  session += 1;
  response.resolve(json(200, { name: "Previous candidate" }));
  await expect(request).rejects.toMatchObject({ code: "WRONG_STATE" });
});

test("a request with no response keeps its id and transport cause for the log", async () => {
  const http = createHttp("http://api.test/v1/", async () => {
    throw new Error("net::ERR_CONNECTION_REFUSED");
  });
  const error: unknown = await http
    .post("/scorecard/private-id/?next=private-query", {})
    .catch((caught: unknown) => caught);
  expect(describeFailure(error)).not.toContain("private");
  expect(describeFailure(error)).toMatch(
    /^POST http:\/\/api\.test \[[\w-]{36}\] -> net::ERR_CONNECTION_REFUSED$/,
  );
  expect(endpointOf(error)).toBe("/v1/scorecard/:id/");
});
