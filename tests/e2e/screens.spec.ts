import { expect, test, type ElectronApplication, type Page } from "@playwright/test";
import {
  button,
  closeApp,
  launchDesktop,
  launchWithMedia,
  pluggedIn,
  capturePhoto,
  fromAccountMenu,
  recordFor,
  signedOut,
  signIn,
} from "./desktop";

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

// Live camera, mic level and the countdown change every frame, so they are masked.
const shot = (page: Page, name: string) =>
  expect(page).toHaveScreenshot(`${name}.png`, {
    animations: "disabled",
    caret: "hide",
    scale: "css",
    maxDiffPixelRatio: 0.002,
    mask: [page.locator("video"), page.getByRole("meter"), page.getByRole("timer")],
  });

const FLOW_SIZES = [
  { name: "960", width: 960, height: 640 },
  { name: "1280", width: 1280, height: 800 },
] as const;

const shotFlow = async (page: Page, name: string) => {
  for (const size of FLOW_SIZES) {
    await resize(page, size.width, size.height);
    await page.evaluate("window.scrollTo(0, 0)");
    await shot(page, `${name}-${size.name}`);
  }
  await resize(page, 960, 640);
};

// Double text size in the smallest window leaves 480x320 CSS pixels; the step must still fit.
const fitsDoubleText = async (app: ElectronApplication, page: Page) => {
  const zoom = (factor: number) =>
    app.evaluate(({ BrowserWindow }, value) => {
      for (const window of BrowserWindow.getAllWindows()) window.webContents.setZoomFactor(value);
    }, factor);
  await zoom(2);
  await expect
    .poll(() => page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
    .toBe(true);
  await expect(page.locator("footer button").last()).toBeInViewport({ ratio: 1 });
  await zoom(1);
};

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
      await expect(page.getByText("2 of 3 interviews left")).toBeVisible();
      await shot(page, `dashboard-${size.name}`);

      await fromAccountMenu(page, "Score cards");
      await expect(page.getByText("Up 16 since Oct 28")).toBeVisible();
      if (size.pages === "all") await shot(page, `score-cards-${size.name}`);

      await page.getByRole("link", { name: "Open score card" }).click();
      await expect(page.getByRole("heading", { name: "Your answers" })).toBeVisible();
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

// Practice never locks the machine; captured photos and takes are left out of the frames.
test("setup and the practice interview keep their layout", async () => {
  test.setTimeout(300_000);
  const app = await launchWithMedia();
  try {
    const setup = await app.firstWindow();
    await setup.emulateMedia({ reducedMotion: "reduce" });
    await resize(setup, 960, 640);
    await signIn(setup);
    await pluggedIn(setup);
    await button(setup, "Practice first").click();

    await expect(setup.getByText("Nothing to close. You can continue.")).toBeVisible({
      timeout: 30_000,
    });
    await shotFlow(setup, "setup-security");
    await fitsDoubleText(app, setup);
    await button(setup, "Continue").click();

    const granted = setup.getByText("3 of 3 granted · Ready");
    const allow = button(setup, "Allow all");
    await expect(allow.or(granted)).toBeVisible();
    if (await allow.isVisible()) await allow.click();
    await expect(granted).toBeVisible();
    await shotFlow(setup, "setup-permissions");
    await fitsDoubleText(app, setup);
    await button(setup, "Continue").click();

    await expect(button(setup, /^Start recording$/i)).toBeVisible();
    await shotFlow(setup, "setup-voice");
    await fitsDoubleText(app, setup);
    await recordFor(setup, 4000);
    await button(setup, "Submit").click();

    await expect(button(setup, "Capture photo")).toBeEnabled();
    await shotFlow(setup, "setup-photo");
    await fitsDoubleText(app, setup);
    await capturePhoto(setup);
    await button(setup, "Verify photo").click();
    await button(setup, "Continue").click();

    await expect(button(setup, "Yes, continue")).toBeVisible();
    const skills = setup.getByRole("region", { name: "Frontend Engineer" });
    await expect(skills.getByText("Accessibility", { exact: true })).toBeVisible();
    await shotFlow(setup, "setup-role");
    await fitsDoubleText(app, setup);
    await button(setup, "Yes, continue").click();

    await expect(setup.getByRole("heading", { name: "Before you begin" })).toBeVisible();
    await expect(setup.getByText("Loading the limits…")).toHaveCount(0);
    await shotFlow(setup, "setup-rules");
    await fitsDoubleText(app, setup);
    await setup.getByRole("checkbox", { name: "I have read and understand these rules" }).check();
    await button(setup, "Start interview").click();

    const interviewWindow = () =>
      app.windows().find((page) => page !== setup && page.url().endsWith("/interview"));
    await expect.poll(interviewWindow, { timeout: 15_000 }).toBeDefined();
    const interview = interviewWindow();
    if (!interview) throw new Error("Interview window closed before it was ready");
    await interview.emulateMedia({ reducedMotion: "reduce" });
    await resize(interview, 960, 640);

    await expect(interview.getByText("A. Green")).toBeVisible();
    await shotFlow(interview, "interview-options");
    await interview.getByText("A. Green").click();
    await button(interview, "Next question").click();

    await expect(interview.getByRole("textbox")).toBeVisible();
    await shotFlow(interview, "interview-text");
    await interview.getByRole("textbox").fill("A small app that helps my family plan meals.");
    await button(interview, "Next question").click();

    await expect(button(interview, /^Start recording$/i)).toBeVisible();
    await shotFlow(interview, "interview-voice");

    await button(interview, "Leave interview").click();
    await expect(interview.getByRole("dialog")).toBeVisible();
    await shotFlow(interview, "interview-leave");
    await interview.keyboard.press("Escape");

    await recordFor(interview, 3000);
    await button(interview, "Submit interview").click();
    await interview.getByRole("dialog").getByRole("button", { name: "Submit interview" }).click();
    await expect(interview.getByText("Practice complete")).toBeVisible({ timeout: 30_000 });
    await shotFlow(interview, "interview-practice-complete");
  } finally {
    await closeApp(app);
  }
});
