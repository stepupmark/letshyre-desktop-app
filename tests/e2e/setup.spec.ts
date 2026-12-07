import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { axeViolations, fromAccountMenu, launchDesktop, signIn } from "./desktop";

// Walks practice setup up to the rules and leaves before the interview, so nothing is locked.
const launch = () =>
  launchDesktop(
    [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      `--use-file-for-fake-audio-capture=${join(import.meta.dirname, "../fixtures/speech.wav")}`,
    ],
    { PROCTOR_FAKE_VISION: "off" },
  );

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });

// Retried because status text fades in, and axe reads a half-faded line as low contrast.
const scan = (page: Page, screen: string) =>
  expect(async () => expect(await axeViolations(page, screen)).toEqual([])).toPass({
    timeout: 5000,
  });

test("each setup step is accessible, and going back keeps the devices allowed", async () => {
  const app = await launch();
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

    await expect(button(page, "Start Recording")).toBeVisible();
    await button(page, "Back to Permissions").click();
    await expect(granted).toBeVisible();
    await expect(allow).toHaveCount(0);
    await button(page, "Continue").click();

    await button(page, "Start Recording").click();
    await expect(page.getByText("Keep going for at least 3 seconds.")).toBeVisible();
    await scan(page, "voice");
    await expect(button(page, "Stop Recording")).toBeEnabled({ timeout: 5000 });
    await button(page, "Stop Recording").click();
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
