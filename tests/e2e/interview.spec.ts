import { expect, test } from "@playwright/test";
import {
  button,
  closeApp,
  expectAccessible,
  launchDesktop,
  launchWithMedia,
  mockState,
  playRecording,
  recordFor,
  signIn,
  throughSetup,
  type MockInterview,
  type MockRecording,
} from "./desktop";

// The real interview, which locks the machine while it runs. Practice is in practice.spec.

test("the native sentinel can return a preflight result", async () => {
  test.skip(process.env["PROCTOR_NATIVE_SMOKE"] !== "1", "Run on a native test machine");
  const app = await launchDesktop([], { PROCTOR_FAKE_SCAN: "" });
  try {
    const page = await app.firstWindow();
    await signIn(page);
    await button(page, "Take interview").click();
    await expect(
      page.getByRole("heading", {
        name: /Your computer is ready|to continue$|didn’t finish$/,
      }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(button(page, "Check again")).toBeEnabled();
  } finally {
    await closeApp(app);
  }
});

test("a candidate signs in, completes setup and an interview, and gets a score", async () => {
  const earlierRecordings = new Set(
    (await mockState<MockRecording>("recordings")).map((r) => r.id),
  );
  const earlierInterviews = new Set(
    (await mockState<MockInterview>("interviews")).map((i) => i.sessionId),
  );
  const app = await launchWithMedia();
  try {
    const interview = await throughSetup(app, false);

    // The deterministic suite checks the interview view. Native kiosk behavior is a
    // separate device check.
    await expect(interview.getByText("B. useEffect")).toBeVisible();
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

    await expect(interview.getByText("Recording", { exact: true })).toBeVisible();
    await interview.reload();
    await expect(interview.getByText("Recording", { exact: true })).toBeVisible();

    await interview.getByText("B. useEffect").click();
    await button(interview, "Next question").click();
    await interview.getByRole("textbox").fill("let can be reassigned; const cannot.");
    await button(interview, "Next question").click();
    const editor = interview.getByRole("textbox");
    // Typed, not filled: the editor's own bracket pairing has to keep up with fast keys.
    await editor.click();
    await interview.keyboard.type("const reverse = (text) => [...text].reverse().join('');");
    await expect(editor).toHaveValue("const reverse = (text) => [...text].reverse().join('');");
    await editor.press("Escape");
    await editor.press("Tab");
    await expect(editor).not.toBeFocused();
    await button(interview, "Next question").click();
    await recordFor(interview, 4000);
    await expect(interview.locator("audio")).toHaveAttribute("src", /^blob:/);
    await button(interview, "Submit interview").click();
    await interview
      .getByRole("alertdialog")
      .getByRole("button", { name: "Submit interview" })
      .click();

    await expect(interview.getByText("Interview complete")).toBeVisible({ timeout: 30_000 });
    await expectAccessible(interview, "score");
    // Leaving the score page releases the lockdown; until then the window refuses to close.
    await button(interview, "Back to dashboard").click();
    await expect(button(await app.firstWindow(), "Take interview")).toBeVisible();

    // The backend got every answer, and the whole recording with no chunk missing.
    const interviews = await mockState<MockInterview>("interviews");
    const taken = interviews.filter((each) => !earlierInterviews.has(each.sessionId));
    expect(taken.map((each) => each.roleChoice)).toEqual([{ is_custom_role: false }]);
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
    const recording = (await mockState<MockRecording>("recordings")).find(
      (each) => !earlierRecordings.has(each.id),
    );
    expect(await playRecording(app, recording?.id ?? "", 0)).toEqual({
      width: 1600,
      height: 900,
      light: true,
      sound: 1,
    });
  } finally {
    await closeApp(app);
  }
});

test("a candidate can choose a custom role before starting the interview", async () => {
  const earlier = new Set((await mockState<MockInterview>("interviews")).map((i) => i.sessionId));
  const app = await launchWithMedia();
  try {
    const interview = await throughSetup(app, false, async (setup) => {
      await setup.getByRole("radio", { name: /^A different role/ }).click();
      await setup.getByRole("searchbox", { name: "Job title" }).fill("Developer");
      await button(setup, "Find role").click();
      await setup.getByRole("radio", { name: "Backend Developer" }).click();
      await expect(button(setup, "Continue")).toBeEnabled();
      await expect(setup.getByRole("region", { name: "You’ll be asked about" })).toBeVisible();
      await button(setup, "Continue").click();
    });
    await expect(interview.getByText("B. useEffect")).toBeVisible();
    const created = (await mockState<MockInterview>("interviews")).filter(
      (each) => !earlier.has(each.sessionId),
    );
    expect(created.map((each) => each.roleChoice)).toEqual([
      {
        is_custom_role: true,
        selected_role: ["Backend Developer"],
        manual_skills: ["React", "TypeScript", "Accessibility"],
      },
    ]);
  } finally {
    await closeApp(app);
  }
});

test("an interview page that keeps crashing lets the candidate out", async () => {
  const app = await launchWithMedia();
  try {
    const interview = await throughSetup(app, false);
    await expect(interview.getByText("B. useEffect")).toBeVisible();
    await app.evaluate(({ BrowserWindow }) => {
      const page = BrowserWindow.getAllWindows().find((each) =>
        each.webContents.getURL().endsWith("/interview"),
      )?.webContents;
      page?.on("did-finish-load", () => page.forcefullyCrashRenderer());
      page?.forcefullyCrashRenderer();
    });
    const setup = () => app.windows().find((page) => page.url().endsWith("/dashboard"));
    await expect
      .poll(async () => setup()?.getByRole("button", { name: "Take interview" }).isVisible(), {
        timeout: 30_000,
      })
      .toBe(true);
    expect(app.windows().some((page) => page.url().endsWith("/interview"))).toBe(false);
  } finally {
    await closeApp(app);
  }
});

test("a take cut off by leaving still reaches the server", async () => {
  const earlier = new Set((await mockState<MockInterview>("interviews")).map((i) => i.sessionId));
  const app = await launchWithMedia();
  try {
    const interview = await throughSetup(app, false);
    await interview.getByText("B. useEffect").click();
    await button(interview, "Next question").click();
    for (const answer of ["let can be reassigned.", "return 1;"]) {
      await interview.getByRole("textbox").fill(answer);
      await button(interview, "Next question").click();
    }

    // Shorter than the time between two saves, so only the hand-over at the end can carry it.
    await button(interview, /^Start recording$/i).click();
    await expect(button(interview, /^Stop recording$/i)).toBeVisible();
    await interview.waitForTimeout(2000);
    await button(interview, "Leave interview").click();
    await interview
      .getByRole("alertdialog")
      .getByRole("button", { name: /submit|leave/i })
      .click();
    await expect(button(interview, "Back to dashboard")).toBeVisible({ timeout: 30_000 });

    const taken = (await mockState<MockInterview>("interviews")).filter(
      (each) => !earlier.has(each.sessionId),
    );
    expect(taken.map((each) => each.answers.map((answer) => answer.audio))).toEqual([
      [false, false, false, true],
    ]);
  } finally {
    await closeApp(app);
  }
});
