import type { IpcMainInvokeEvent } from "electron";
import { AxiosError } from "axios";
import { expect, test, vi } from "vitest";
import type { IdentityApi } from "@main/api/identity.api";
import type { RoleApi } from "@main/api/role.api";
import type { RulesSource } from "@main/config/rules-source";
import { initialSession } from "@shared/session/session-machine";
import { getEvidence, resetEvidence } from "@main/setup/setup-evidence";
import { photoTries } from "@main/setup/photo-tries";
import { createSetupHandlers } from "./setup.handlers";

const session = vi.hoisted(() => ({ current: {} }));
vi.mock("@main/session/session-store", () => ({
  getSession: () => session.current,
  onSessionChange: () => undefined,
  dispatchSession: () => true,
}));
const disk = vi.hoisted(() => ({ text: null as string | null }));
vi.mock("electron", () => ({ app: { getPath: () => "" } }));
vi.mock("@main/platform/protected-file", () => ({
  protectedFile: () => ({
    read: async () => disk.text,
    write: async (text: string) => {
      disk.text = text;
      return true;
    },
  }),
}));
vi.mock("@main/update/version-gate", () => ({}));
vi.mock("@main/guard/flow-guard", () => ({}));
vi.mock("@main/journal/event-journal", () => ({ record: () => undefined }));
vi.mock("@main/platform/locale", () => ({ getLanguage: () => "en" }));
vi.mock("@main/scanners/scanners", () => ({}));
vi.mock("@main/sentinel/sentinel-client", () => ({}));
vi.mock("@main/setup/media-access", () => ({ openScreenSettings: vi.fn() }));
vi.mock("@main/setup/preflight", () => ({}));
vi.mock("@main/setup/reference-photo", () => ({ setReferencePhoto: () => undefined }));

test("a voice verification from the previous setup cannot authorize a new setup", async () => {
  session.current = { ...initialSession, step: "identity" };
  const request = Promise.withResolvers<void>();
  const identity: IdentityApi = { submitVoice: () => request.promise, submitPhoto: vi.fn() };
  const handlers = createSetupHandlers(
    identity,
    {} as RoleApi,
    async () => null,
    {} as RulesSource,
  );
  const verifying = handlers["identity.submitVoice"](
    {
      audio: new Uint8Array([1]),
      mimeType: "audio/webm",
      statement: "Test statement",
      deviceId: "microphone",
    },
    {} as IpcMainInvokeEvent,
  );

  resetEvidence(false);
  session.current = { ...initialSession, step: "identity" };
  request.resolve();
  await expect(verifying).rejects.toMatchObject({ code: "WRONG_STATE" });
  expect(getEvidence().voiceSubmitted).toBe(false);
});

test.each(["Frontend Engineer", null])(
  "accepts a verified custom role with profile role %s",
  async (assigned) => {
    session.current = { ...initialSession, step: "role" };
    resetEvidence(false);
    const event = {} as IpcMainInvokeEvent;
    const handlers = createSetupHandlers(
      {} as IdentityApi,
      { lookup: async (role) => ({ kind: "skills", role, skills: ["SQL"] }) },
      async () => assigned,
      {} as RulesSource,
    );

    await handlers["role.lookup"]("Data Analyst", event);
    const choice = { custom: true as const, role: "Data Analyst", skills: ["SQL"] };
    await expect(
      handlers["role.choose"]({ ...choice, skills: ["Unknown"] }, event),
    ).rejects.toMatchObject({ code: "BAD_INPUT" });
    await handlers["role.choose"](choice, event);
    expect(getEvidence().roleChoice).toEqual(choice);
  },
);

const signedInAs = (id: string) => ({
  ...initialSession,
  step: "identity",
  user: { id, name: "", email: "", role: "Candidate" },
});

