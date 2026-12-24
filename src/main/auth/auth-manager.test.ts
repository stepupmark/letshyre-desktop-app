import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AxiosError, AxiosHeaders } from "axios";
import { expect, test, vi } from "vitest";
import type { AuthApi } from "@main/api/auth.api";
import { createAuthManager, refreshFailureAction } from "./auth-manager";

const profile = vi.hoisted(() => ({ dir: "" }));
const session = vi.hoisted(() => ({ step: "authenticated" }));
vi.mock("electron", () => ({
  app: { getPath: () => profile.dir },
  safeStorage: { isAsyncEncryptionAvailable: async () => false },
}));
vi.mock("@main/journal/event-journal", () => ({ record: () => undefined }));
vi.mock("@main/platform/logger", () => ({ logger: { warn: () => undefined } }));
vi.mock("@main/session/session-store", () => ({
  dispatchSession: () => true,
  getSession: () => session,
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

test("a sign-in that ends mid-interview is taken up again by the same candidate only", async () => {
  const user = { id: "7", name: "C", email: "c@example.test", role: "Candidate" };
  const outcome = (id: string, token: string) => ({
    ok: true as const,
    user: { ...user, id },
    tokens: { accessToken: token, refreshToken: `${token}-refresh` },
  });
  const login = vi.fn().mockResolvedValueOnce(outcome("7", "old"));
  const late = Promise.withResolvers<null>();
  const refresh = vi.fn().mockResolvedValueOnce(null).mockReturnValueOnce(late.promise);
  const auth = createAuthManager({ login, refresh } as unknown as AuthApi);
  await auth.login({ email: user.email, password: "p" });
  await expect(auth.signInAgain("p")).rejects.toMatchObject({ code: "WRONG_STATE" });

  session.step = "interviewing";
  const before = auth.getSessionId();
  expect(await auth.refresh()).toBeNull();
  expect(auth.needsSignIn()).toBe(true);
  const stale = auth.refresh();

  login.mockResolvedValueOnce(outcome("8", "other"));
  expect(await auth.signInAgain("p")).toEqual({ ok: false, code: "invalidCredentials" });
  login.mockResolvedValueOnce(outcome("7", "new"));
  expect(await auth.signInAgain("p")).toEqual({ ok: true });
  late.resolve(null);

  expect(await stale).toBe("new");
  expect(auth.needsSignIn()).toBe(false);
  expect(auth.getAccessToken()).toBe("new");
  expect(auth.getSessionId()).toBe(before);
  session.step = "authenticated";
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
