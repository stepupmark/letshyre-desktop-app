import { join } from "node:path";
import { _electron, test, type Page } from "@playwright/test";

const root = join(import.meta.dirname, "../..");

export const launchDesktop = (args: string[] = [], env: NodeJS.ProcessEnv = {}) =>
  _electron.launch({
    args: [root, `--user-data-dir=${test.info().outputPath("profile")}`, ...args],
    env: { ...process.env, PROCTOR_FAKE_SCAN: "clean", ...env },
  });

// Home, Score cards, Profile and Log out live in the avatar menu; a timeout of 0 waits as long as
// the test. Inside setup each item asks to leave setup first.
export const fromAccountMenu = async (page: Page, name: string, timeout = 0) => {
  const inSetup = new URL(page.url()).pathname.startsWith("/setup");
  await page.getByRole("button", { name: /^Account menu for / }).click({ timeout });
  await page.getByRole("menuitem", { name, exact: true }).click({ timeout });
  if (inSetup) {
    await page
      .getByRole("dialog", { name: "Leave setup?" })
      .getByRole("button", { name: "Leave setup" })
      .click({ timeout });
  }
};
