// Local stand-in for the LetsHyre API, shaped like the real responses v1 handles.
// Run: pnpm mock:backend. Test accounts below are fake and exist only here.
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

const PORT = Number(process.env["MOCK_BACKEND_PORT"] ?? 4010);
const ACCESS_TTL_MS = 20_000;
// Real answers are graded before the reply; this shows what the candidate sees meanwhile.
const ANSWER_DELAY_MS = Number(process.env["MOCK_ANSWER_DELAY_MS"] ?? 0);

const ACCOUNTS = [
  {
    id: 101,
    email: "candidate@example.test",
    password: "Mock-Pass-101",
    name: "Asha Rao",
    role: "Candidate",
    active: true,
    profileComplete: true,
  },
  {
    id: 102,
    email: "recruiter@example.test",
    password: "Mock-Pass-102",
    name: "Ravi Iyer",
    role: "Recruiter",
    active: true,
    profileComplete: true,
  },
  {
    id: 103,
    email: "inactive@example.test",
    password: "Mock-Pass-103",
    name: "Old Account",
    role: "Candidate",
    active: false,
    profileComplete: true,
  },
  {
    id: 104,
    email: "newcomer@example.test",
    password: "Mock-Pass-104",
    name: "Neha Shah",
    role: "Candidate",
    active: true,
    profileComplete: false,
  },
];

// 1x1 blue PNG for the profile photo.
const PHOTO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

const QUESTIONS = [
  {
    type: "MCQ",
    text: "Which hook runs a side effect after React renders?",
    options: ["A. useMemo", "B. useEffect", "C. useRef", "D. useId"],
    correct: "B. useEffect",
  },
  { type: "TYPING", text: "Explain the difference between `let` and `const` in JavaScript." },
  {
    type: "CODING",
    text: "## Reverse a string\n\nWrite a function `reverse(text)` that returns the text reversed.",
  },
  { type: "AUDIO", text: "Tell us about a project you are proud of." },
];

type Interview = {
  answers: { answer: string; audio: boolean }[];
  roleChoice: { is_custom_role: unknown; selected_role?: unknown; manual_skills?: unknown };
};
const interviews = new Map<string, Interview>();

// The correct answer stays on the server.
const question = (index: number) => {
  const found = QUESTIONS[index];
  if (!found) return null;
  return {
    type: found.type,
    text: found.text,
    ...("options" in found ? { options: found.options } : {}),
  };
};

const scorecard = (interview: Interview) => ({
  overall_score: 62.5,
  comm_metrics: {
    clarity: 70,
    confidence: 55,
    relevance: 80,
    depth_of_thought: 50,
    key_concept_coverage: 60,
  },
  strengths: ["Clear explanations"],
  areas_for_improvement: ["Edge cases in code"],
  recommendations: ["Practise timed coding questions"],
  question_breakdown: QUESTIONS.map((q, index) => {
    const answer = interview.answers[index];
    return {
      question_number: index + 1,
      type: q.type,
      question_text: q.text,
      answer_provided: answer?.audio ? "" : (answer?.answer ?? ""),
      audio_file_provided: answer?.audio ?? false,
      ...(q.correct ? { correct_answer: q.correct } : {}),
      is_correct: q.correct ? answer?.answer === q.correct : Boolean(answer),
    };
  }),
});

// Earlier interviews for the scorecard pages, newest first. The reset code is always this.
const RESET_CODE = "123456";
const resetSessions = new Map<string, string>();

const PAST_SCORECARDS = [
  {
    id: 3,
    created_at: "2026-11-12T10:30:00Z",
    overall_score: 74,
    candidate_role: "Frontend Engineer",
    skills: ["React", "TypeScript", "CSS", "Testing", "Accessibility"],
  },
  {
    id: 2,
    created_at: "2026-10-28T09:00:00Z",
    overall_score: 58,
    candidate_role: "Frontend Engineer",
    skills: ["React", "JavaScript"],
  },
  {
    id: 1,
    created_at: "2026-10-03T15:45:00Z",
    overall_score: 36,
    candidate_role: "Web Developer",
    skills: ["HTML", "JavaScript"],
  },
];

