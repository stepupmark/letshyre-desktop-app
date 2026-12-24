import { isAxiosError, type AxiosInstance } from "axios";
import { z } from "zod";
import type { LoginInput, LoginResult } from "@shared/auth/auth.schema";
import type { AuthUser } from "@shared/session/session-machine";

export const AUTH_PATHS = {
  login: "/user/v1/login/",
  refresh: "/user/v1/login_refresh/",
  logout: "/user/v1/logout/",
} as const;

// This app is for candidates only; any other account is turned away.
const EXPECTED_ROLE = "Candidate";

export type Tokens = { accessToken: string; refreshToken: string | null };

export type LoginOutcome =
  { ok: true; user: AuthUser; tokens: Tokens } | Extract<LoginResult, { ok: false }>;

const loginBodySchema = z.looseObject({
  success: z.boolean().optional(),
  data: z
    .looseObject({
      access_token: z.string().min(1),
      refresh_token: z.string().nullish(),
      id: z.union([z.string(), z.number()]),
      email: z.string().min(1),
      name: z.string().nullish(),
      username: z.string().nullish(),
      role: z.string().nullish(),
      is_active: z.boolean().nullish(),
    })
    .optional(),
});

export const parseLoginResponse = (body: unknown): LoginOutcome => {
  const parsed = loginBodySchema.safeParse(body);
  if (!parsed.success) return { ok: false, code: "malformedResponse" };

  // Some backends answer bad credentials with 200 and success: false.
  if (parsed.data.success !== true) return { ok: false, code: "invalidCredentials" };

  const data = parsed.data.data;
  if (!data) return { ok: false, code: "malformedResponse" };
  if (data.is_active === false) return { ok: false, code: "accountInactive" };
  if (data.role !== EXPECTED_ROLE) return { ok: false, code: "wrongRole" };

  return {
    ok: true,
    user: {
      id: String(data.id),
      name: data.name || data.username || data.email,
      email: data.email,
      role: data.role,
    },
    tokens: { accessToken: data.access_token, refreshToken: data.refresh_token ?? null },
  };
};

export const classifyLoginError = (error: unknown): Extract<LoginResult, { ok: false }> => {
  if (!isAxiosError(error)) return { ok: false, code: "network" };
  if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
    return { ok: false, code: "timeout" };
  }
  const status = error.response?.status;
  if (!status) return { ok: false, code: "network" };
  if (status === 429) {
    const seconds = Number(error.response?.headers["retry-after"]);
    return Number.isFinite(seconds) && seconds > 0
      ? { ok: false, code: "rateLimited", retryAfterSeconds: seconds }
      : { ok: false, code: "rateLimited" };
  }
  if (status >= 500) return { ok: false, code: "serverError" };
  if (status === 400 || status === 401) return { ok: false, code: "invalidCredentials" };
  if (status === 408) return { ok: false, code: "timeout" };
  return { ok: false, code: "refused" };
};

const refreshBodySchema = z.looseObject({}).transform((body) => {
  const data: Record<string, unknown> =
    typeof body["data"] === "object" && body["data"] !== null ? { ...body["data"] } : body;
  const pick = (...keys: string[]) =>
    keys
      .map((key) => data[key])
      .find((value): value is string => typeof value === "string" && value !== "");
  return {
    accessToken: pick("access_token", "access", "token"),
    refreshToken: pick("refresh_token", "refresh"),
  };
});

export const createAuthApi = (http: AxiosInstance) => ({
  login: async (input: LoginInput): Promise<LoginOutcome> => {
    try {
      const response = await http.post<unknown>(AUTH_PATHS.login, {
        ...input,
        role: EXPECTED_ROLE,
      });
      return parseLoginResponse(response.data);
    } catch (error) {
      return classifyLoginError(error);
    }
  },

  refresh: async (refreshToken: string): Promise<Tokens | null> => {
    const response = await http.post<unknown>(AUTH_PATHS.refresh, { refresh_token: refreshToken });
    const { accessToken, refreshToken: rotated } = refreshBodySchema.parse(response.data);
    return accessToken ? { accessToken, refreshToken: rotated ?? refreshToken } : null;
  },

  logout: async (refreshToken: string): Promise<void> => {
    await http.post(AUTH_PATHS.logout, { refresh_token: refreshToken });
  },
});

export type AuthApi = ReturnType<typeof createAuthApi>;
