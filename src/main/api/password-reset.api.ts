import { isAxiosError, type AxiosInstance } from "axios";
import { z } from "zod";
import type { ResetError } from "@shared/auth/password-reset.schema";
import { payload, record, str } from "./loose";

// The same endpoints the website's reset flow uses.
const PATHS = {
  sendCode: "/commonapp/v1/send_otp/",
  verifyCode: "/commonapp/v1/verify_otp/",
  reset: "/user/v1/forgot_password/",
};
const RESET_PURPOSE = "Forgot Password";
const TIMEOUT_MS = 15_000;

// Exact backend messages, lower-cased without punctuation, then keyword fallbacks.
const MESSAGES: Record<string, ResetError | "noAccount"> = {
  "the entered otp is incorrect please try again": "incorrect",
  "incorrect otp please try again": "incorrect",
  "the otp has expired please request a new one": "expired",
  "invalid or unverified otp for email": "sessionLost",
  "no account found with this email address": "noAccount",
};

const messageOf = (body: unknown): string => {
  const data = record(body);
  const raw = str(data["message"]) ?? str(data["detail"]) ?? str(data["error"]) ?? "";
  return raw
    .toLowerCase()
    .replaceAll(/[^\w\s]/g, "")
    .replaceAll(/\s+/g, " ")
    .trim();
};

// A few endpoints answer 200 with { success: false, message }.
class Refused extends Error {
  constructor(readonly body: unknown) {
    super("refused");
  }
}

const fromMessage = (
  body: unknown,
  status: number,
  fallback: ResetError,
): ResetError | "noAccount" => {
  const message = messageOf(body);
  const known = MESSAGES[message];
  if (known) return known;
  if (message.includes("otp") && message.includes("expired")) return "expired";
  if (message.includes("otp") && (message.includes("incorrect") || message.includes("invalid")))
    return "incorrect";
  if (message.includes("no account") && message.includes("email")) return "noAccount";
  return status >= 500 ? "server" : fallback;
};

// The fallback belongs to the step: a refusal we can't read is not a wrong code.
export const resetErrorOf = (error: unknown, fallback: ResetError): ResetError | "noAccount" => {
  if (error instanceof Refused) return fromMessage(error.body, 400, fallback);
  if (!isAxiosError(error)) return "server";
  if (!error.response) return "network";
  if (error.response.status === 429) return "rateLimited";
  return fromMessage(error.response.data, error.response.status, fallback);
};

const sessionKeySchema = z.union([
  z.looseObject({ otp_session_key: z.string().min(1) }).transform((d) => d.otp_session_key),
  z.looseObject({ session_key: z.string().min(1) }).transform((d) => d.session_key),
]);

export const createPasswordResetApi = (http: AxiosInstance) => {
  const post = async (path: string, body: Record<string, unknown>): Promise<unknown> => {
    const response = await http.post<unknown>(path, body, { timeout: TIMEOUT_MS });
    if (record(response.data)["success"] === false) throw new Refused(response.data);
    return response.data;
  };

  return {
    sendCode: async (email: string): Promise<string> => {
      const body = await post(PATHS.sendCode, { email, otp_type: RESET_PURPOSE });
      return sessionKeySchema.parse(payload(body) ?? body);
    },

    verifyCode: async (email: string, key: string, code: string): Promise<void> => {
      await post(PATHS.verifyCode, {
        email,
        otp_session_key: key,
        otp: code,
        otp_type: RESET_PURPOSE,
      });
    },

    reset: async (email: string, key: string, password: string): Promise<void> => {
      await post(PATHS.reset, {
        email,
        otp_session_key: key,
        new_password: password,
        confirm_password: password,
      });
    },
  };
};

export type PasswordResetApi = ReturnType<typeof createPasswordResetApi>;
