import { expect, test, type Page } from "@playwright/test";
import { fromAccountMenu, launchDesktop, signedOut } from "./desktop";

const SIZES = [
  { name: "960", width: 960, height: 640, pages: "all" },
  { name: "1080p", width: 1920, height: 1080, pages: "all" },
  { name: "4k", width: 3840, height: 2160, pages: "main" },
] as const;

// Use a renderer viewport so a runner's physical display cannot clamp the 4K case.
const resize = async (page: Page, width: number, height: number) => {
  await page.setViewportSize({ width, height });
  await expect
    .poll(() => page.evaluate("({ width: window.innerWidth, height: window.innerHeight })"))
    .toEqual({ width, height });
};

const shot = (page: Page, name: string) =>
  expect(page).toHaveScreenshot(`${name}.png`, {
    animations: "disabled",
    caret: "hide",
    scale: "css",
    maxDiffPixelRatio: 0.002,
  });

test("the signed-in pages keep their layout at each screen size", async () => {
  test.setTimeout(240_000);
  const app = await launchDesktop();
  try {
    const page = await app.firstWindow();
    // Still frames: no entrances, counting or page changes to catch half way.
    await page.emulateMedia({ reducedMotion: "reduce" });
    const email = await signedOut(page);

    for (const size of SIZES) {
      await resize(page, size.width, size.height);
      if (size.pages === "all") await shot(page, `sign-in-${size.name}`);
    }

    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page.getByRole("button", { name: "Send code" })).toBeVisible();
    for (const size of SIZES) {
      if (size.pages !== "all") continue;
      await resize(page, size.width, size.height);
      await shot(page, `forgot-password-${size.name}`);
    }
    await page.getByRole("link", { name: "Back to sign in" }).click();

    await resize(page, 960, 640);
    await email.fill("candidate@example.test");
    await page.getByLabel("Password", { exact: true }).fill("Mock-Pass-101");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("button", { name: "Take interview" })).toBeVisible();

    for (const size of SIZES) {
      await resize(page, size.width, size.height);
      await fromAccountMenu(page, "Home");
      await expect(page.getByText("2 of 3 remaining")).toBeVisible();
      await shot(page, `dashboard-${size.name}`);

      await fromAccountMenu(page, "Score cards");
      await expect(page.getByText("Up 16 since Oct 28")).toBeVisible();
      if (size.pages === "all") await shot(page, `score-cards-${size.name}`);

      await page.getByRole("link", { name: "Open score card" }).click();
      await expect(page.getByText("Up 16 since Oct 28")).toBeVisible();
      await shot(page, `score-card-${size.name}`);

      if (size.pages === "all") {
        await fromAccountMenu(page, "Profile");
        await expect(page.getByText("Northwind Labs").first()).toBeVisible();
        await shot(page, `profile-${size.name}`);
      }
    }
  } finally {
    await app.close();
  }
});
