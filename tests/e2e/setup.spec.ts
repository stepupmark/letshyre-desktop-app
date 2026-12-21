import { expect, test } from "@playwright/test";
import {
  button,
  capturePhoto,
  closeApp,
  expectAccessible as scan,
  fromAccountMenu,
  launchWithMedia,
  pluggedIn,
  signIn,
} from "./desktop";

// Setup is walked up to the rules and left before the interview, so nothing is locked.

test("each setup step is accessible, and going back keeps the devices allowed", async () => {
  const app = await launchWithMedia();
  try {
    const page = await app.firstWindow();
    await signIn(page);
    await button(page, "Practice first").click();

    await expect(button(page, "Continue")).toBeEnabled({ timeout: 30_000 });
    await scan(page, "security check");
    await button(page, "Continue").click();

    const granted = page.getByText("3 of 3 granted · Ready");
    const allow = button(page, "Allow all");
    await expect(allow.or(granted)).toBeVisible();
    if (await allow.isVisible()) await allow.click();
    await expect(granted).toBeVisible();
    await scan(page, "permissions");
    await button(page, "Continue").click();

    await expect(button(page, /^Start recording$/i)).toBeVisible();
    await page.keyboard.press("Alt+ArrowLeft");
    await expect(granted).toBeVisible();
    await expect(allow).toHaveCount(0);
    await button(page, "Continue").click();

    await button(page, /^Start recording$/i).click();
    await expect(page.getByText("Keep going for at least 3 seconds.")).toBeVisible();
    await scan(page, "voice");
    await expect(button(page, /^Stop recording$/i)).toBeEnabled({ timeout: 5000 });
    await button(page, /^Stop recording$/i).click();
    await button(page, "Submit").click();

    // Stepping back within identity keeps the accepted voice take.
    const capture = button(page, "Capture photo");
    await expect(capture).toBeVisible();
    await button(page, "Back to Voice").click();
    await expect(button(page, "Re-record")).toBeVisible();
    await button(page, "Continue").click();

    await expect(capture).toBeEnabled();
    await scan(page, "photo");
    await capturePhoto(page);
    await button(page, "Verify photo").click();
    await expect(page.getByText("Identity verified")).toBeVisible();
    await scan(page, "identity result");

    // ...and the matched photo, back through every stage to permissions and forward again.
    await button(page, "Back to Photo").click();
    await expect(page.getByText("This photo is verified. Continue, or retake it.")).toBeVisible();
    await button(page, "Back to Voice").click();
    await button(page, "Back to Permissions").click();
    await expect(granted).toBeVisible();
    await button(page, "Continue").click();
    await expect(page.getByText("Identity verified")).toBeVisible();
    await expect(page.getByRole("img", { name: "Live capture" })).toBeVisible();
    await button(page, "Back to Photo").click();
    await button(page, "Continue").click();
    await expect(page.getByText("Identity verified")).toBeVisible();
    await button(page, "Continue").click();

    const skills = page.getByRole("region", { name: "Frontend Engineer" });
    await expect(skills.getByRole("listitem")).toHaveText(["React", "TypeScript", "Accessibility"]);
    await scan(page, "role");
    await button(page, "Yes, continue").click();

    await expect(page.getByRole("heading", { name: "Before you begin" })).toBeVisible();
    await scan(page, "rules");
    await fromAccountMenu(page, "Home");
    await expect(button(page, "Take interview")).toBeVisible();
  } finally {
    await app.close();
  }
});

test("a candidate sees which computer checks could run", async () => {
  const app = await launchWithMedia();
  try {
    const setup = await app.firstWindow();
    await signIn(setup);
    await pluggedIn(setup);
    await button(setup, "Run the check").click();
    const results = setup.getByRole("list", { name: "Computer check results" });
    await expect(results.getByText("Working", { exact: true })).toHaveCount(2);
    await expect(results.getByText("Plugged in")).toBeVisible();
    await expect(results.getByText(/GB free$/)).toBeVisible();
    // The mock has no speed test, so the row stays out instead of showing as unknown.
    await expect(results.getByText("Upload speed")).toBeHidden();
    await expect(setup.getByRole("status").filter({ hasText: "looks ready" })).toBeVisible();
    await expect(button(setup, "Check again")).toBeEnabled();
  } finally {
    await closeApp(app);
  }
});
