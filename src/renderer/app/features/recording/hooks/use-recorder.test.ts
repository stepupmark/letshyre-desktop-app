import { expect, test, vi } from "vitest";
import { startCompositor } from "../lib/compositor";
import { useRecorder } from "./use-recorder";

vi.mock("react", () => ({
  // As StrictMode does in development: run, clean up, run again.
  useEffect: (effect: () => () => void) => {
    effect()();
    effect();
  },
}));
vi.mock("@/features/voice", () => ({ listenForSpeech: vi.fn() }));
vi.mock("@/lib/ipc-client", () => ({
  invoke: async () => ({}),
  invokeQuietly: vi.fn(),
  subscribe: () => () => undefined,
}));
vi.mock("../lib/compositor", () => ({ startCompositor: vi.fn(async () => ({})) }));

test("one recorder starts when development runs the effect twice", async () => {
  useRecorder();
  await vi.waitFor(() => expect(startCompositor).toHaveBeenCalled());
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(startCompositor).toHaveBeenCalledTimes(1);
});
