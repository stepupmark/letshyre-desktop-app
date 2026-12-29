import { expect, test, type Page } from "@playwright/test";
import { axeViolations, fromAccountMenu, launchDesktop, signedOut } from "./desktop";

const scan = async (page: Page, screen: string) =>
  expect.soft(await axeViolations(page, screen)).toEqual([]);

test("the sign-in and signed-in screens have no axe violations", async () => {
  const app = await launchDesktop();
  try {
    const page = await app.firstWindow();
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.setContentSize(960, 640);
    });
    const email = await signedOut(page);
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
    await display.click();
    await applyTextSize("default");

    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page.getByRole("button", { name: "Send code" })).toBeVisible();
    await scan(page, "forgot password");
    await display.click();
    await applyTextSize("double");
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

    await fromAccountMenu(page, "Scorecards");
    await expect(page.getByText("Earlier interviews")).toBeVisible();
    await scan(page, "scorecards");
    await page.getByRole("link", { name: "Open scorecard" }).click();
    await page.getByRole("button", { name: "Expand all" }).click();
    await scan(page, "scorecard detail");
    await page.getByRole("button", { name: "How is this scored?" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await scan(page, "how the score is made");
    await page.keyboard.press("Escape");

    await fromAccountMenu(page, "Profile");
    await expect(page.getByRole("heading", { name: "Asha Rao" })).toBeVisible();
    await scan(page, "profile");
  } finally {
    await app.close();
  }
});
