import { join } from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { _electron, expect, test, type ElectronApplication, type Page } from "@playwright/test";

const root = join(import.meta.dirname, "../..");

export const launchDesktop = (args: string[] = [], env: NodeJS.ProcessEnv = {}) =>
  _electron.launch({
    args: [root, `--user-data-dir=${test.info().outputPath("profile")}`, ...args],
    env: { ...process.env, PROCTOR_FAKE_SCAN: "clean", ...env },
  });

// The fake camera and a recorded voice stand in for the candidate.
export const launchWithMedia = () =>
  launchDesktop(
    [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      `--use-file-for-fake-audio-capture=${join(root, "tests/fixtures/speech.wav")}`,
    ],
    { PROCTOR_FAKE_VISION: "off" },
  );

// A locked window can refuse to close, so it is killed after a while.
export const closeApp = async (app: ElectronApplication) => {
  const closed = await Promise.race([
    app.close().then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 10_000)),
  ]);
  if (!closed) app.process().kill();
};

export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });

export const openPage = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name, exact: true }).click();

// Log out lives in the avatar menu, and inside setup the pages do too, each asking to leave
// setup first. A timeout of 0 waits as long as the test.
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

// Retried because status text fades in, and axe reads a half-faded line as low contrast.
export const expectAccessible = (page: Page, screen: string) =>
  expect(async () => expect(await axeViolations(page, screen)).toEqual([])).toPass({
    timeout: 5000,
  });

export const recordFor = async (page: Page, ms: number) => {
  await button(page, /^Start recording$/i).click();
  await page.waitForTimeout(ms);
  await button(page, /^Stop recording$/i).click();
};

// Sign-in and every setup step, up to the interview window opening.
export const throughSetup = async (
  app: ElectronApplication,
  practice: boolean,
  chooseRole = async (page: Page) => {
    const skills = page.getByRole("region", { name: "Suggested interview skills" });
    await expect(skills.getByText("Accessibility", { exact: true })).toBeVisible();
    await expect(button(page, "Accessibility")).toHaveCount(0);
    await button(page, "Yes, continue").click();
  },
): Promise<Page> => {
  const setup = await app.firstWindow();
  await signIn(setup);
  await button(setup, practice ? "Practice first" : "Take interview").click();

  await expect(button(setup, "Continue")).toBeEnabled({ timeout: 30_000 });
  await button(setup, "Continue").click();

  // Devices already granted in an earlier run show as allowed.
  const granted = setup.getByText("All permissions granted");
  const allow = button(setup, "Allow camera and microphone");
  await expect(allow.or(granted)).toBeVisible();
  if (await allow.isVisible()) await allow.click();
  await expect(granted).toBeVisible();
  await button(setup, "Continue").click();

  await recordFor(setup, 4000);
  await button(setup, /Use this photo|Continue/).click();
  // A capture before the camera has a frame does nothing, so it is retried.
  const capture = button(setup, "Capture image");
  const confirmPhoto = button(setup, "Use this photo");
  await expect(capture.or(confirmPhoto)).toBeVisible();
  await expect(async () => {
    if (await capture.isVisible()) await capture.click({ timeout: 1000 });
    await expect(confirmPhoto).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await confirmPhoto.click();
  await button(setup, "Continue").click();

  const confirmation = setup.getByRole("region", { name: "Frontend Engineer", exact: true });
  await expect(confirmation).toBeVisible();
  await expect(setup.getByText("Use this role for your interview?")).toBeVisible();
  await expect(button(setup, "Yes, continue")).toHaveCount(1);
  await expect(button(setup, "No, change role")).toHaveCount(1);
  await expect(
    setup.locator("main footer").getByRole("button", { name: "Yes, continue" }),
  ).toBeVisible();
  await chooseRole(setup);
  await setup.getByRole("checkbox", { name: "I have read and understand these rules" }).check();

  await button(setup, "Start interview").click();
  const interviewWindow = () =>
    app.windows().find((page) => page !== setup && page.url().endsWith("/interview"));
  await expect.poll(interviewWindow, { timeout: 15_000 }).toBeDefined();
  const interview = interviewWindow();
  if (!interview) throw new Error("Interview window closed before it was ready");
  return interview;
};

const MOCK = "http://127.0.0.1:4010/mock";

export type MockRecording = { id: string; completed: boolean; chunks: number[] };
export type MockInterview = {
  sessionId: string;
  answers: { audio: boolean }[];
  roleChoice: { is_custom_role: boolean; selected_role?: string[]; manual_skills?: string[] };
};

export const mockState = async <T>(what: "recordings" | "interviews"): Promise<T[]> =>
  (await fetch(`${MOCK}/${what}`)).json() as Promise<T[]>;
