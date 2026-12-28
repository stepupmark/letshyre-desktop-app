import { AxiosError, AxiosHeaders } from "axios";
import { afterAll, beforeEach, expect, test, vi } from "vitest";
import type { InterviewApi, InterviewIds } from "@main/api/interview.api";
import {
  prunePendingSubmissions,
  savePendingSubmission,
  sendPendingSubmission,
} from "./pending-submission";

const disk = vi.hoisted(() => ({ text: null as string | null, writable: true }));

vi.mock("electron", () => ({ app: { getPath: () => "" } }));
vi.mock("@main/journal/event-journal", () => ({ record: () => undefined }));
vi.mock("@main/platform/logger", () => ({ logger: { warn: () => undefined } }));
vi.mock("@main/platform/protected-file", () => ({
  protectedFile: () => ({
    read: async () => disk.text,
    write: async (text: string) => {
      if (!disk.writable) return false;
      disk.text = text;
      return true;
    },
    remove: async () => void (disk.text = null),
  }),
}));

test("expired drafts are removed without being uploaded", async () => {
  await savePendingSubmission({ ...entry("old"), storedAt: Date.now() - 8 * 24 * 60 * 60_000 });
  await prunePendingSubmissions();
  expect(disk.text).not.toContain('"sessionId":"old"');
});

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

let now = Date.now();
const later = () => vi.setSystemTime((now += 60 * 60_000));
afterAll(() => vi.useRealTimers());

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  later();
  disk.text = null;
  disk.writable = true;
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
    undefined,
  );
});

test("timeout, rate limit and permanent refusal retain the pending record", async () => {
  await sendPendingSubmission(
    apiWith(() => Promise.reject(new AxiosError("offline"))),
    "u1",
  );
  expect(disk.text).not.toBeNull();

  for (const status of [408, 429]) {
    await sendPendingSubmission(
      apiWith(() => Promise.reject(refused(status))),
      "u1",
    );
    expect(disk.text).not.toBeNull();
  }
  await savePendingSubmission({ ...entry("refused"), userId: "u2" });
  await sendPendingSubmission(
    apiWith(() => Promise.reject(refused(409))),
    "u2",
  );
  expect(disk.text).toContain('"sessionId":"refused"');
});

test("a server in trouble is asked again after a wait, not on every pass", async () => {
  const autoSubmit = vi.fn(() => Promise.reject(refused(503)));
  await sendPendingSubmission(apiWith(autoSubmit), "u1");
  await sendPendingSubmission(apiWith(autoSubmit), "u1");
  expect(autoSubmit).toHaveBeenCalledTimes(1);
  later();
  await sendPendingSubmission(apiWith(autoSubmit), "u1");
  expect(autoSubmit).toHaveBeenCalledTimes(2);
});

test("a recovered voice take is acknowledged before finalization", async () => {
  await savePendingSubmission({
    ...entry("s2"),
    draft: "",
    voice: { audio: "AQ==", mimeType: "audio/webm", questionNumber: 2 },
  });
  const answer = vi
    .fn<InterviewApi["answer"]>()
    .mockRejectedValueOnce(refused(408))
    .mockResolvedValue({ next: null, questionNumber: 3, completed: false, scorecard: null });
  const autoSubmit = vi.fn(async (_ids: InterviewIds) => ({ scorecard: null, terminated: false }));
  const api = { ...apiWith(autoSubmit), answer };

  await sendPendingSubmission(api, "u1");
  expect(autoSubmit.mock.calls.map(([ids]) => ids.sessionId)).toEqual(["s1"]);
  later();
  await sendPendingSubmission(api, "u1");

  expect(autoSubmit.mock.calls.map(([ids]) => ids.sessionId)).toEqual(["s1", "s2"]);
  expect(answer).toHaveBeenLastCalledWith(
    expect.objectContaining({ sessionId: "s2" }),
    { kind: "audio", audio: new Uint8Array([1]), mimeType: "audio/webm" },
    2,
  );
  expect(disk.text).toBeNull();
});

test("a recovered voice take the server refuses for good does not block the submission", async () => {
  await savePendingSubmission({
    ...entry("s2"),
    voice: { audio: "AQ==", mimeType: "audio/webm", questionNumber: 2 },
  });
  const autoSubmit = vi.fn(async (_ids: InterviewIds) => ({ scorecard: null, terminated: false }));
  const answer = vi.fn<InterviewApi["answer"]>().mockRejectedValue(refused(422));

  await sendPendingSubmission({ ...apiWith(autoSubmit), answer }, "u1");

  expect(autoSubmit.mock.calls.map(([ids]) => ids.sessionId)).toEqual(["s1", "s2"]);
  expect(disk.text).toBeNull();
});

test("a failed disk write is reported while the app keeps the draft in memory", async () => {
  disk.writable = false;
  expect(await savePendingSubmission(entry("s3"))).toBe(false);
  const autoSubmit = vi.fn(async (_ids: InterviewIds) => ({ scorecard: null, terminated: false }));
  await sendPendingSubmission(apiWith(autoSubmit), "u1");
  expect(autoSubmit.mock.calls.map(([ids]) => ids.sessionId)).toEqual(["s1", "s3"]);
  expect(disk.text).toBeNull();
});
