// Local stand-in for the LetsHyre API, shaped like the real responses v1 handles.
// Run: pnpm mock:backend. Test accounts below are fake and exist only here.
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

const PORT = Number(process.env["MOCK_BACKEND_PORT"] ?? 4010);
const ACCESS_TTL_MS = 20_000;

const ACCOUNTS = [
  {
    id: 101,
    email: "candidate@example.test",
    password: "Mock-Pass-101",
    name: "Asha Rao",
    role: "Candidate",
    active: true,
  },
  {
    id: 102,
    email: "recruiter@example.test",
    password: "Mock-Pass-102",
    name: "Ravi Iyer",
    role: "Recruiter",
    active: true,
  },
  {
    id: 103,
    email: "inactive@example.test",
    password: "Mock-Pass-103",
    name: "Old Account",
    role: "Candidate",
    active: false,
  },
];

// 1x1 blue PNG for the profile photo.
const PHOTO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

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
        data: { match: process.env["MOCK_FACE_MATCH"] !== "false" },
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

    if (request.method === "GET" && path === "/media/photo.png") {
      response.writeHead(200, { "content-type": "image/png" });
      return response.end(PHOTO);
    }

    return send(response, 404, { success: false });
  })();
});

server.listen(PORT, "127.0.0.1", () => console.log(`mock backend on http://127.0.0.1:${PORT}`));
