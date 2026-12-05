import { expect, test } from "vitest";
import { createHttp } from "./backend-client";
import { createInterviewApi } from "./interview.api";

test("retrying an answer or finalization keeps the original idempotency key", async () => {
  const keys: (string | null)[] = [];
  const backend = createHttp("https://interviews.example.test", async (input, init) => {
    const request = new Request(input, init);
    const key = request.headers.get("Idempotency-Key");
    const first = !keys.includes(key);
    keys.push(key);
    if (first) throw new Error("net::ERR_CONNECTION_RESET");
    return Response.json({ success: true, data: { ai: { completed: true } } });
  });
  const api = createInterviewApi(backend);
  const ids = { interviewId: "interview", sessionId: "session" };
  const answer = () => api.answer(ids, { kind: "text", answer: "Sample answer" }, 2);
  const finish = () => api.autoSubmit(ids, "system_shutdown", "");

  await expect(answer()).rejects.toThrow();
  await expect(answer()).resolves.toMatchObject({ completed: true });
  await expect(finish()).rejects.toThrow();
  await expect(finish()).resolves.toMatchObject({ terminated: false });
  expect(keys).toEqual(["interview:2", "interview:2", "interview:submit", "interview:submit"]);
});
