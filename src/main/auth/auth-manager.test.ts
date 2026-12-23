import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AxiosError, AxiosHeaders } from "axios";
import { expect, test, vi } from "vitest";
import type { AuthApi } from "@main/api/auth.api";
import { createAuthManager, refreshFailureAction } from "./auth-manager";

const profile = vi.hoisted(() => ({ dir: "" }));
vi.mock("electron", () => ({ app: { getPath: () => profile.dir }, safeStorage: {} }));
vi.mock("@main/journal/event-journal", () => ({ record: () => undefined }));
vi.mock("@main/platform/logger", () => ({ logger: { warn: () => undefined } }));
vi.mock("@main/session/session-store", () => ({
  dispatchSession: () => true,
  getSession: () => ({ step: "authenticated" }),
  onSessionChange: () => () => undefined,
}));

const answered = (status: number) =>
  new AxiosError("refused", "ERR_BAD_REQUEST", undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: null,
  });

test("a refresh that never reached the server keeps the session", () => {
  expect(refreshFailureAction(new AxiosError("down", "ERR_NETWORK"), "authenticated")).toBe(
    "retry",
  );
  expect(refreshFailureAction(answered(503), "interviewing")).toBe("retry");
});

test("a rejected refresh signs out, but only after the interview", () => {
  expect(refreshFailureAction(answered(401), "role")).toBe("signOut");
  expect(refreshFailureAction(null, "authenticated")).toBe("signOut");
  expect(refreshFailureAction(answered(401), "interviewing")).toBe("signOutAfterInterview");
  expect(refreshFailureAction(answered(400), "submitting")).toBe("signOutAfterInterview");
});

test("signing out leaves no copy of the tokens, not even one set aside", async () => {
  profile.dir = await mkdtemp(join(tmpdir(), "auth-"));
  try {
    await writeFile(join(profile.dir, "session.enc"), "sealed");
    await writeFile(join(profile.dir, "session.enc.corrupt"), "sealed");
    await createAuthManager({} as AuthApi).logout();
    expect(await readdir(profile.dir)).toEqual([]);
  } finally {
    await rm(profile.dir, { recursive: true, force: true });
  }
});
