import { AxiosError } from "axios";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { InterviewApi, StartedInterview } from "@main/api/interview.api";
import { createInterviewController } from "./interview-controller";

vi.mock("@main/journal/event-journal", () => ({ record: () => undefined }));
vi.mock("@main/platform/logger", () => ({ logger: { warn: () => undefined } }));
vi.mock("@main/session/session-store", () => ({
  getSession: () => ({ step: "locked", user: { id: "u1" } }),
  dispatchSession: () => false,
}));
const pending = vi.hoisted(() => ({ saved: false }));
vi.mock("./pending-submission", () => ({
  savePendingSubmission: async () => (pending.saved = true),
  clearPendingSubmission: async () => {
    pending.saved = false;
    return true;
  },
}));
const onLateSubmit = vi.fn();

const started = {
  interviewId: "i1",
  sessionId: "s1",
  visionToken: null,
  question: { text: "Q1" },
  questionNumber: 1,
  total: 2,
  remainingMs: null,
} as unknown as StartedInterview;

const offline = () => new AxiosError("offline");

const controllerWith = (api: Partial<InterviewApi>) =>
  createInterviewController({
    api: api as InterviewApi,
    limits: { strikes: 3, disconnects: 3 },
    durationMs: 600_000,
    practice: false,
    getRoleChoice: () => null,
    isReachable: async () => true,
    heartbeat: async () => ({ remainingMs: null }),
    modeOf: () => undefined,
    onVisionToken: () => undefined,
    onChange: () => undefined,
    onLiveChange: () => undefined,
    onLateSubmit,
  });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test("a start lost to the network is retried with the same key", async () => {
  const start = vi.fn().mockRejectedValueOnce(offline()).mockResolvedValueOnce(started);
  const controller = controllerWith({ start });

  const begun = controller.begin();
  await vi.advanceTimersByTimeAsync(3000);
  await begun;

  expect(start).toHaveBeenCalledTimes(2);
  expect(start.mock.calls[0]?.[1]).toBe(start.mock.calls[1]?.[1]);
  expect(controller.view().phase).toBe("active");
  controller.dispose();
});

test("a submission that keeps failing is saved and the candidate let out", async () => {
  const autoSubmit = vi.fn().mockRejectedValue(offline());
  const controller = controllerWith({ start: async () => started, autoSubmit });
  await controller.begin();

  controller.exit();
  await vi.advanceTimersByTimeAsync(30_000);

  expect(autoSubmit).toHaveBeenCalledTimes(3);
  expect(controller.view()).toMatchObject({
    phase: "ended",
    endReason: "pending",
    pendingOnDisk: true,
  });
});

const reply = { next: { text: "Q2" }, questionNumber: 2, completed: false, scorecard: null };

test.each([
  ["text", { kind: "text", answer: "typed" }],
  ["voice", { kind: "audio", audio: new Uint8Array([1]), mimeType: "audio/webm" }],
] as const)("ending while a %s answer is being sent delivers it once", async (_kind, input) => {
  const sent = Promise.withResolvers<unknown>();
  const answer = vi.fn(() => sent.promise);
  const autoSubmit = vi.fn(async () => ({ scorecard: null, terminated: false }));
  const controller = controllerWith({ start: async () => started, answer, autoSubmit } as never);
  await controller.begin();
  if (input.kind === "text") controller.saveDraft({ questionNumber: 1, text: input.answer });
  else controller.saveVoice({ questionNumber: 1, take: input });

  void controller.answer(input);
  controller.exit();
  await vi.advanceTimersByTimeAsync(1000);
  expect(autoSubmit).not.toHaveBeenCalled();
  sent.resolve(reply);
  await vi.advanceTimersByTimeAsync(0);

  expect(answer).toHaveBeenCalledTimes(1);
  expect(autoSubmit).toHaveBeenCalledExactlyOnceWith(expect.anything(), "candidate_exit", "", null);
  expect(controller.view().phase).toBe("ended");
});

test("an answer that fails as the interview ends still goes with the submission", async () => {
  const answer = vi.fn().mockRejectedValue(offline());
  const autoSubmit = vi.fn(async () => ({ scorecard: null, terminated: false }));
  const controller = controllerWith({ start: async () => started, answer, autoSubmit });
  await controller.begin();

  const failed = expect(controller.answer({ kind: "text", answer: "typed" })).rejects.toThrow();
  controller.exit();
  await vi.advanceTimersByTimeAsync(0);
  await failed;

  expect(autoSubmit).toHaveBeenCalledWith(expect.anything(), "candidate_exit", "typed", null);
});

test("a submission taken after the candidate was let out is not kept to send again", async () => {
  const sent = Promise.withResolvers<{ scorecard: null; terminated: boolean }>();
  const autoSubmit = vi.fn(() => sent.promise);
  const controller = controllerWith({ start: async () => started, autoSubmit });
  await controller.begin();

  controller.endFor("renderer_crash");
  await vi.advanceTimersByTimeAsync(5000);
  controller.deferSubmit();
  await vi.advanceTimersByTimeAsync(0);
  expect(pending.saved).toBe(true);
  sent.resolve({ scorecard: null, terminated: false });
  await controller.recoveryReady();

  expect(pending.saved).toBe(false);
  expect(onLateSubmit).toHaveBeenCalledTimes(1);
});
