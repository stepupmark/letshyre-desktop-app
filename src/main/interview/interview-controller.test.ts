import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { InterviewApi, StartedInterview } from "@main/api/interview.api";
import { createInterviewClock } from "./interview-clock";
import { createInterviewController } from "./interview-controller";

vi.mock("@main/journal/event-journal", () => ({ record: () => undefined }));
vi.mock("@main/platform/logger", () => ({
  logger: { warn: () => undefined, info: () => undefined },
}));
vi.mock("@main/session/session-store", () => ({
  getSession: () => ({ step: "locked", user: { id: "u1" } }),
  dispatchSession: () => false,
}));
// Fake timers move Date but not Node's own monotonic clock.
vi.mock("node:perf_hooks", () => ({ performance: { now: () => Date.now() } }));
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

const voiceQuestion = {
  ...started,
  question: { ...started.question, kind: "voice" },
} as StartedInterview;

const offline = () => new AxiosError("offline");

const answeredWith = (status: number) =>
  new AxiosError("refused", undefined, undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: null,
  });

type Options = Partial<Parameters<typeof createInterviewController>[0]>;

const controllerWith = (api: Partial<InterviewApi>, options: Options = {}) =>
  createInterviewController({
    api: api as InterviewApi,
    limits: { strikes: 3 },
    durationMs: 600_000,
    practice: false,
    getRoleChoice: () => null,
    isReachable: async () => true,
    internet: async () => "none",
    heartbeat: async () => ({ remainingMs: null }),
    modeOf: () => undefined,
    needsSignIn: () => false,
    onVisionToken: () => undefined,
    onChange: () => undefined,
    onSent: () => undefined,
    onLiveChange: () => undefined,
    onLateSubmit,
    ...options,
  });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test("only a voice question can be skipped, and the interview moves on", async () => {
  const answer = vi.fn<InterviewApi["answer"]>().mockResolvedValue({
    next: { ...started.question, kind: "typing" } as StartedInterview["question"],
    questionNumber: 2,
    completed: false,
    scorecard: null,
  });
  const controller = controllerWith({ start: async () => voiceQuestion, answer });
  await controller.begin();

  await controller.answer({ kind: "skip" });
  expect(controller.view().questionNumber).toBe(2);
  await expect(controller.answer({ kind: "skip" })).rejects.toMatchObject({ code: "WRONG_STATE" });
  expect(answer).toHaveBeenCalledTimes(1);
  controller.dispose();
});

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
  expect(autoSubmit).toHaveBeenCalledExactlyOnceWith(
    expect.anything(),
    "candidate_exit",
    "",
    null,
    false,
  );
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

  expect(autoSubmit).toHaveBeenCalledWith(
    expect.anything(),
    "candidate_exit",
    "typed",
    null,
    false,
  );
});

const takeOf = (byte: number) => ({ audio: new Uint8Array([byte]), mimeType: "audio/webm" });

test("a take cut off by the ending goes with the submission, not as an answer of its own", async () => {
  const answer = vi.fn();
  const autoSubmit = vi.fn(async () => ({ scorecard: null, terminated: false }));
  const controller = controllerWith({ start: async () => voiceQuestion, answer, autoSubmit });
  await controller.begin();
  controller.saveVoice({ questionNumber: 1, take: takeOf(1) });

  controller.exit();
  await vi.advanceTimersByTimeAsync(1000);
  expect(autoSubmit).not.toHaveBeenCalled();
  controller.finishVoice({ questionNumber: 1, take: takeOf(2) });
  await vi.advanceTimersByTimeAsync(0);

  expect(answer).not.toHaveBeenCalled();
  expect(autoSubmit).toHaveBeenCalledExactlyOnceWith(
    expect.anything(),
    "candidate_exit",
    expect.objectContaining(takeOf(2)),
    null,
    false,
  );
  expect(controller.view().phase).toBe("ended");
});

test("a take the server accepted as the interview ended is not submitted again", async () => {
  const sent = Promise.withResolvers<Awaited<ReturnType<InterviewApi["answer"]>>>();
  const autoSubmit = vi.fn(async () => ({ scorecard: null, terminated: false }));
  const controller = controllerWith({
    start: async () => voiceQuestion,
    answer: () => sent.promise,
    autoSubmit,
  });
  await controller.begin();

  void controller.answer({ kind: "audio", ...takeOf(1) });
  controller.exit();
  sent.resolve({ next: null, questionNumber: 2, completed: false, scorecard: null });
  await vi.advanceTimersByTimeAsync(0);
  controller.finishVoice({ questionNumber: 1, take: takeOf(1) });
  await vi.advanceTimersByTimeAsync(0);

  expect(autoSubmit).toHaveBeenCalledExactlyOnceWith(
    expect.anything(),
    "candidate_exit",
    "",
    null,
    false,
  );
});

