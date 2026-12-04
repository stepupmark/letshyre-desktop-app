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
vi.mock("./pending-submission", () => ({
  savePendingSubmission: async () => true,
  clearPendingSubmission: async () => true,
}));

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
