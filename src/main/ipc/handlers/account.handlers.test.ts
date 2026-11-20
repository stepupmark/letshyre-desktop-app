import { expect, test, vi } from "vitest";
import type { AccountApi } from "@main/api/account.api";
import type { IpcMainInvokeEvent } from "electron";
import type { AuthManager } from "@main/auth/auth-manager";
import { createAccountHandlers } from "./account.handlers";

vi.mock("@main/journal/event-journal", () => ({ record: vi.fn() }));

test("a spoken answer plays on a card opened before the last one", async () => {
  const audio = vi.fn(async () => ({ type: "audio/wav", bytes: new Uint8Array(1) }));
  const api = {
    scorecard: async (id: string) => ({ report: {}, audio: [`https://cdn.test/${id}.wav`] }),
    audio,
  } as unknown as AccountApi;
  const auth = {
    getUser: () => ({ id: "1", name: "A", email: "a@test", role: "candidate" }),
  } as unknown as AuthManager;
  const handlers = createAccountHandlers(api, auth);
  const event = {} as IpcMainInvokeEvent;

  await handlers["scorecards.get"]({ id: "a" }, event);
  await handlers["scorecards.get"]({ id: "b" }, event);
  await handlers["scorecards.audio"]({ id: "a", index: 0 }, event);

  expect(audio).toHaveBeenCalledWith("https://cdn.test/a.wav");
});