test("a second try may leave out a take the server failed on", async () => {
  const autoSubmit = vi.fn<InterviewApi["autoSubmit"]>().mockRejectedValue(answeredWith(500));
  const controller = controllerWith({ start: async () => voiceQuestion, autoSubmit });
  await controller.begin();
  controller.saveVoice({ questionNumber: 1, take: takeOf(1) });

  controller.exit();
  controller.finishVoice({ questionNumber: 1, take: null });
  await vi.advanceTimersByTimeAsync(30_000);

  expect(autoSubmit.mock.calls.map((call) => call[4])).toEqual([false, true, true]);
});

test("a page that never hands over its take does not hold back the submission", async () => {
  const autoSubmit = vi.fn(async () => ({ scorecard: null, terminated: false }));
  const controller = controllerWith({ start: async () => voiceQuestion, autoSubmit });
  await controller.begin();
  controller.saveVoice({ questionNumber: 1, take: takeOf(1) });

  controller.exit();
  await vi.advanceTimersByTimeAsync(3000);

  expect(autoSubmit).toHaveBeenCalledExactlyOnceWith(
    expect.anything(),
    "candidate_exit",
    expect.objectContaining(takeOf(1)),
    null,
    false,
  );
});

test("a sign-in that ended pauses the clock until the candidate signs in, within a limit", async () => {
  const answer = vi.fn().mockRejectedValue(answeredWith(401));
  const controller = controllerWith(
    { start: async () => started, answer },
    { needsSignIn: () => true },
  );
  await controller.begin();
  const send = () => expect(controller.answer({ kind: "text", answer: "typed" })).rejects.toThrow();

  await send();
  expect(controller.view()).toMatchObject({ signInNeeded: true, clockRunning: false });
  controller.signedIn();
  expect(controller.view()).toMatchObject({ signInNeeded: false, clockRunning: true });

  await send();
  const { remainingMs } = controller.view();
  await vi.advanceTimersByTimeAsync(4 * 60_000);
  expect(controller.view().remainingMs).toBe(remainingMs - 60_000);
  controller.dispose();
});

test("sending an answer stops the clock for a normal send only, however often it is tried", async () => {
  const answer = vi.fn(
    () =>
      new Promise<never>((_resolve, reject) => {
        setTimeout(() => reject(offline()), 20_000);
      }),
  );
  const controller = controllerWith({ start: async () => started, answer });
  await controller.begin();

  for (let attempt = 0; attempt < 3; attempt++) {
    const failed = expect(controller.answer({ kind: "text", answer: "a" })).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(20_000);
    await failed;
  }

  expect(controller.view().remainingMs).toBe(600_000 - 30_000);
  controller.dispose();
});

test("a sleep and the lock screen after it are one strike, and the next sleep counts", async () => {
  const controller = controllerWith({ start: async () => started });
  await controller.begin();
  const sleep = (ms: number) => {
    controller.suspend("sleep");
    vi.setSystemTime(Date.now() + ms);
    controller.resume("sleep");
  };
  sleep(120_000);
  controller.report("camera_lost", []);
  vi.setSystemTime(Date.now() + 12_000);
  controller.suspend("lock");
  controller.resume("lock");
  expect(controller.view().strikes).toBe(1);

  vi.setSystemTime(Date.now() + 40_000);
  sleep(1000);
  expect(controller.view().strikes).toBe(2);
});

test("locking again and again is not covered by the first strike", async () => {
  const controller = controllerWith({ start: async () => started });
  await controller.begin();
  for (let i = 0; i < 5; i += 1) {
    controller.suspend("lock");
    vi.setSystemTime(Date.now() + 120_000);
    controller.resume("lock");
    vi.setSystemTime(Date.now() + 10_000);
  }
  expect(controller.view().strikes).toBe(3);
});

test("a camera that stops while the computer is locked is part of that absence", async () => {
  const controller = controllerWith({ start: async () => started });
  await controller.begin();
  controller.suspend("lock");
  controller.suspend("sleep");
  controller.resume("sleep");
  vi.setSystemTime(Date.now() + 60_000);
  controller.report("camera_lost", []);
  expect(controller.view().strikes).toBe(1);
  controller.resume("lock");
  vi.setSystemTime(Date.now() + 31_000);
  controller.report("camera_lost", []);
  expect(controller.view().strikes).toBe(2);
});

