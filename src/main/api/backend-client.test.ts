import { expect, test, vi } from "vitest";
import { createBackendClient, createHttp, describeFailure, type FetchFn } from "./backend-client";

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

test("a failed refresh surfaces the 401 without looping", async () => {
  const { client, refreshTokens } = setup(null);

  await expect(client.get("/a")).rejects.toMatchObject({ response: { status: 401 } });
  expect(refreshTokens).toHaveBeenCalledTimes(1);
});

test("a request with no response keeps its id and transport cause for the log", async () => {
  const http = createHttp("http://api.test/v1/", async () => {
    throw new Error("net::ERR_CONNECTION_REFUSED");
  });
  const error: unknown = await http.post("/login/?next=x", {}).catch((caught: unknown) => caught);
  expect(describeFailure(error)).toMatch(
    /^POST http:\/\/api\.test\/v1\/login\/ \[[\w-]{36}\] -> net::ERR_CONNECTION_REFUSED$/,
  );
});