test("only answered photos use up tries, and the pause outlives a sign-out and a restart", async () => {
  session.current = signedInAs("u1");
  const event = {} as IpcMainInvokeEvent;
  const submitPhoto = vi
    .fn<IdentityApi["submitPhoto"]>()
    .mockRejectedValueOnce(new AxiosError("offline"))
    .mockResolvedValue({ match: false, reason: null });
  const identity: IdentityApi = { submitVoice: vi.fn(), submitPhoto };
  const handlers = createSetupHandlers(
    identity,
    {} as RoleApi,
    async () => null,
    {} as RulesSource,
  );
  const photo = { jpeg: new Uint8Array([1]), deviceId: "camera", headTurn: "done" as const };
  await expect(handlers["identity.submitPhoto"](photo, event)).rejects.toMatchObject({
    code: "NETWORK",
  });
  expect(await handlers["identity.progress"](undefined, event)).toMatchObject({ attemptsLeft: 5 });
  for (let i = 0; i < 5; i += 1) await handlers["identity.submitPhoto"](photo, event);

  await expect(handlers["identity.submitPhoto"](photo, event)).rejects.toMatchObject({
    code: "RATE_LIMITED",
  });
  expect(await handlers["identity.progress"](undefined, event)).toMatchObject({
    attemptsLeft: 0,
    retryInSeconds: 600,
  });

  session.current = signedInAs("u2");
  expect(await handlers["identity.progress"](undefined, event)).toMatchObject({ attemptsLeft: 5 });

  vi.resetModules();
  const restarted = await import("@main/setup/photo-tries");
  expect(restarted.photoTries).not.toBe(photoTries);
  expect(await restarted.photoTries("u1")).toMatchObject({ attemptsLeft: 0 });
});

test("a skipped head turn still needs a matching face, and is kept for the reviewer", async () => {
  session.current = signedInAs("u3");
  resetEvidence(false);
  const event = {} as IpcMainInvokeEvent;
  const submitPhoto = vi
    .fn<IdentityApi["submitPhoto"]>()
    .mockResolvedValueOnce({ match: false, reason: null })
    .mockResolvedValue({ match: true, reason: null });
  const handlers = createSetupHandlers(
    { submitVoice: vi.fn(), submitPhoto },
    {} as RoleApi,
    async () => null,
    {} as RulesSource,
  );
  const photo = { jpeg: new Uint8Array([1]), deviceId: null, headTurn: "declined" as const };

  await handlers["identity.submitPhoto"](photo, event);
  expect(getEvidence()).toMatchObject({ faceMatched: false, headTurn: null });
  await handlers["identity.submitPhoto"](photo, event);
  expect(getEvidence()).toMatchObject({ faceMatched: true, headTurn: "declined" });
});

test("a back from a step the candidate already left changes nothing", async () => {
  session.current = { ...initialSession, step: "role" };
  const handlers = createSetupHandlers(
    {} as IdentityApi,
    {} as RoleApi,
    async () => null,
    {} as RulesSource,
  );
  const event = {} as IpcMainInvokeEvent;
  expect(await handlers["session.back"]({ from: "identity" }, event)).toEqual({ ok: false });
  expect(await handlers["session.leave"]({ from: "identity" }, event)).toEqual({ ok: false });
  expect(await handlers["session.back"]({ from: "role" }, event)).toEqual({ ok: true });
});

test("showing the assigned role's skills keeps a custom role choosable", async () => {
  session.current = { ...initialSession, step: "role" };
  resetEvidence(false);
  const event = {} as IpcMainInvokeEvent;
  const handlers = createSetupHandlers(
    {} as IdentityApi,
    { lookup: async (role) => ({ kind: "skills", role, skills: [`${role} skill`] }) },
    async () => "Frontend Engineer",
    {} as RulesSource,
  );

  await handlers["role.lookup"]("Data Analyst", event);
  await handlers["role.assignedSkills"](undefined, event);
  const choice = { custom: true as const, role: "Data Analyst", skills: ["Data Analyst skill"] };
  await handlers["role.choose"](choice, event);
  expect(getEvidence().roleChoice).toEqual(choice);
});