test("leaving full screen is free twice, unless it happens again within a minute", async () => {
  const controller = controllerWith({ start: async () => started });
  await controller.begin();
  controller.report("window_minimize", []);
  controller.report("fullscreen_exit", []);
  expect(controller.view().strikes).toBe(0);
  vi.setSystemTime(Date.now() + 20_000);
  controller.report("fullscreen_exit", []);
  expect(controller.view().strikes).toBe(1);

  for (const strikes of [1, 2]) {
    vi.setSystemTime(Date.now() + 61_000);
    controller.report("fullscreen_exit", []);
    expect(controller.view().strikes).toBe(strikes);
  }
});

test("a deadline corrected while an answer is sent does not stop the clock for good", () => {
  const clock = createInterviewClock(600_000, () => undefined);
  clock.run();
  clock.pauseFor(60_000, () => undefined);
  clock.charge(5000);
  vi.advanceTimersByTime(60_000);
  expect(clock.isRunning()).toBe(true);
});

test("a server that answers with errors is not the candidate's lost connection", async () => {
  const heartbeat = vi.fn().mockRejectedValue(answeredWith(503));
  const controller = controllerWith({ start: async () => started }, { heartbeat });
  await controller.begin();

  await vi.advanceTimersByTimeAsync(120_000);

  expect(heartbeat.mock.calls.length).toBeGreaterThan(5);
  expect(controller.view()).toMatchObject({ phase: "active", disconnects: 0 });
  controller.dispose();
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

const outage = async (options: Options = {}, api: Partial<InterviewApi> = {}) => {
  let up = true;
  const controller = controllerWith(
    { start: async () => started, ...api },
    { heartbeat: async () => Promise.reject(offline()), isReachable: async () => up, ...options },
  );
  await controller.begin();
  return { controller, setUp: (next: boolean) => (up = next) };
};

test("losing the internet pauses the clock, never ends the interview, and hands it back", async () => {
  const { controller, setUp } = await outage();

  for (let drop = 0; drop < 4; drop++) {
    setUp(false);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(controller.isOffline()).toBe(true);
    const { remainingMs } = controller.view();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(controller.view()).toMatchObject({
      remainingMs,
      clockRunning: false,
      connection: { state: "offline", cause: "network" },
    });
    setUp(true);
    await vi.advanceTimersByTimeAsync(2000);
    expect(controller.view()).toMatchObject({ connection: { state: "back" }, remainingMs });
    expect(controller.isOffline()).toBe(false);
    await vi.advanceTimersByTimeAsync(3000);
    expect(controller.view()).toMatchObject({
      connection: { state: "online" },
      clockRunning: true,
      phase: "active",
    });
    await vi.advanceTimersByTimeAsync(10_000);
  }
  controller.dispose();
});

test("the pause runs out after five minutes in all, and time then ends the interview", async () => {
  const autoSubmit = vi.fn().mockRejectedValue(offline());
  const { controller, setUp } = await outage({}, { autoSubmit });
  setUp(false);
  await vi.advanceTimersByTimeAsync(15_000);
  const { remainingMs } = controller.view();

  await vi.advanceTimersByTimeAsync(5 * 60_000);
  const after = controller.view();
  expect(after).toMatchObject({ clockRunning: true, connection: { pauseLeftMs: 0 } });
  expect(after.remainingMs).toBeLessThan(remainingMs);

  await vi.advanceTimersByTimeAsync(remainingMs + 60_000);
  expect(controller.view()).toMatchObject({
    phase: "ended",
    reason: "time_expired",
    endReason: "pending",
  });
});

test("an answer that fails as the internet drops is kept and can be sent again", async () => {
  const answer = vi
    .fn()
    .mockImplementationOnce(
      () => new Promise((_resolve, reject) => setTimeout(() => reject(offline()), 40_000)),
    )
    .mockResolvedValueOnce(reply);
  const { controller, setUp } = await outage({}, { answer });
  setUp(false);
  const failed = expect(controller.answer({ kind: "text", answer: "typed" })).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(45_000);
  await failed;
  expect(controller.view()).toMatchObject({ phase: "active", draft: "typed", clockRunning: false });

  setUp(true);
  await vi.advanceTimersByTimeAsync(6000);
  await controller.answer({ kind: "text", answer: "typed" });
  expect(controller.view()).toMatchObject({ questionNumber: 2, clockRunning: true });
  controller.dispose();
});

test("when only our server is out of reach, it says so and leaves the candidate's pause alone", async () => {
  const { controller, setUp } = await outage({ internet: async () => "internet" });
  setUp(false);
  await vi.advanceTimersByTimeAsync(6 * 60_000);
  expect(controller.view()).toMatchObject({
    clockRunning: false,
    connection: { state: "offline", cause: "server" },
  });
  controller.dispose();
});
