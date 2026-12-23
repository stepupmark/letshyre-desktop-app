import { expect, test, vi } from "vitest";
import { createUpdateHandlers } from "./update.handlers";

test("an update never installs while answers or a recording are still unsent", async () => {
  const install = vi.fn();
  let unsent = true;
  const handlers = createUpdateHandlers({ install } as never, () => unsent);

  await expect(handlers["update.install"](undefined, {} as never)).resolves.toEqual({ ok: false });
  expect(install).not.toHaveBeenCalled();

  unsent = false;
  await handlers["update.install"](undefined, {} as never);
  expect(install).toHaveBeenCalledOnce();
});
