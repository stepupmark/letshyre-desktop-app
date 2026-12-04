import { join } from "node:path";
import {
  _electron as electron,
  expect,
  test,
  type ElectronApplication,
  type Page,
} from "@playwright/test";

// The whole candidate path through the real UI, against the mock backend. The fake camera
// and a recorded voice stand in for the candidate.
const ROOT = join(import.meta.dirname, "../..");

const launch = () =>
  electron.launch({
    args: [
      ROOT,
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      `--use-file-for-fake-audio-capture=${join(ROOT, "tests/fixtures/speech.wav")}`,
    ],
    env: { ...process.env, PROCTOR_FAKE_SCAN: "clean", PROCTOR_FAKE_VISION: "off" },
  });

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });

const recordFor = async (page: Page, ms: number) => {
  await button(page, "Start Recording").click();
  await page.waitForTimeout(ms);
  await button(page, "Stop Recording").click();
};

// An earlier run may have left a session that the app restores, or drops a moment later
// when the mock no longer knows it.
const signedOut = async (page: Page) => {
  const email = page.getByLabel("Email", { exact: true });
  await expect(async () => {
    if (!(await email.isVisible())) await button(page, "Log out").click({ timeout: 2000 });
    await expect(email).toBeVisible({ timeout: 2000 });
  }).toPass();
  return email;
};

