import type { AxiosInstance } from "axios";
import { z } from "zod";
import type { RoleLookupResult } from "@shared/setup/setup.schema";

const ROLE_PATH = "/user/v1/candidate_resume_ai/skills_for_role/";
const ROLE_TIMEOUT_MS = 20_000;
const MAX_ITEMS = 50;

const names = z
  .unknown()
  .optional()
  .transform((value) =>
    (Array.isArray(value) ? value : [])
      .filter((item): item is string => typeof item === "string" && item.trim() !== "")
      .map((item) => item.trim())
      .filter((item, index, all) => all.indexOf(item) === index)
      .slice(0, MAX_ITEMS),
  );

const unwrapData = (body: unknown): unknown =>
  typeof body === "object" && body !== null && "data" in body && typeof body.data === "object"
    ? body.data
    : body;

const roleBodySchema = z
  .unknown()
  .transform(unwrapData)
  .pipe(
    z.looseObject({
      needs_clarification: z.unknown().optional(),
      is_valid_role: z.unknown().optional(),
      valid: z.unknown().optional(),
      suggestions: names,
      skills: names,
    }),
  );

export const createRoleApi = (backend: AxiosInstance) => ({
  lookup: async (role: string): Promise<RoleLookupResult> => {
    const response = await backend.post<unknown>(ROLE_PATH, { role }, { timeout: ROLE_TIMEOUT_MS });
    const data = roleBodySchema.parse(response.data);
    if (data.needs_clarification === true && data.suggestions.length > 0) {
      return { kind: "clarify", suggestions: data.suggestions };
    }
    // A role the server says is not one, or one it found no skills for, cannot start an
    // interview.
    const flag = data.is_valid_role ?? data.valid;
    if (flag === false || (flag !== true && data.skills.length === 0)) return { kind: "invalid" };
    return { kind: "skills", role, skills: data.skills };
  },
});

export type RoleApi = ReturnType<typeof createRoleApi>;
