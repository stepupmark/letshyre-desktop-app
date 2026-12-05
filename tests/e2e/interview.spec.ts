import { AxeBuilder } from "@axe-core/playwright";
import { join } from "node:path";
import { expect, test, type ElectronApplication, type Page } from "@playwright/test";
import { launchDesktop } from "./desktop";

// The whole candidate path through the real UI, against the mock backend. The fake camera
// and a recorded voice stand in for the candidate.
const ROOT = join(import.meta.dirname, "../..");

const launch = () =>
  launchDesktop(
    [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      `--use-file-for-fake-audio-capture=${join(ROOT, "tests/fixtures/speech.wav")}`,
    ],
    { PROCTOR_FAKE_VISION: "off" },
  );

const scanAccessibility = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page })
    .setLegacyMode(true)
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((violation) => violation.id)).toEqual([]);
};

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

const signIn = async (setup: Page) => {
  const email = await signedOut(setup);
  await email.fill("candidate@example.test");
  await setup.getByLabel("Password", { exact: true }).fill("Mock-Pass-101");
  await button(setup, "Sign in").click();
};

// Sign-in and every setup step, up to the interview window opening.
const throughSetup = async (app: ElectronApplication, practice: boolean): Promise<Page> => {
  const setup = await app.firstWindow();
  await signIn(setup);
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
  const capture = button(setup, "Capture Image");
  const confirmPhoto = button(setup, "Confirm & Submit");
  await expect(capture.or(confirmPhoto)).toBeVisible();
  await expect(async () => {
    if (await capture.isVisible()) await capture.click({ timeout: 1000 });
    await expect(confirmPhoto).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 12_000 });
  await confirmPhoto.click();
  await button(setup, "Continue").click();

  await button(setup, "Yes, continue").click();
  await setup.getByRole("checkbox", { name: "I have read and understand these rules" }).check();

  if (practice) await scanAccessibility(setup);
  await button(setup, "Start Interview").click();
  const interviewWindow = () =>
    app.windows().find((page) => page !== setup && page.url().endsWith("/interview"));
  await expect.poll(interviewWindow, { timeout: 15_000 }).toBeDefined();
  const interview = interviewWindow();
  if (!interview) throw new Error("Interview window closed before it was ready");
  return interview;
};

test("the native sentinel can return a preflight result", async () => {
  test.skip(process.env["PROCTOR_NATIVE_SMOKE"] !== "1", "Run on a native test machine");
  const app = await launchDesktop([], { PROCTOR_FAKE_SCAN: "" });
  try {
    const page = await app.firstWindow();
    await signIn(page);
    await button(page, "Take interview").click();
    await expect(
      page.getByRole("status").filter({
        hasText:
          /All checks passed|Close \d+ apps? to continue|Fix \d+ things? to continue|Some checks couldn't be completed/,
      }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(button(page, "Rescan")).toBeEnabled();
    await expect(page.getByText(/deep scan didn't finish/)).toHaveCount(0);
  } finally {
    await closeApp(app);
  }
});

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

    // The deterministic suite checks the interview view. Native kiosk behavior is a
    // separate device check.
    await expect(button(interview, "Start interview")).toBeVisible();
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
    const editor = interview.getByRole("textbox");
    await editor.fill("const reverse = (text) => [...text].reverse().join('');");
    await editor.press("Escape");
    await editor.press("Tab");
    await expect(editor).not.toBeFocused();
    await button(interview, "Next Question").click();
    await recordFor(interview, 4000);
    await expect(interview.locator("audio")).toHaveAttribute("src", /^blob:/);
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

test("a candidate sees which computer checks could run", async () => {
  const app = await launch();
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

test("a candidate rehearses with local voice playback", async () => {
  const earlierInterviews = await mockState<MockInterview>("interviews");
  const earlierRecordings = await mockState<MockRecording>("recordings");
  const app = await launch();
  try {
    const interview = await throughSetup(app, true);
    await button(interview, "Start interview").click();
    await expect(interview.getByText("Practice", { exact: true })).toBeVisible();
    expect(
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows().some((window) => window.isKiosk()),
      ),
    ).toBe(false);
    await app.evaluate(({ session }) => {
      session.defaultSession.webRequest.onBeforeRequest(
        { urls: ["http://127.0.0.1:4010/*"] },
        (_details, callback) => callback({ cancel: true }),
      );
    });
    await interview.getByText("A. Green").click();
    await button(interview, "Next Question").click();
    await interview.getByRole("textbox").fill("A small app that helps my family plan meals.");
    await button(interview, "Next Question").click();
    await recordFor(interview, 4000);
    const playback = interview.locator("audio");
    await expect(playback).toHaveAttribute("src", /^blob:/);
    await scanAccessibility(interview);
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()
        .find((window) => window.webContents.getURL().endsWith("/interview"))
        ?.webContents.setZoomFactor(2);
    });
    expect(
      await interview.evaluate("document.documentElement.scrollWidth <= window.innerWidth"),
    ).toBe(true);
    await button(interview, "Leave the interview?").focus();
    await interview.keyboard.press("Enter");
    await expect(interview.getByRole("dialog")).toBeVisible();
    await scanAccessibility(interview);
    await interview.keyboard.press("Escape");
    await playback.evaluate((audio) => (audio as unknown as { play: () => Promise<void> }).play());
    await expect
      .poll(() =>
        playback.evaluate((audio) => (audio as unknown as { currentTime: number }).currentTime),
      )
      .toBeGreaterThan(0);
    await button(interview, "Submit Interview").click();
    await interview.getByRole("dialog").getByRole("button", { name: "Submit Interview" }).click();

    await expect(interview.getByText("Practice complete")).toBeVisible({ timeout: 30_000 });
    await expect(interview.getByText("Rehearsal checks")).toBeVisible();
    await expect(interview.getByText("The camera preview worked.")).toBeVisible();
    await expect(interview.getByText(/Your microphone recorded a sample/)).toBeVisible();
    await expect(playback).toHaveCount(0);
    await app.evaluate(({ session }) => {
      session.defaultSession.webRequest.onBeforeRequest(null);
    });
    await button(interview, "Back to dashboard").click();
    await expect(button(await app.firstWindow(), "Take interview")).toBeVisible();
    expect(await mockState<MockInterview>("interviews")).toEqual(earlierInterviews);
    expect(await mockState<MockRecording>("recordings")).toEqual(earlierRecordings);
  } finally {
    await closeApp(app);
  }
});

// The mock's reset code is always 123456; the password is set back to the one the other
// tests sign in with.
test("a candidate resets their password and reviews interview answers", async () => {
  const app = await launch();
  try {
    const page = await app.firstWindow();
    await signedOut(page);
    await page.getByRole("link", { name: "Forgot password?" }).click();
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
  } finally {
    await closeApp(app);
  }
});
