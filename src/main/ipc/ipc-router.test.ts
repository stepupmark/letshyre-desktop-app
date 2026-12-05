import { beforeAll, expect, test, vi } from "vitest";
import { IpcError } from "@shared/ipc/result";
import { IPC_INVOKE } from "@shared/ipc/channels";
import type { IpcHandlers } from "./ipc-router";

type Route = (event: unknown, channel: unknown, input: unknown) => Promise<unknown>;

const state = vi.hoisted(() => ({
  route: null as Route | null,
  role: "setup" as string | undefined,
  step: "authenticated",
  handler: async (): Promise<unknown> => ({ ok: true }),
}));

vi.mock("electron", () => ({
  ipcMain: {
    handle: (name: string, route: Route) => {
      if (name === IPC_INVOKE) state.route = route;
    },
  },
}));
vi.mock("@main/journal/event-journal", () => ({ record: () => undefined }));
vi.mock("@main/platform/logger", () => ({ logger: { error: () => undefined } }));
vi.mock("@main/security/trusted-origin", () => ({
  isTrustedUrl: (url: string) => url.startsWith("app://bundle"),
}));
vi.mock("@main/session/session-store", () => ({ getSession: () => ({ step: state.step }) }));
vi.mock("@main/windows/window-registry", () => ({ roleOf: () => state.role }));

const eventFrom = (url: string, subframe = false) => {
  const mainFrame = { url };
  return { sender: { mainFrame }, senderFrame: subframe ? { url } : mainFrame };
};

beforeAll(async () => {
  const { registerIpcRouter } = await import("./ipc-router");
  registerIpcRouter(new Proxy({}, { get: () => () => state.handler() }) as IpcHandlers);
});

const call = (event = eventFrom("app://bundle/"), input: unknown = { id: "card-1" }) =>
  state.route?.(event, "scorecards.get", input);

test.each([
  ["an untrusted page", () => call(eventFrom("https://evil.test/")), "FORBIDDEN_SENDER"],
  ["a subframe", () => call(eventFrom("app://bundle/", true)), "FORBIDDEN_SENDER"],
  [
    "a frame disposed during a window handoff",
    () =>
      call(
        Object.defineProperty(eventFrom("app://bundle/"), "senderFrame", {
          get() {
            throw new Error("Render frame was disposed");
          },
        }),
      ),
    "FORBIDDEN_SENDER",
  ],
  ["the wrong window", () => ((state.role = "interview"), call()), "FORBIDDEN_SENDER"],
  ["the wrong session step", () => ((state.step = "idle"), call()), "WRONG_STATE"],
  ["input outside the schema", () => call(undefined, { id: "../etc" }), "BAD_INPUT"],
  [
    "a handler that refuses",
    () => ((state.handler = () => Promise.reject(new IpcError("REJECTED"))), call()),
    "REJECTED",
  ],
  [
    "a handler that crashes",
    () => ((state.handler = () => Promise.reject(new Error("boom"))), call()),
    "INTERNAL",
  ],
])("%s is refused", async (_name, run, code) => {
  Object.assign(state, { role: "setup", step: "authenticated", handler: async () => ({}) });
  expect(await run()).toEqual({ ok: false, error: { code } });
});

test("a trusted call reaches its handler", async () => {
  Object.assign(state, { role: "setup", step: "authenticated", handler: async () => "card" });
  expect(await call()).toEqual({ ok: true, data: "card" });
});
