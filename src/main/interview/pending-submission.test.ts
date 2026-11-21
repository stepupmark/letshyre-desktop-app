import { AxiosError, AxiosHeaders } from "axios";
import { beforeEach, expect, test, vi } from "vitest";
import type { InterviewApi, InterviewIds } from "@main/api/interview.api";
import { savePendingSubmission, sendPendingSubmission } from "./pending-submission";

const disk = vi.hoisted(() => ({ text: null as string | null }));

vi.mock("electron", () => ({ app: { getPath: () => "" } }));
vi.mock("@main/journal/event-journal", () => ({ record: () => undefined }));
vi.mock("@main/platform/logger", () => ({ logger: { warn: () => undefined } }));
vi.mock("@main/platform/protected-file", () => ({
  protectedFile: () => ({
    read: async () => disk.text,
    write: async (text: string) => ((disk.text = text), true),
    remove: async () => void (disk.text = null),
  }),
}));

const refused = (status: number) =>
  new AxiosError("refused", "ERR", undefined, undefined, {
    status,
    data: null,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
  });

const apiWith = (autoSubmit: InterviewApi["autoSubmit"]) => ({ autoSubmit }) as InterviewApi;

const entry = (sessionId: string) => ({
  userId: "u1",
  interviewId: `i-${sessionId}`,
  sessionId,
  reason: "system_shutdown" as const,
  draft: "half an answer",
});

beforeEach(async () => {
  disk.text = null;
  await savePendingSubmission(entry("s1"));
});

test("only the account that took the interview sends it, once", async () => {
  const autoSubmit = vi.fn(async () => ({ scorecard: null, terminated: false }));

  await sendPendingSubmission(apiWith(autoSubmit), "someone-else");
  expect(autoSubmit).not.toHaveBeenCalled();

  await sendPendingSubmission(apiWith(autoSubmit), "u1");
  await sendPendingSubmission(apiWith(autoSubmit), "u1");
  expect(autoSubmit).toHaveBeenCalledTimes(1);
  expect(autoSubmit).toHaveBeenCalledWith(
    expect.objectContaining({ sessionId: "s1" }),
    "system_shutdown",
    "half an answer",
  );
});

test("a network failure keeps it, a refusal drops it", async () => {
  await sendPendingSubmission(
    apiWith(() => Promise.reject(new AxiosError("offline"))),
    "u1",
  );
  expect(disk.text).not.toBeNull();

  await sendPendingSubmission(
    apiWith(() => Promise.reject(refused(409))),
    "u1",
  );
  expect(disk.text).toBeNull();
});

test("a later interview's save keeps an earlier one that is still unsent", async () => {
  await savePendingSubmission(entry("s2"));
  const autoSubmit = vi.fn(async (_ids: InterviewIds) => ({ scorecard: null, terminated: false }));

  await sendPendingSubmission(apiWith(autoSubmit), "u1");

  expect(autoSubmit.mock.calls.map(([ids]) => ids.sessionId)).toEqual(["s1", "s2"]);
  expect(disk.text).toBeNull();
});
