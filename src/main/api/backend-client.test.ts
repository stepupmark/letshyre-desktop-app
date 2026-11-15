import { expect, test, vi } from "vitest";
import { createBackendClient, type FetchFn } from "./backend-client";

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
