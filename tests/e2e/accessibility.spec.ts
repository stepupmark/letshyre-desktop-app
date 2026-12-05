import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { launchDesktop } from "./desktop";

// One axe pass per screen a candidate reads before the interview, at WCAG 2.2 AA.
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
  const app = await launchDesktop();
  try {
    const page = await app.firstWindow();
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.setContentSize(960, 640);
    });
    const email = page.getByLabel("Email", { exact: true });
    await expect(async () => {
      if (!(await email.isVisible())) {
        await page.getByRole("button", { name: "Log out" }).click({ timeout: 2000 });
      }
      await expect(email).toBeVisible({ timeout: 2000 });
    }).toPass();
    await scan(page, "sign in");
    await email.press("Shift+Tab");
    const display = page.getByRole("button", { name: "Display", exact: true });
    await expect(display).toBeFocused();
    await display.press("Enter");
    const textSize = page.getByLabel("Text size");
    const applyTextSize = async (size: "default" | "double") => {
      await textSize.selectOption(size);
      await expect
        .poll(() =>
          app.evaluate(({ BrowserWindow }) =>
            BrowserWindow.getAllWindows()[0]?.webContents.getZoomFactor(),
          ),
        )
        .toBe(size === "double" ? 2 : 1);
      await textSize.press("Escape");
      await expect(textSize).toBeHidden();
      await expect
        .poll(() => page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
        .toBe(true);
    };

    await applyTextSize("double");
    await scan(page, "sign in at 200% text size");
    const art = page.locator('[data-slot="auth-art"]');
    await expect(art).toBeHidden();
    await display.click();
    await applyTextSize("default");

    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page.getByRole("button", { name: "Send code" })).toBeVisible();
    await scan(page, "forgot password");
    await display.click();
    await applyTextSize("double");
    await expect(art).toBeHidden();
    await scan(page, "forgot password at 200% text size");
    await display.click();
    await applyTextSize("default");
    await page.getByRole("link", { name: "Back to sign in" }).click();

    await email.fill("candidate@example.test");
    await page.getByLabel("Password", { exact: true }).fill("Mock-Pass-101");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("button", { name: "Take interview" })).toBeVisible();
    await display.click();
    await applyTextSize("double");
    await scan(page, "dashboard");

    await page.getByRole("link", { name: "Score cards" }).click();
    await expect(page.getByText("Earlier interviews")).toBeVisible();
    await scan(page, "score cards");
    await page.getByRole("link", { name: "Open score card" }).click();
    await page.getByText("Up 16 since Oct 28").first().waitFor();
    await scan(page, "score card detail");

    await page.getByRole("link", { name: "Profile" }).click();
    await expect(page.getByRole("heading", { name: "Asha Rao" })).toBeVisible();
    await scan(page, "profile");
  } finally {
    await app.close();
  }
});
