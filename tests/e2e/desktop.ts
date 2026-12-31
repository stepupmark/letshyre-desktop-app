import { join } from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { _electron, expect, test, type ElectronApplication, type Page } from "@playwright/test";

const root = join(import.meta.dirname, "../..");

export const launchDesktop = async (args: string[] = [], env: NodeJS.ProcessEnv = {}) => {
  const app = await _electron.launch({
    args: [root, `--user-data-dir=${test.info().outputPath("profile")}`, ...args],
    env: { ...process.env, PROCTOR_FAKE_SCAN: "clean", ...env },
  });
  // Someone using the desktop can minimise the window, which then paints once a second.
  // Restored inside the event itself, it can stay that slow.
  await app.evaluate(({ app: electron, BrowserWindow }) => {
    electron.on("browser-window-created", (_event, window) => {
      window.on("minimize", () => setTimeout(() => window.restore(), 200));
    });
    for (const window of BrowserWindow.getAllWindows()) {
      window.on("minimize", () => setTimeout(() => window.restore(), 200));
    }
  });
  return app;
};

// The fake camera and a recorded voice stand in for the candidate. Windows' own privacy setting
// says nothing about them, and CI machines have it off. Chromium's fake prompt stays off: it would
// also answer the recorder's capture, and the app's own answer would go untested.
export const launchWithMedia = async () => {
  const app = await launchDesktop(
    [
      "--use-fake-device-for-media-stream",
      `--use-file-for-fake-audio-capture=${join(root, "tests/fixtures/speech.wav")}`,
    ],
    { PROCTOR_FAKE_VISION: "off" },
  );
  await app.evaluate(({ systemPreferences }) => {
    systemPreferences.getMediaAccessStatus = () => "granted";
  });
  return app;
};

// A locked window can refuse to close, so it is killed after a while.
export const closeApp = async (app: ElectronApplication) => {
  const closed = await Promise.race([
    app.close().then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 10_000)),
  ]);
  if (!closed) app.process().kill();
};

export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });

// The runner may be a laptop on battery, which setup would rightly point out.
export const pluggedIn = (page: Page) =>
  page.evaluate(() => {
    Object.defineProperty(navigator, "getBattery", {
      value: async () => ({ charging: true, level: 1 }),
    });
  });

export const exitSetup = async (page: Page, timeout = 0) => {
  await button(page, "Exit setup").click({ timeout });
  await button(page, "Leave setup").click({ timeout });
  await expect(button(page, "Start practice")).toBeVisible({ timeout: timeout || 15_000 });
};

// The pages and Log out live in the avatar menu. A timeout of 0 waits as long as the test.
export const fromAccountMenu = async (page: Page, name: string, timeout = 0) => {
  if (new URL(page.url()).pathname.startsWith("/setup")) {
    await exitSetup(page, timeout);
    if (name === "Home") return;
  }
  await page.getByRole("button", { name: /^Account menu for / }).click({ timeout });
  await page.getByRole("menuitem", { name, exact: true }).click({ timeout });
};

// The 3-2-1 before the photo, which a capture before the camera has a frame never starts.
export const capturePhoto = async (page: Page) => {
  const capture = button(page, "Capture photo");
  const verify = button(page, "Verify photo");
  await expect(capture.or(verify)).toBeVisible();
  await expect(async () => {
    if (await capture.isVisible()) await capture.click({ timeout: 1000 });
    await expect(verify).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 30_000 });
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

export const signIn = async (
  page: Page,
  account = { email: "candidate@example.test", password: "Mock-Pass-101" },
) => {
  const email = await signedOut(page);
  await email.fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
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

// Sign-in and setup up to the photo being checked.
export const toPhotoCheck = async (setup: Page, practice: boolean) => {
  await signIn(setup);
  await button(setup, practice ? "Start practice" : "Take interview").click();

  await expect(button(setup, "Continue")).toBeEnabled({ timeout: 30_000 });
  await button(setup, "Continue").click();

  // Devices already granted in an earlier run show as allowed.
  const granted = setup.getByText("All 3 allowed");
  const allow = button(setup, "Allow all");
  await expect(allow.or(granted)).toBeVisible();
  if (await allow.isVisible()) await allow.click();
  await expect(granted).toBeVisible();
  await button(setup, "Continue").click();

  await recordFor(setup, 4000);
  await button(setup, "Continue").click();
  await capturePhoto(setup);
  await button(setup, "Verify photo").click();
};

// Sign-in and every setup step, up to the interview window opening.
export const throughSetup = async (
  app: ElectronApplication,
  practice: boolean,
  chooseRole = async (page: Page) => {
    await expect(page.getByText("Accessibility", { exact: true })).toBeVisible();
    await expect(button(page, "Accessibility")).toHaveCount(0);
    await button(page, "Continue").click();
  },
): Promise<Page> => {
  const setup = await app.firstWindow();
  await toPhotoCheck(setup, practice);
  await button(setup, "Continue").click();

  await expect(setup.getByRole("radio", { name: /^Frontend Engineer/ })).toBeChecked();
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

// Decides the mock's next photo check.
export const setFacesMatch = (match: boolean) => fetch(`${MOCK}/face-match/${match}`);

export type MockRecording = { id: string; completed: boolean; chunks: number[] };
export type MockInterview = {
  sessionId: string;
  answers: { audio: boolean }[];
  roleChoice: { is_custom_role: boolean; selected_role?: string[]; manual_skills?: string[] };
};

export const mockState = async <T>(what: "recordings" | "interviews"): Promise<T[]> =>
  (await fetch(`${MOCK}/${what}`)).json() as Promise<T[]>;

// Plays an uploaded piece of a recording and says what a reviewer would get.
export const playRecording = (app: ElectronApplication, id: string, chunk: number) =>
  app.evaluate(
    async ({ BrowserWindow }, { origin, path }) => {
      const player = new BrowserWindow({ show: false });
      try {
        await player.loadURL(origin);
        return (await player.webContents.executeJavaScript(`(async () => {
          const video = document.createElement("video");
          video.muted = true;
          video.src = ${JSON.stringify(path)};
          await video.play();
          const picture = new OffscreenCanvas(video.videoWidth, video.videoHeight);
          const context = picture.getContext("2d");
          context.drawImage(video, 0, 0);
          // Low on the side panel and low on the page, both light in the interview window.
          const light = [0.05, 0.6].every((x) =>
            [...context.getImageData(picture.width * x, picture.height * 0.9, 1, 1).data].every(
              (channel) => channel > 200,
            ),
          );
          const sound = video.captureStream().getAudioTracks().length;
          return { width: picture.width, height: picture.height, light, sound };
        })()`)) as { width: number; height: number; light: boolean; sound: number };
      } finally {
        player.destroy();
      }
    },
    { origin: `${MOCK}/recordings`, path: `/mock/recordings/${id}/${chunk}` },
  );
