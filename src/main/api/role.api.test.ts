import type { AxiosInstance } from "axios";
import { expect, test } from "vitest";
import { createRoleApi } from "./role.api";

const answering = (data: unknown) =>
  createRoleApi({ post: async () => ({ data }) } as unknown as AxiosInstance);

test("a role with no skills is refused", async () => {
  expect(await answering({ skills: [] }).lookup("asdfgh")).toEqual({ kind: "invalid" });
});

test("a role the server marks invalid is refused even with skills", async () => {
  expect(await answering({ skills: ["SQL"], is_valid_role: false }).lookup("x")).toEqual({
    kind: "invalid",
  });
});

test("a valid role keeps each skill once", async () => {
  expect(await answering({ skills: ["SQL", "SQL"] }).lookup("Analyst")).toEqual({
    kind: "skills",
    role: "Analyst",
    skills: ["SQL"],
  });
});
