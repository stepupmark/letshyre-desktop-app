import { join } from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { _electron, expect, test, type Page } from "@playwright/test";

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

// An earlier run may have left a session that the app restores, or drops a moment later when the
// mock no longer knows it.
export const signedOut = async (page: Page) => {
  const email = page.getByLabel("Email", { exact: true });
  await expect(async () => {
    if (!(await email.isVisible())) await fromAccountMenu(page, "Log out", 2000);
    await expect(email).toBeVisible({ timeout: 2000 });
  }).toPass();
  return email;
};

export const signIn = async (page: Page) => {
  const email = await signedOut(page);
  await email.fill("candidate@example.test");
  await page.getByLabel("Password", { exact: true }).fill("Mock-Pass-101");
  await page.getByRole("button", { name: "Sign in" }).click();
};

// Legacy mode scans in the page itself; the default opens a new page, which Electron refuses.
export const axeViolations = async (page: Page, screen: string) => {
  const { violations } = await new AxeBuilder({ page })
    .setLegacyMode(true)
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  return violations.map(
    (violation) =>
      `${screen}: ${violation.id} (${violation.nodes.map((node) => node.target.join(" ")).join(", ")})`,
  );
};