// Sign-in and every setup step, up to the interview window opening.
const throughSetup = async (app: ElectronApplication, practice: boolean): Promise<Page> => {
  const setup = await app.firstWindow();
  const email = await signedOut(setup);
  await email.fill("candidate@example.test");
  await setup.getByLabel("Password", { exact: true }).fill("Mock-Pass-101");
  await button(setup, "Sign in").click();
  await button(setup, practice ? "Practice first" : "Take interview").click();

  await expect(button(setup, "Continue")).toBeEnabled({ timeout: 30_000 });
  await button(setup, "Continue").click();

  // Devices already granted in an earlier run show as allowed; Windows has no screen row.
  const granted = setup.getByText("All permissions granted");
  const allow = button(setup, "Allow camera and microphone");
  await expect(allow.or(granted)).toBeVisible();
  if (await allow.isVisible()) await allow.click();
  await expect(granted).toBeVisible();
  await button(setup, "Continue").click();

  await recordFor(setup, 4000);
  await button(setup, /Confirm & Submit|Continue/).click();
  // A capture before the camera has a frame does nothing, so it is retried.
  await expect(async () => {
    await button(setup, "Capture Image").click();
    await expect(button(setup, "Confirm & Submit")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await button(setup, "Confirm & Submit").click();
  await button(setup, "Continue").click();

  await button(setup, "Yes, continue").click();
  await setup.getByRole("checkbox", { name: "I have read and understand these rules" }).check();

  const opened = app.waitForEvent("window", (page) => page.url().endsWith("/interview"));
  await button(setup, "Start Interview").click();
  return opened;
};

const MOCK = "http://127.0.0.1:4010/mock";

type MockRecording = { id: string; completed: boolean; chunks: number[] };
type MockInterview = { sessionId: string; answers: { audio: boolean }[] };

const mockState = async <T>(what: "recordings" | "interviews"): Promise<T[]> =>
  (await fetch(`${MOCK}/${what}`)).json() as Promise<T[]>;

const closeApp = async (app: ElectronApplication) => {
  const closed = await Promise.race([
    app.close().then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 10_000)),
  ]);
  if (!closed) app.process().kill();
};

test("a candidate signs in, completes setup and an interview, and gets a score", async () => {
  const earlierRecordings = new Set(
    (await mockState<MockRecording>("recordings")).map((r) => r.id),
  );
  const earlierInterviews = new Set(
    (await mockState<MockInterview>("interviews")).map((i) => i.sessionId),
  );
  const app = await launch();
  try {
    const interview = await throughSetup(app, false);

    // The locked window covers its whole display, whatever the scaling, and stays put: a
    // window refitted again and again blinks.
    const covers = () =>
      app.evaluate(({ BrowserWindow, screen }) => {
        const window = BrowserWindow.getAllWindows().find((each) =>
          each.webContents.getURL().endsWith("/interview"),
        );
        if (!window) return false;
        const bounds = window.getBounds();
        const display = screen.getDisplayMatching(bounds).bounds;
        // Revealed only once kiosk has settled.
        return (
          window.getOpacity() === 1 &&
          bounds.x <= display.x &&
          bounds.y <= display.y &&
          bounds.x + bounds.width >= display.x + display.width &&
          bounds.y + bounds.height >= display.y + display.height
        );
      });
    await expect.poll(covers).toBe(true);
    await app.evaluate(({ BrowserWindow }) => {
      const counted = { count: 0 };
      (globalThis as { resizes?: typeof counted }).resizes = counted;
      BrowserWindow.getAllWindows()
        .find((each) => each.webContents.getURL().endsWith("/interview"))
        ?.on("resize", () => (counted.count += 1));
    });
    await interview.waitForTimeout(2500);
    expect(
      await app.evaluate(() => (globalThis as { resizes?: { count: number } }).resizes?.count),
    ).toBe(0);

    await button(interview, "Start interview").click();
    await interview.getByText("B. useEffect").click();
    await button(interview, "Next Question").click();
    await interview.getByRole("textbox").fill("let can be reassigned; const cannot.");
    await button(interview, "Next Question").click();
    await interview
      .getByRole("textbox")
      .fill("const reverse = (text) => [...text].reverse().join('');");
    await button(interview, "Next Question").click();
    await recordFor(interview, 4000);
    await button(interview, "Submit Interview").click();
    await interview.getByRole("dialog").getByRole("button", { name: "Submit Interview" }).click();

    await expect(interview.getByText("Interview complete")).toBeVisible({ timeout: 30_000 });
    // Leaving the score page releases the lockdown; until then the window refuses to close.
    await button(interview, "Back to dashboard").click();
    await expect(button(await app.firstWindow(), "Take interview")).toBeVisible();

    // The backend got every answer, and the whole recording with no chunk missing.
    const interviews = await mockState<MockInterview>("interviews");
    const taken = interviews.filter((each) => !earlierInterviews.has(each.sessionId));
    expect(taken.map((each) => each.answers.map((answer) => answer.audio))).toEqual([
      [false, false, false, true],
    ]);
    await expect
      .poll(
        async () => {
          const recordings = await mockState<MockRecording>("recordings");
          return recordings
            .filter((each) => !earlierRecordings.has(each.id))
            .map(
              (each) =>
                each.completed &&
                each.chunks.length > 0 &&
                each.chunks.every((index, at) => index === at),
            );
        },
        { timeout: 60_000 },
      )
      .toEqual([true]);
  } finally {
    await closeApp(app);
  }
});

test("a practice run goes through setup and a two-question mock interview", async () => {
  const app = await launch();
  try {
    const interview = await throughSetup(app, true);
    await button(interview, "Start interview").click();
    await expect(interview.getByText("Practice", { exact: true })).toBeVisible();
    await interview.getByText("A. Green").click();
    await button(interview, "Next Question").click();
    await interview.getByRole("textbox").fill("A small app that helps my family plan meals.");
    await button(interview, "Submit Interview").click();
    await interview.getByRole("dialog").getByRole("button", { name: "Submit Interview" }).click();

    await expect(interview.getByText("Practice complete")).toBeVisible({ timeout: 30_000 });
    await button(interview, "Back to dashboard").click();
    await expect(button(await app.firstWindow(), "Take interview")).toBeVisible();
  } finally {
    await closeApp(app);
  }
});

// The mock's reset code is always 123456; the password is set back to the one the other
// tests sign in with.
test("a candidate resets their password, then reads their score cards and profile", async () => {
  const app = await launch();
  try {
    const page = await app.firstWindow();
    await signedOut(page);
    await page.getByRole("link", { name: "Forgot password?" }).click();
    // The sign-in page stays on screen while the page change plays.
    await expect(button(page, "Send code")).toBeVisible();
    await page.getByLabel("Email", { exact: true }).fill("candidate@example.test");
    await button(page, "Send code").click();
    await page.getByLabel("6-digit code").fill("111111");
    await expect(page.getByText("That code isn't right.")).toBeVisible();
    await page.getByLabel("6-digit code").fill("123456");
    await page.getByLabel("New password").fill("Mock-Pass-101");
    await page.getByLabel("Confirm password").fill("Mock-Pass-101");
    await button(page, "Save password").click();

    await expect(page.getByText("Password changed.")).toBeVisible();
    await expect(page.getByLabel("Email", { exact: true })).toHaveValue("candidate@example.test");
    await page.getByLabel("Password", { exact: true }).fill("Mock-Pass-101");
    await button(page, "Sign in").click();

    await page.getByRole("link", { name: "Score cards" }).click();
    await expect(page.getByText("Earlier interviews")).toBeVisible();
    await page.getByRole("link", { name: "Open score card" }).click();
    await expect(page.getByRole("img", { name: /Overall score 74 out of 100/ })).toBeVisible();
    await button(page, "Incorrect").click();
    await expect(page.getByText("Question 2")).toBeVisible();
    await expect(page.getByText("Question 1")).toBeHidden();
    // The scorecard does not allow correct answers, so none is marked.
    await page.getByText("Question 2").click();
    await expect(page.getByText("Correct answer")).toBeHidden();
    // A spoken answer loads through main and plays from memory.
    await button(page, "All").click();
    await page.getByText("Question 5").click();
    await button(page, "Play your answer").click();
    await expect(page.locator("audio")).toHaveAttribute("src", /^blob:/);

    await page.getByRole("link", { name: "Profile" }).click();
    await expect(page.getByRole("heading", { name: "Asha Rao" })).toBeVisible();
    await expect(page.getByText("Northwind Labs").first()).toBeVisible();
  } finally {
    await closeApp(app);
  }
});