const pastScorecard = (item: (typeof PAST_SCORECARDS)[number]) => ({
  id: item.id,
  created_at: item.created_at,
  overall_score: item.overall_score,
  candidate_skills: item.skills,
  category_scores: {
    candidate_role: item.candidate_role,
    comm_metrics: {
      clarity: 78,
      relevance: 82,
      confidence: 64,
      depth_of_thought: 59,
      key_concept_coverage: 71,
    },
    section_summary: {
      mcq: { count: 2, correct: 1, section_score: 50 },
      coding: { count: 1, correct: 1, section_score: 68 },
      typing: { count: 1, correct: 0, section_score: 80 },
      audio: { count: 1, correct: 0, section_score: 70 },
    },
    strengths: [
      "Explains component state and effects with concrete examples.",
      "Writes readable code with clear names.",
    ],
    areas_for_improvement: [
      "Handle empty and very long inputs in coding answers.",
      "Give more depth on performance trade-offs.",
    ],
    recommendations: ["Practise timed coding questions"],
    question_breakdown: [
      {
        type: "MCQ",
        question_text: "Which hook runs a side effect after React renders?",
        options: ["useMemo", "useEffect", "useRef", "useId"],
        answer_provided: "useEffect",
        correct_answer: "useEffect",
        is_correct: true,
      },
      {
        type: "MCQ",
        question_text: "What does `Array.prototype.flat()` return for `[1, [2, [3]]]`?",
        options: ["[1, 2, 3]", "[1, 2, [3]]", "[[1, 2], 3]", "An error"],
        answer_provided: "[1, 2, 3]",
        correct_answer: "[1, 2, [3]]",
        is_correct: false,
        feedback: "flat() goes one level deep unless you pass a depth.",
      },
      {
        type: "TYPING",
        question_text: "Explain the difference between `let` and `const` in JavaScript.",
        answer_provided:
          "Both are block scoped. A const binding can't be reassigned, but an object it points to can still change.",
        feedback: "Accurate and concise.",
      },
      {
        type: "CODING",
        question_text: "Write a function `reverse(text)` that returns the text reversed.",
        answer_provided: "const reverse = (text) => [...text].reverse().join('');",
        feedback: "Correct, and handles surrogate pairs by spreading the string.",
      },
      {
        type: "AUDIO",
        question_text: "Tell us about a project you are proud of.",
        answer_provided: "",
        is_dummy_audio: false,
        candidate_audio_file_url: `http://127.0.0.1:${PORT}/media/answer.wav`,
        feedback: "Good structure; could say more about your own role.",
      },
    ],
  },
});

// Flipped with GET /mock/face-match/false to test the mismatch limit mid-interview.
let facesMatch = process.env["MOCK_FACE_MATCH"] !== "false";
const registeredFaces = new Set<string>();

// What the detector sees, switched with GET /mock/detect/<scene>.
const SCENES = {
  clean: { face_detected: true, face_count: 1, objects_detected: [] },
  "no-face": { face_detected: false, face_count: 0, objects_detected: [] },
  "two-people": {
    face_detected: true,
    face_count: 2,
    faces: [{ area_ratio: 0.12 }, { area_ratio: 0.08 }],
    objects_detected: [],
  },
  phone: {
    face_detected: true,
    face_count: 1,
    objects_detected: [{ label: "cell phone", class_id: 67, confidence: 0.82, area_ratio: 0.03 }],
  },
  "looking-away": {
    face_detected: true,
    face_count: 1,
    looking_at_camera: false,
    objects_detected: [],
  },
  "eyes-closed": { face_detected: true, face_count: 1, eyes_open: false, objects_detected: [] },
  laptop: {
    face_detected: true,
    face_count: 1,
    objects_detected: [{ label: "laptop", class_id: 63, confidence: 0.5, area_ratio: 0.08 }],
  },
};
let scene: keyof typeof SCENES = "clean";
const isScene = (name: string): name is keyof typeof SCENES => name in SCENES;

// Recording uploads, kept so the chunks can be played back from /mock/recordings.
type Upload = { interviewId: string; chunks: Map<number, Buffer>; completed: boolean };
const uploads = new Map<string, Upload>();
// Fails this many chunk uploads in a row, set with GET /mock/chunk-failures/<n>.
let chunkFailures = 0;

