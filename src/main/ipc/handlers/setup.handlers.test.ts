import type { IpcMainInvokeEvent } from "electron";
import { expect, test, vi } from "vitest";
import type { IdentityApi } from "@main/api/identity.api";
import type { RoleApi } from "@main/api/role.api";
import type { RulesSource } from "@main/config/rules-source";
import { initialSession } from "@shared/session/session-machine";
import { getEvidence, resetEvidence } from "@main/setup/setup-evidence";
import { createSetupHandlers } from "./setup.handlers";

const session = vi.hoisted(() => ({ current: {} }));
vi.mock("@main/session/session-store", () => ({
  getSession: () => session.current,
  onSessionChange: () => undefined,
}));
vi.mock("@main/update/version-gate", () => ({}));
vi.mock("@main/guard/flow-guard", () => ({}));
vi.mock("@main/journal/event-journal", () => ({ record: () => undefined }));
vi.mock("@main/platform/locale", () => ({ getLanguage: () => "en" }));
vi.mock("@main/scanners/scanners", () => ({}));
vi.mock("@main/sentinel/sentinel-client", () => ({}));
vi.mock("@main/setup/media-access", () => ({ openScreenSettings: vi.fn() }));
vi.mock("@main/setup/preflight", () => ({}));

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
