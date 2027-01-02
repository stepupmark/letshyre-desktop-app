import { expect, test, type ElectronApplication, type Page } from "@playwright/test";
import type { InterviewView } from "@shared/interview/interview-machine";
import {
  axeViolations,
  button,
  closeApp,
  launchDesktop,
  launchWithMedia,
  pluggedIn,
  capturePhoto,
  fromAccountMenu,
  recordFor,
  signedOut,
  setFacesMatch,
  signIn,
  toPhotoCheck,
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
    timeout: 20_000,
    mask: [
      page.locator("video:visible"),
      page.getByRole("meter"),
      page.getByRole("timer"),
      page.getByRole("img", { name: "Live capture" }),
      page.getByText(/^Counts again in/),
    ],
  });

const FLOW_SIZES = [
  { name: "960", width: 960, height: 640 },
  { name: "1280", width: 1280, height: 800 },
] as const;

const shotFlow = async (page: Page, name: string) => {
  // Left where the last click was, the mouse would show one control as hovered.
  await page.mouse.move(0, 0);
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

const live: InterviewView = {
  phase: "active",
  question: {
    kind: "code",
    type: "CODING",
    text: "Write a function that returns the **first repeated** word in a sentence, or `null`.",
    options: [],
    codeSnippet: 'firstRepeated("the cat saw the dog"); // "the"',
  },
  questionNumber: 3,
  totalQuestions: 10,
  remainingMs: 41 * 60_000,
  clockRunning: true,
  signInNeeded: false,
  strikes: 1,
  maxStrikes: 3,
  disconnects: 0,
  connection: { state: "online" },
  warning: null,
  reason: null,
  endReason: null,
  scorecard: null,
  startFailure: null,
  draft: "const firstRepeated = (text) => {\n  const seen = new Set();\n};",
  practice: false,
  pendingOnDisk: null,
  submissionRefused: false,
  canRetrySubmission: true,
};

const strike = (count: number): InterviewView["warning"] => ({
  kind: "strike",
  code: "focus_lost",
  count,
  of: 3,
  apps: ["Slack"],
  app: null,
  stillDetected: true,
});

const answered = (type: string, is_correct: boolean | null) => ({
  question_number: null,
  type,
  question_text: "What does `useEffect` synchronise with?",
  answer_provided: "An external system",
  correct_answer: "",
  code_snippet: "",
  is_correct,
  audio_file_provided: false,
});

// States a real interview reaches only by locking the machine or breaking a rule.
// Nothing on a question may move by itself.
const isStill = async (page: Page) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(() => page.evaluate("document.getAnimations().length")).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
};

const SENT_STATES: { name: string; ready: string; view: Partial<InterviewView> }[] = [
  { name: "code", ready: "first repeated", view: {} },
  {
    name: "code-options",
    ready: "What does this print?",
    view: {
      question: {
        kind: "code",
        type: "PSEUDOCODE_MCQ",
        text: "What does this print?",
        options: ["1 2 3", "3 2 1", "3 2", "Nothing"],
        codeSnippet: "n = 3\nwhile n > 0:\n    print(n)\n    n = n - 1",
      },
      draft: "",
    },
  },
  {
    name: "sending",
    // Shown at the same moment as the moving line.
    ready: "paused",
    view: {
      questionNumber: 4,
      phase: "answering",
      clockRunning: false,
      question: {
        kind: "mcq",
        type: "MCQ",
        text: "Which hook runs after the browser has painted?",
        options: ["useLayoutEffect", "useEffect", "useInsertionEffect", "useMemo"],
        codeSnippet: null,
      },
      draft: "useEffect",
    },
  },
  { name: "strike", ready: "Slack", view: { warning: strike(1) } },
  { name: "last-strike", ready: "Slack", view: { strikes: 2, warning: strike(2) } },
  { name: "app-closed", ready: "Slack", view: { warning: { kind: "appClosed", apps: ["Slack"] } } },
  {
    name: "app-open",
    ready: "Close Slack",
    view: {
      warning: {
        kind: "strike",
        code: "blocked_app",
        count: 1,
        of: 3,
        apps: ["Slack"],
        app: "open",
        stillDetected: true,
      },
    },
  },
  {
    name: "submit-failed",
    ready: "Try again",
    view: { phase: "autoSubmitFailed", question: null, strikes: 3, reason: "violation_limit" },
  },
  {
    name: "score",
    ready: "At a glance",
    view: {
      phase: "ended",
      question: null,
      endReason: "completed",
      scorecard: {
        overall_score: 74,
        comm_metrics: {
          clarity: 82,
          confidence: 64,
          relevance: 78,
          depth_of_thought: 58,
          key_concept_coverage: 71,
        },
        strengths: ["Clear explanations"],
        areas_for_improvement: ["Name the trade-offs"],
        recommendations: [],
        question_breakdown: [
          answered("MCQ", true),
          answered("MCQ", false),
          answered("TYPING", null),
        ],
      },
    },
  },
];

const sendView = (app: ElectronApplication, view: InterviewView) =>
  app.evaluate(({ BrowserWindow }, payload) => {
    BrowserWindow.getAllWindows()
      .find((window) => window.webContents.getURL().endsWith("/interview"))
      ?.webContents.send("ipc.event", "interview.changed", payload);
  }, view);

