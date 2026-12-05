import { expect, test, type Page } from "@playwright/test";
import { launchDesktop } from "./desktop";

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

test("the password reset artwork follows the verification flow", async () => {
  const app = await launchDesktop();
  try {
    const page = await app.firstWindow();
    await page.emulateMedia({ reducedMotion: "reduce" });
    const art = page.locator('[data-slot="auth-art"]');
    await resize(page, 960, 640);
    await page.context().setOffline(true);
    await expect(art.locator('svg[viewBox="0 0 480 400"]')).toBeVisible();
    await page.getByRole("link", { name: "Forgot password?" }).click();
    const lock = art.locator("svg").first();
    const shackle = lock.locator("path").first();
    const key = lock.locator(".lucide-key-round");
    const checks = art.locator("li .lucide-check");

    for (const size of SIZES) {
      if (size.pages !== "all") continue;
      await resize(page, size.width, size.height);
      await expect(lock).toBeVisible();
      await expect(lock).toHaveCSS("animation-name", "none");
      await shot(page, `forgot-password-${size.name}`);
    }

    await page.context().setOffline(false);
    await resize(page, 960, 640);
    const email = page.getByLabel("Email", { exact: true });
    const send = page.getByRole("button", { name: "Send code" });
    const code = page.getByLabel("6-digit code", { exact: true });
    await email.fill("inactive@example.test");
    await send.click();
    await expect(code).toBeVisible();
    await expect(key).toBeVisible();
    await expect(checks).toHaveCount(1);
    await expect(shackle).toHaveCSS("translate", "none");

    await page.getByRole("button", { name: "Use a different email" }).click();
    await expect(send).toBeVisible();
    await expect(key).toHaveCount(0);
    await expect(checks).toHaveCount(0);

    await send.click();
    await code.fill("123456");
    await expect(checks).toHaveCount(2);
    await expect(shackle).not.toHaveCSS("translate", "none");
    await page.getByLabel("New password", { exact: true }).fill("Mock-New-Pass-102");
    await page.getByLabel("Confirm password", { exact: true }).fill("Mock-New-Pass-102");
    await page.getByRole("button", { name: "Save password" }).click();
    await expect(page.getByText("Password changed. Sign in with your new password.")).toBeVisible();
    await expect(art.locator('svg[viewBox="0 0 480 400"]')).toBeVisible();
  } finally {
    await app.close();
  }
});

test("the signed-in pages keep their layout at each screen size", async () => {
  test.setTimeout(240_000);
  const app = await launchDesktop();
  try {
    const page = await app.firstWindow();
    // Still frames: no entrances, counting or page changes to catch half way.
    await page.emulateMedia({ reducedMotion: "reduce" });
    const email = page.getByLabel("Email", { exact: true });
    await expect(async () => {
      if (!(await email.isVisible())) {
        await page.getByRole("button", { name: "Log out" }).click({ timeout: 2000 });
      }
      await expect(email).toBeVisible({ timeout: 2000 });
    }).toPass();

    for (const size of SIZES) {
      await resize(page, size.width, size.height);
      if (size.pages === "all") await shot(page, `sign-in-${size.name}`);
    }

    await resize(page, 960, 640);
    await email.fill("candidate@example.test");
    await page.getByLabel("Password", { exact: true }).fill("Mock-Pass-101");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("button", { name: "Take interview" })).toBeVisible();

    for (const size of SIZES) {
      await resize(page, size.width, size.height);
      await page.getByRole("link", { name: "Home" }).click();
      await expect(page.getByText("2 of 3 remaining")).toBeVisible();
      await shot(page, `dashboard-${size.name}`);

      await page.getByRole("link", { name: "Score cards" }).click();
      await expect(page.getByText("Up 16 since Oct 28")).toBeVisible();
      if (size.pages === "all") await shot(page, `score-cards-${size.name}`);

      await page.getByRole("link", { name: "Open score card" }).click();
      await expect(page.getByText("Up 16 since Oct 28")).toBeVisible();
      await shot(page, `score-card-${size.name}`);

      if (size.pages === "all") {
        await page.getByRole("link", { name: "Profile" }).click();
        await expect(page.getByText("Northwind Labs").first()).toBeVisible();
        await shot(page, `profile-${size.name}`);
      }
    }
  } finally {
    await app.close();
  }
});
