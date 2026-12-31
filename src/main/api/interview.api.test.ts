import { expect, test } from "vitest";
import { apiQuestionSchema } from "@shared/interview/interview.schema";
import { createHttp } from "./backend-client";
import { createInterviewApi } from "./interview.api";

test("the immediate scorecard sends correct answers to the renderer only when authorized", async () => {
  let showAnswers: boolean | undefined;
  const backend = createHttp("https://interviews.example.test", async () =>
    Response.json({
      success: true,
      data: {
        ai: {
          completed: true,
          scorecard: {
            show_correct_answers: showAnswers,
            question_breakdown: [{ correct_answer: "Correct option" }],
          },
        },
      },
    }),
  );
  const api = createInterviewApi(backend);
  const result = () =>
    api.answer(
      { interviewId: "interview", sessionId: "session" },
      { kind: "text", answer: "Candidate option" },
      1,
    );

  await expect(result()).resolves.toMatchObject({
    scorecard: { question_breakdown: [{ correct_answer: "", is_correct: null }] },
  });
  showAnswers = true;
  await expect(result()).resolves.toMatchObject({
    scorecard: { question_breakdown: [{ correct_answer: "Correct option" }] },
  });
});

test("options that are not text keep their place", () => {
  const { options } = apiQuestionSchema.parse({ options: ["None", 0, { label: "Error" }, true] });
  expect(options).toEqual(["None", "0", "Error", "true"]);
});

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

test.each([
  [413, false],
  [500, true],
])(
  "an unsent take the server fails on with %i is submitted without it",
  async (status, doubted) => {
    const sent: { key: string | null; body: unknown }[] = [];
    const backend = createHttp("https://interviews.example.test", async (input, init) => {
      const request = new Request(input, init);
      const body: unknown = await request.json();
      sent.push({ key: request.headers.get("Idempotency-Key"), body });
      return sent.length === 1
        ? Response.json({ success: false }, { status })
        : Response.json({ success: true, data: { ai: { terminated: true } } });
    });
    const ids = { interviewId: "i1", sessionId: "s1" };
    const take = { audio: new Uint8Array([1]), mimeType: "audio/webm" };

    await expect(
      createInterviewApi(backend).autoSubmit(ids, "time_expired", take, null, doubted),
    ).resolves.toMatchObject({ terminated: true, audioRefused: status });

    const body = { interview_id: "i1", session_id: "s1", reason: "time_expired" };
    expect(sent).toEqual([
      { key: "i1:submit", body: { ...body, audio_file: "data:audio/webm;base64,AQ==" } },
      { key: "i1:submit:no-audio", body },
    ]);
  },
);
