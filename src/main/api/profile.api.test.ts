import { expect, test } from "vitest";
import { toProfile } from "./profile.api";

const attempts = (data: Record<string, unknown>) => toProfile({ data }, "A").attempts;

test("missing fields fall back instead of failing the dashboard", () => {
  expect(toProfile({}, "Asha")).toMatchObject({
    name: "Asha",
    email: null,
    phone: null,
    role: null,
    photoUrl: null,
    skills: [],
    attempts: null,
  });
  expect(toProfile({ data: { name: "  ", max_interviews_allowed: "" } }, "Asha").name).toBe("Asha");
});

test("remaining attempts come from the API, or from max minus used", () => {
  expect(attempts({ max_interviews_allowed: 3, interview_attempts_used: 1 })).toEqual({
    used: 1,
    max: 3,
    remaining: 2,
  });
  expect(
    attempts({
      max_interviews_allowed: 3,
      interview_attempts_used: 3,
      interview_attempts_remaining: 0,
    }),
  ).toMatchObject({ remaining: 0 });
  expect(attempts({ max_interviews_allowed: "3", interview_attempts_used: "5" })).toMatchObject({
    remaining: 0,
  });
});