// The named parts of a multipart body; values stay as raw bytes.
const multipart = (request: IncomingMessage, body: Buffer): Map<string, Buffer> => {
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(request.headers["content-type"] ?? "");
  const parts = new Map<string, Buffer>();
  const marker = Buffer.from(`--${boundary?.[1] ?? boundary?.[2] ?? ""}`);
  let at = body.indexOf(marker);
  while (at !== -1) {
    const next = body.indexOf(marker, at + marker.length);
    if (next === -1) break;
    const part = body.subarray(at + marker.length + 2, next - 2);
    const split = part.indexOf("\r\n\r\n");
    const name = /name="([^"]+)"/.exec(part.subarray(0, split).toString("latin1"))?.[1];
    if (name) parts.set(name, part.subarray(split + 4));
    at = next;
  }
  return parts;
};

const sessionIdOf = (body: Buffer): string =>
  /name="session_id"\r\n\r\n([^\r]+)/.exec(body.toString("latin1"))?.[1] ?? "";

const readBody = async (request: IncomingMessage): Promise<Buffer> => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) if (Buffer.isBuffer(chunk)) chunks.push(chunk);
  return Buffer.concat(chunks);
};

const access = new Map<string, { accountId: number; expiresAt: number }>();
const refresh = new Map<string, number>();

const issue = (accountId: number) => {
  const accessToken = randomUUID();
  const refreshToken = randomUUID();
  access.set(accessToken, { accountId, expiresAt: Date.now() + ACCESS_TTL_MS });
  refresh.set(refreshToken, accountId);
  return { access_token: accessToken, refresh_token: refreshToken };
};

const send = (response: ServerResponse, status: number, body: unknown) => {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
};

const readJson = async (request: IncomingMessage): Promise<Record<string, unknown>> => {
  let text = "";
  for await (const chunk of request) text += String(chunk);
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null ? { ...value } : {};
  } catch {
    return {};
  }
};

const bodySize = async (request: IncomingMessage): Promise<number> => {
  let size = 0;
  for await (const chunk of request) {
    if (Buffer.isBuffer(chunk)) size += chunk.length;
  }
  return size;
};

const accountFor = (request: IncomingMessage) => {
  const token = request.headers.authorization?.replace(/^Bearer /, "") ?? "";
  const entry = access.get(token);
  if (!entry || entry.expiresAt < Date.now()) return null;
  return ACCOUNTS.find((account) => account.id === entry.accountId) ?? null;
};

