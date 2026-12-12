import { expect, test, vi } from "vitest";
import { dispatchSession, getSession, onSessionChange } from "./session-store";

const broadcast = vi.hoisted(() => vi.fn());
vi.mock("@main/journal/event-journal", () => ({ record: () => undefined }));
vi.mock("@main/platform/logger", () => ({ logger: { error: () => undefined } }));
vi.mock("@main/windows/window-registry", () => ({ broadcast }));

test("a listener that throws does not stop the others or the broadcast", () => {
  const later = vi.fn();
  onSessionChange(() => {
    throw new Error("window could not open");
  });
  onSessionChange(later);

  dispatchSession({
    type: "loggedIn",
    user: { id: "u1", name: "Asha", email: "asha@example.com", role: "candidate" },
  });

  expect(getSession().step).toBe("authenticated");
  expect(later).toHaveBeenCalledOnce();
  expect(broadcast).toHaveBeenCalledWith("session.changed", getSession(), undefined);
});
