import type { AxiosInstance } from "axios";
import { expect, test } from "vitest";
import { createRoleApi } from "./role.api";

const answering = (data: unknown) =>
  createRoleApi({ post: async () => ({ data }) } as unknown as AxiosInstance);

test("a role the server marks invalid, or knows no skills for, is refused", async () => {
  expect(await answering({ skills: [] }).lookup("asdfgh")).toEqual({ kind: "invalid" });
  expect(await answering({ skills: ["SQL"], is_valid_role: false }).lookup("x")).toEqual({
    kind: "invalid",
  });
});