const setFakeScan = (app: ElectronApplication, mode: "clean" | "dirty") =>
  app.evaluate((_electron, value) => {
    process.env["PROCTOR_FAKE_SCAN"] = value;
  }, mode);

test("the signed-in pages keep their layout at each screen size", async () => {
  test.setTimeout(240_000);
  const app = await launchDesktop();
  try {
    const page = await app.firstWindow();
    // Still frames: no entrances, counting or page changes to catch half way.
    await page.emulateMedia({ reducedMotion: "reduce" });
    const email = await signedOut(page);
    // The latest interview says how long ago it was.
    await page.clock.setFixedTime("2026-12-01T12:00:00Z");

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

      await fromAccountMenu(page, "Scorecards");
      await expect(page.getByText("Earlier interviews")).toBeVisible();
      if (size.pages === "all") await shot(page, `score-cards-${size.name}`);

      await page.getByRole("link", { name: "Open scorecard" }).click();
      await expect(page.getByRole("heading", { name: "Answers", exact: true })).toBeVisible();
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

// Practice always accepts the photo, so this starts a real attempt and stops before the rules.
test("a photo that does not match keeps its layout", async () => {
  const app = await launchWithMedia();
  try {
    const setup = await app.firstWindow();
    await setup.emulateMedia({ reducedMotion: "reduce" });
    await setFacesMatch(false);
    await toPhotoCheck(setup, false);
    await expect(button(setup, "Retake photo")).toBeEnabled();
    await shotFlow(setup, "setup-photo-mismatch");
  } finally {
    await setFacesMatch(true);
    await closeApp(app);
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
    await button(setup, "Start practice").click();

    await expect(setup.getByRole("heading", { name: "Your computer is ready" })).toBeVisible({
      timeout: 30_000,
    });
    await shotFlow(setup, "setup-security");
    await fitsDoubleText(app, setup);
    await setFakeScan(app, "dirty");
    await button(setup, "Check again").click();
    await expect(button(setup, "Continue")).toBeDisabled();
    await expect(setup.getByRole("heading", { name: /to continue$/ })).toBeVisible();
    await shotFlow(setup, "setup-security-blocked");
    await setFakeScan(app, "clean");
    await button(setup, "Check again").click();
    await expect(setup.getByRole("heading", { name: "Your computer is ready" })).toBeVisible();
    await button(setup, "Continue").click();

    const granted = setup.getByText("All 3 allowed");
    const allow = button(setup, "Allow camera and microphone");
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
    await button(setup, "Continue").click();

    await expect(button(setup, "Capture photo")).toBeEnabled();
    await shotFlow(setup, "setup-photo");
    await fitsDoubleText(app, setup);
    await capturePhoto(setup);
    await button(setup, "Continue").click();
    await button(setup, "Continue").click();

    await expect(setup.getByText("Accessibility", { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await shotFlow(setup, "setup-role");
    await fitsDoubleText(app, setup);
    await setup.getByRole("radio", { name: /^A different role/ }).click();
    await setup.getByRole("searchbox", { name: "Job title" }).fill("Developer");
    await button(setup, "Find role").click();
    await expect(setup.getByRole("region", { name: "You’ll be asked about" })).toBeVisible();
    await shotFlow(setup, "setup-role-search");
    await setup.getByRole("radio", { name: /^Frontend Engineer/ }).click();
    await button(setup, "Continue").click();

    await expect(setup.getByRole("heading", { name: "Interview rules" })).toBeVisible();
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
    await isStill(interview);
    await interview.getByText("A. Green").click();
    await button(interview, "Next question").click();

    await expect(interview.getByRole("textbox")).toBeVisible();
    await shotFlow(interview, "interview-text");
    await isStill(interview);
    await interview.getByRole("textbox").fill("A small app that helps my family plan meals.");
    await button(interview, "Next question").click();

    await expect(button(interview, /^Start recording$/i)).toBeVisible();
    await shotFlow(interview, "interview-voice");
    await isStill(interview);

    await button(interview, "Leave interview").click();
    await expect(interview.getByRole("alertdialog")).toBeVisible();
    await shotFlow(interview, "interview-leave");
    await interview.keyboard.press("Escape");

    await recordFor(interview, 3000);
    await button(interview, "Submit interview").click();
    await interview
      .getByRole("alertdialog")
      .getByRole("button", { name: "Submit interview" })
      .click();
    await expect(interview.getByText("Practice complete")).toBeVisible({ timeout: 30_000 });
    await shotFlow(interview, "interview-practice-complete");

    for (const state of SENT_STATES) {
      await sendView(app, { ...live, ...state.view });
      await expect(interview.getByText(state.ready).first()).toBeVisible();
      // Main has no such question, so its draft can't be saved; until that shows, "Saved" does.
      if (!state.view.phase) {
        await expect(interview.getByText("we couldn’t save a copy")).toBeVisible();
      }
      // Masks sit above everything, so a masked camera would cover the warning.
      await interview
        .locator("video")
        .evaluateAll((all) => all.forEach((video) => (video.style.visibility = "hidden")));
      await shotFlow(interview, `interview-${state.name}`);
      expect.soft(await axeViolations(interview, state.name)).toEqual([]);
    }
  } finally {
    await closeApp(app);
  }
});