const server = createServer((request, response) => {
  void (async () => {
    const path = request.url ?? "/";
    console.log(`${request.method} ${path}`);

    if (request.method === "POST" && path === "/user/v1/login/") {
      const body = await readJson(request);
      const account = ACCOUNTS.find(
        (a) => a.email === body["email"] && a.password === body["password"],
      );
      if (!account) return send(response, 401, { success: false, message: "Invalid credentials" });
      return send(response, 200, {
        success: true,
        data: {
          ...issue(account.id),
          id: account.id,
          email: account.email,
          name: account.name,
          username: account.email.split("@")[0],
          role: account.role,
          is_active: account.active,
        },
      });
    }

    if (request.method === "POST" && path === "/user/v1/login_refresh/") {
      const token = (await readJson(request))["refresh_token"];
      const accountId = typeof token === "string" ? refresh.get(token) : undefined;
      if (accountId === undefined) return send(response, 401, { success: false });
      refresh.delete(String(token));
      return send(response, 200, { success: true, data: issue(accountId) });
    }

    if (request.method === "POST" && path === "/user/v1/logout/") {
      const token = (await readJson(request))["refresh_token"];
      if (typeof token === "string") refresh.delete(token);
      return send(response, 200, { success: true });
    }

    if (request.method === "POST" && path === "/commonapp/v1/send_otp/") {
      const body = await readJson(request);
      const account = ACCOUNTS.find((a) => a.email === body["email"]);
      if (!account)
        return send(response, 404, {
          success: false,
          message: "No account found with this email address.",
        });
      const key = randomUUID();
      resetSessions.set(key, account.email);
      console.log(`  reset code for ${account.email}: ${RESET_CODE}`);
      return send(response, 200, { success: true, data: { otp_session_key: key } });
    }

    if (request.method === "POST" && path === "/commonapp/v1/verify_otp/") {
      const body = await readJson(request);
      if (resetSessions.get(String(body["otp_session_key"])) !== body["email"])
        return send(response, 400, {
          success: false,
          message: "Invalid or unverified OTP for email.",
        });
      if (body["otp"] !== RESET_CODE)
        return send(response, 400, {
          success: false,
          message: "The entered OTP is incorrect. Please try again.",
        });
      return send(response, 200, { success: true });
    }

    if (request.method === "POST" && path === "/user/v1/forgot_password/") {
      const body = await readJson(request);
      const email = resetSessions.get(String(body["otp_session_key"]));
      const account = ACCOUNTS.find((a) => a.email === email && a.email === body["email"]);
      if (!account || typeof body["new_password"] !== "string")
        return send(response, 400, {
          success: false,
          message: "Invalid or unverified OTP for email.",
        });
      account.password = body["new_password"];
      resetSessions.delete(String(body["otp_session_key"]));
      return send(response, 200, { success: true, message: "Password changed." });
    }

    if (request.method === "GET" && path === "/user/v1/candidate_scorecard/") {
      if (!accountFor(request)) return send(response, 401, { success: false });
      return send(response, 200, { success: true, data: PAST_SCORECARDS.map(pastScorecard) });
    }

    const scorecardId = /^\/user\/v1\/candidate_scorecard\/(\d+)\/$/.exec(path)?.[1];
    if (request.method === "GET" && scorecardId) {
      if (!accountFor(request)) return send(response, 401, { success: false });
      const item = PAST_SCORECARDS.find((each) => String(each.id) === scorecardId);
      if (!item) return send(response, 404, { success: false });
      return send(response, 200, { success: true, data: pastScorecard(item) });
    }

    if (request.method === "GET" && path === "/user/v1/candidate_profile/") {
      const account = accountFor(request);
      if (!account) return send(response, 401, { success: false });
      return send(response, 200, {
        success: true,
        data: {
          name: account.name,
          email: account.email,
          phone_number: "+91 90000 00000",
          role: "Frontend Engineer",
          profile_photo: `http://127.0.0.1:${PORT}/media/photo.png`,
          interview_attempts_used: 1,
          max_interviews_allowed: 3,
          interview_attempts_remaining: 2,
          is_verified: true,
          is_profile: account.profileComplete,
          location: "Bengaluru, Karnataka",
          address: { city: "Bengaluru", state: "Karnataka" },
          total_experience_years: 3.5,
          present_or_last_working_company: "Northwind Labs",
          last_day_of_working: "2026-12-31",
          current_ctc: 12,
          expected_ctc: 18,
          desired_ctc: 20,
          preferred_industry: "Software products",
          preferred_locations: ["Bengaluru", "Hyderabad", "Remote"],
          skills: ["React", "TypeScript", "Node.js", "CSS", "Testing", "Figma"],
          experience: [
            {
              role: "Frontend Engineer",
              company: "Northwind Labs",
              duration: "2.5 years",
              description: "Built the customer dashboard and its design system.",
            },
            {
              role: "Web Developer",
              company: "Brightside Studio",
              duration: "1 year",
              description: "Shipped marketing sites for retail clients.",
            },
          ],
          education: [
            {
              institution: "Visvesvaraya Technological University",
              degree: "B.E. Computer Science",
              duration: "2017 - 2021",
            },
          ],
          projects: [
            {
              title: "Offline-first notes app",
              description: "A PWA that syncs notes once the connection is back.",
            },
          ],
          certifications: [{ name: "AWS Cloud Practitioner", issuer: "Amazon Web Services" }],
          resume: `http://127.0.0.1:${PORT}/media/resume.pdf`,
          experience_letter: `http://127.0.0.1:${PORT}/media/experience.pdf`,
        },
      });
    }

    if (request.method === "POST" && path === "/user/v1/candidate/interview/voice_sample/") {
      if (!accountFor(request)) return send(response, 401, { success: false });
      const size = await bodySize(request);
      const isMultipart = request.headers["content-type"]?.startsWith("multipart/form-data");
      console.log(`  voice sample: ${size} bytes, multipart=${String(isMultipart)}`);
      return send(response, isMultipart && size > 0 ? 200 : 400, { success: isMultipart });
    }

    if (request.method === "POST" && path === "/user/v1/candidate/interview/face_verification/") {
      if (!accountFor(request)) return send(response, 401, { success: false });
      const size = await bodySize(request);
      console.log(`  live photo: ${size} bytes`);
      return send(response, 200, {
        success: true,
        data: { match: facesMatch },
      });
    }

    if (request.method === "POST" && path === "/user/v1/candidate_resume_ai/skills_for_role/") {
      if (!accountFor(request)) return send(response, 401, { success: false });
      const raw = (await readJson(request))["role"];
      const role = typeof raw === "string" ? raw : "";
      // A broad title asks the candidate to narrow it down, as the real service does.
      if (/^(engineer|developer)$/i.test(role.trim())) {
        return send(response, 200, {
          success: true,
          data: {
            needs_clarification: true,
            suggestions: ["Frontend Developer", "Backend Developer"],
          },
        });
      }
      return send(response, 200, {
        success: true,
        data: { needs_clarification: false, skills: ["React", "TypeScript", "Accessibility"] },
      });
    }

    if (request.method === "POST" && path === "/user/v1/candidate/interview/ai/start/") {
      if (!accountFor(request)) return send(response, 401, { success: false });
      const body = await readJson(request);
      console.log(`  start: ${JSON.stringify(body)}`);
      const sessionId = randomUUID();
      interviews.set(sessionId, {
        answers: [],
        roleChoice: {
          is_custom_role: body["is_custom_role"],
          selected_role: body["selected_role"],
          manual_skills: body["manual_skills"],
        },
      });
      return send(response, 200, {
        success: true,
        data: {
          interview_id: 501,
          session_id: sessionId,
          proctoring_token: randomUUID(),
          ai: { question: question(0), current_index: 1, total_questions: QUESTIONS.length },
        },
      });
    }

    if (request.method === "POST" && path === "/user/v1/candidate/interview/ai/answer/") {
      if (!accountFor(request)) return send(response, 401, { success: false });
      const body = await readJson(request);
      const interview = interviews.get(String(body["session_id"]));
      if (!interview) return send(response, 404, { success: false, message: "Unknown session" });
      const audio = typeof body["audio_file"] === "string";
      console.log(
        `  answer ${interview.answers.length + 1}: ${audio ? `audio ${String(body["audio_file"]).length} chars` : JSON.stringify(body["answer"])}`,
      );
      await new Promise((resolve) => setTimeout(resolve, ANSWER_DELAY_MS));
      const answer = body["answer"];
      interview.answers.push({ answer: typeof answer === "string" ? answer : "", audio });
      const next = interview.answers.length;
      if (next >= QUESTIONS.length) {
        return send(response, 200, {
          success: true,
          data: { ai: { completed: true, scorecard: scorecard(interview) } },
        });
      }
      return send(response, 200, {
        success: true,
        data: {
          ai: {
            next_question: question(next),
            current_index: next + 1,
            total_questions: QUESTIONS.length,
          },
        },
      });
    }

    if (
      request.method === "POST" &&
      path === "/user/v1/candidate/interview/ai/auto_submit/force/"
    ) {
      if (!accountFor(request)) return send(response, 401, { success: false });
      const body = await readJson(request);
      const interview = interviews.get(String(body["session_id"]));
      const audio = typeof body["audio_file"] === "string";
      const answer = body["answer"];
      console.log(
        `  auto-submit: reason=${String(body["reason"])} ${audio ? `audio ${String(body["audio_file"]).length} chars` : `draft=${JSON.stringify(answer ?? null)}`}`,
      );
      if (!interview) return send(response, 404, { success: false });
      if (audio || typeof answer === "string")
        interview.answers.push({ answer: typeof answer === "string" ? answer : "", audio });
      return send(response, 200, {
        success: true,
        data: { ai: { terminated: false, scorecard: scorecard(interview) } },
      });
    }

    if (request.method === "GET" && path.startsWith("/mock/face-match/")) {
      facesMatch = path.endsWith("/true");
      return send(response, 200, { facesMatch });
    }

    if (request.method === "POST" && path === "/user/v1/candidate_interview/video_upload/start/") {
      if (!accountFor(request)) return send(response, 401, { success: false });
      const interviewId = String((await readJson(request))["interview_id"]);
      const uploadId = randomUUID();
      uploads.set(uploadId, { interviewId, chunks: new Map(), completed: false });
      console.log(`  recording started for interview ${interviewId}`);
      return send(response, 200, { success: true, data: { upload_id: uploadId } });
    }

    if (request.method === "POST" && path === "/user/v1/candidate_interview/video_upload/chunk/") {
      if (!accountFor(request)) return send(response, 401, { success: false });
      const parts = multipart(request, await readBody(request));
      const upload = uploads.get(parts.get("upload_id")?.toString() ?? "");
      const index = Number(parts.get("chunk_index")?.toString());
      const chunk = parts.get("chunk");
      if (!upload || !chunk || !Number.isInteger(index))
        return send(response, 400, { success: false });
      if (chunkFailures > 0) {
        chunkFailures -= 1;
        console.log(`  chunk ${index} refused (${chunkFailures} more to fail)`);
        return send(response, 503, { success: false });
      }
      upload.chunks.set(index, chunk);
      console.log(`  chunk ${index}: ${chunk.length} bytes`);
      return send(response, 200, { success: true });
    }

    if (
      request.method === "POST" &&
      path === "/user/v1/candidate_interview/video_upload/complete/"
    ) {
      if (!accountFor(request)) return send(response, 401, { success: false });
      const upload = uploads.get(String((await readJson(request))["upload_id"]));
      if (!upload) return send(response, 404, { success: false });
      upload.completed = true;
      console.log(`  recording complete: ${upload.chunks.size} chunks`);
      return send(response, 202, { success: true });
    }

    if (
      request.method === "GET" &&
      path.startsWith("/user/v1/candidate_interview/video_upload/status/")
    ) {
      if (!accountFor(request)) return send(response, 401, { success: false });
      const upload = uploads.get(path.split("/").at(-2) ?? "");
      if (!upload) return send(response, 404, { success: false });
      return send(response, 200, {
        success: true,
        data: { status: upload.completed ? "completed" : "uploading" },
      });
    }

    if (request.method === "GET" && path.startsWith("/mock/chunk-failures/")) {
      chunkFailures = Number(path.split("/").at(-1)) || 0;
      return send(response, 200, { chunkFailures });
    }

    if (request.method === "GET" && path === "/mock/recordings") {
      return send(
        response,
        200,
        [...uploads].map(([id, upload]) => ({
          id,
          interviewId: upload.interviewId,
          completed: upload.completed,
          chunks: [...upload.chunks.keys()].toSorted((a, b) => a - b),
        })),
      );
    }

    if (request.method === "GET" && path === "/mock/interviews") {
      return send(
        response,
        200,
        [...interviews].map(([sessionId, interview]) => ({ sessionId, ...interview })),
      );
    }

    if (request.method === "GET" && path.startsWith("/mock/recordings/")) {
      const [, , , id, index] = path.split("/");
      const chunk = uploads.get(id ?? "")?.chunks.get(Number(index));
      if (!chunk) return send(response, 404, { success: false });
      response.writeHead(200, { "content-type": "video/webm", "access-control-allow-origin": "*" });
      return response.end(chunk);
    }

    if (request.method === "GET" && path.startsWith("/mock/detect/")) {
      const name = path.slice("/mock/detect/".length);
      if (isScene(name)) scene = name;
      return send(response, isScene(name) ? 200 : 404, { scene });
    }

    if (request.method === "POST" && path === "/ai/api/v1/detect") {
      const frame = (await readJson(request))["frame"];
      console.log(`  detect: ${typeof frame === "string" ? frame.length : 0} chars, ${scene}`);
      return send(response, 200, { success: true, frame_quality: "good", ...SCENES[scene] });
    }

    if (request.method === "POST" && path === "/ai/continuous-verify/verification/register-face") {
      const sessionId = sessionIdOf(await readBody(request));
      registeredFaces.add(sessionId);
      console.log(`  face registered for ${sessionId}`);
      return send(response, 200, { success: true });
    }

    if (
      request.method === "POST" &&
      path === "/ai/continuous-verify/verification/continuous-verify"
    ) {
      const sessionId = sessionIdOf(await readBody(request));
      if (!registeredFaces.has(sessionId))
        return send(response, 200, { error: "SESSION_NOT_FOUND" });
      console.log(`  face check: ${facesMatch ? "match" : "mismatch"}`);
      return send(
        response,
        200,
        facesMatch
          ? { success: true, same_person: true, confidence: 0.92 }
          : { success: false, violation: "FACE_MISMATCH", confidence: 0.08 },
      );
    }

    // The same recorded voice the e2e tests speak with.
    if (request.method === "GET" && path === "/media/answer.wav") {
      const wav = await readFile(new URL("../tests/fixtures/speech.wav", import.meta.url));
      response.writeHead(200, { "content-type": "audio/wav", "content-length": wav.byteLength });
      return response.end(wav);
    }

    if (request.method === "GET" && path === "/media/photo.png") {
      response.writeHead(200, { "content-type": "image/png" });
      return response.end(PHOTO);
    }

    return send(response, 404, { success: false });
  })();
});

server.listen(PORT, "127.0.0.1", () => console.log(`mock backend on http://127.0.0.1:${PORT}`));
