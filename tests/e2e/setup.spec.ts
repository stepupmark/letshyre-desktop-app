import { expect, test } from "@playwright/test";
import {
  button,
  closeApp,
  expectAccessible as scan,
  fromAccountMenu,
  launchWithMedia,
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

    const granted = page.getByText("All permissions granted");
    const allow = button(page, /^Allow/);
    await expect(allow.or(granted)).toBeVisible();
    if (await allow.isVisible()) await allow.click();
    await expect(granted).toBeVisible();
    await scan(page, "permissions");
    await button(page, "Continue").click();

    await expect(button(page, /^Start recording$/i)).toBeVisible();
    await button(page, "Back to Permissions").click();
    await expect(granted).toBeVisible();
    await expect(allow).toHaveCount(0);
    await button(page, "Continue").click();

    await button(page, /^Start recording$/i).click();
    await expect(page.getByText("Keep going for at least 3 seconds.")).toBeVisible();
    await scan(page, "voice");
    await expect(button(page, /^Stop recording$/i)).toBeEnabled({ timeout: 5000 });
    await button(page, /^Stop recording$/i).click();
    await button(page, /Confirm & Submit|Continue/).click();

    // A capture before the camera has a frame does nothing, so it is retried.
    const capture = button(page, "Capture Image");
    const confirmPhoto = button(page, "Confirm & Submit");
    await expect(capture).toBeEnabled();
    await scan(page, "photo");
    await expect(async () => {
      if (await capture.isVisible()) await capture.click({ timeout: 1000 });
      await expect(confirmPhoto).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 12_000 });
    await confirmPhoto.click();
    await expect(page.getByText("Identity verified").first()).toBeVisible();
    await scan(page, "identity result");
    await button(page, "Continue").click();

    await expect(button(page, "Yes, continue")).toBeVisible();
    await scan(page, "role");
    await button(page, "Yes, continue").click();

    await expect(page.getByText("The limits")).toBeVisible();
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
    await button(setup, "Run the check").click();
    const results = setup.getByRole("list", { name: "Computer check results" });
    await expect(results.getByText("Not checked", { exact: true })).toBeVisible();
    await expect(results.getByText("Working", { exact: true })).toHaveCount(2);
    await expect(button(setup, "Check again")).toBeEnabled();
  } finally {
    await closeApp(app);
  }
});
