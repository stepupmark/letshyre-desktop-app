import { join } from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { _electron as electron, expect, test, type Page } from "@playwright/test";

// One axe pass per screen a candidate reads before the interview, at WCAG 2.2 AA.
const ROOT = join(import.meta.dirname, "../..");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const scan = async (page: Page, screen: string) => {
  // Legacy mode scans in the page itself; the default opens a new page, which Electron refuses.
  const { violations } = await new AxeBuilder({ page })
    .setLegacyMode(true)
    .withTags(TAGS)
    .analyze();
  const found = violations.map(
    (violation) =>
      `${screen}: ${violation.id} (${violation.nodes.map((node) => node.target.join(" ")).join(", ")})`,
  );
  expect.soft(found).toEqual([]);
};

test("the sign-in and signed-in screens have no axe violations", async () => {
  const app = await electron.launch({
    args: [ROOT],
    env: { ...process.env, PROCTOR_FAKE_SCAN: "clean" },
  });
  try {
    const page = await app.firstWindow();
    const email = page.getByLabel("Email", { exact: true });
    await expect(async () => {
      if (!(await email.isVisible())) {
        await page.getByRole("button", { name: "Log out" }).click({ timeout: 2000 });
      }
      await expect(email).toBeVisible({ timeout: 2000 });
    }).toPass();
    await scan(page, "sign in");

    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page.getByRole("button", { name: "Send code" })).toBeVisible();
    await scan(page, "forgot password");
    await page.goBack();

    await email.fill("candidate@example.test");
    await page.getByLabel("Password", { exact: true }).fill("Mock-Pass-101");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("button", { name: "Take interview" })).toBeVisible();
    await scan(page, "dashboard");

    await page.getByRole("link", { name: "Score cards" }).click();
    await expect(page.getByText("Earlier interviews")).toBeVisible();
    await scan(page, "score cards");

    await page.getByRole("link", { name: "Profile" }).click();
    await expect(page.getByRole("heading", { name: "Asha Rao" })).toBeVisible();
    await scan(page, "profile");
  } finally {
    await app.close();
  }
});
