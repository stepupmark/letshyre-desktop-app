import { expect, test, vi } from "vitest";
import type { ScorecardApi } from "@main/api/scorecard.api";
import type { IpcMainInvokeEvent } from "electron";
import type { AuthManager } from "@main/auth/auth-manager";
import { createScorecardHandlers } from "./scorecard.handlers";

test("a spoken answer plays on a card opened before the last one", async () => {
  const audio = vi.fn(async () => ({ type: "audio/wav", bytes: new Uint8Array(1) }));
  const api = {
    get: async (id: string) => ({ report: {}, audio: [`https://cdn.test/${id}.wav`] }),
    audio,
  } as unknown as ScorecardApi;
  const auth = {
    getUser: () => ({ id: "1", name: "A", email: "a@test", role: "candidate" }),
    getSessionId: () => 1,
  } as unknown as AuthManager;
  const handlers = createScorecardHandlers(api, auth);
  const event = {} as IpcMainInvokeEvent;

  await handlers["scorecards.get"]({ id: "a" }, event);
  await handlers["scorecards.get"]({ id: "b" }, event);
  await handlers["scorecards.audio"]({ id: "a", index: 0 }, event);

  expect(audio).toHaveBeenCalledWith("https://cdn.test/a.wav");
});
