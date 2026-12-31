import { expect, test } from "@playwright/test";
import {
  button,
  closeApp,
  expectAccessible,
  launchWithMedia,
  mockState,
  recordFor,
  throughSetup,
  type MockInterview,
  type MockRecording,
} from "./desktop";

// Practice never locks the machine, so this runs anywhere.
test("a candidate rehearses with local voice playback", async () => {
  const earlierInterviews = await mockState<MockInterview>("interviews");
  const earlierRecordings = await mockState<MockRecording>("recordings");
  const app = await launchWithMedia();
  try {
    const interview = await throughSetup(app, true);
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
    await button(interview, "Next question").click();
    // Longer than the guide asks for: a hint appears, and the answer still goes through.
    await interview.getByRole("textbox").fill("word ".repeat(101));
    await expect(interview.getByText("101 / 100 words")).toBeVisible();
    await expect(interview.getByText("Try to keep it shorter.")).toBeVisible();
    await button(interview, "Next question").click();
    await recordFor(interview, 4000);
    const playback = interview.locator("audio");
    await button(interview, "Record again").click();
    await button(interview, "Stop recording").waitFor();
    await button(interview, "Submit interview").click();
    await expect(interview.getByText("Finish your recording first, then continue.")).toBeVisible();
    await expect(interview.getByRole("alertdialog")).toHaveCount(0);
    await interview.waitForTimeout(4000);
    await button(interview, "Stop recording").click();
    await expect(playback).toHaveAttribute("src", /^blob:/);
    await expectAccessible(interview, "interview");
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()
        .find((window) => window.webContents.getURL().endsWith("/interview"))
        ?.webContents.setZoomFactor(2);
    });
    expect(
      await interview.evaluate("document.documentElement.scrollWidth <= window.innerWidth"),
    ).toBe(true);
    await button(interview, "Leave interview").focus();
    await interview.keyboard.press("Enter");
    await expect(interview.getByRole("alertdialog")).toBeVisible();
    await expect(
      interview.getByRole("alertdialog").getByRole("button", { name: "Stay" }),
    ).toBeFocused();
    await expectAccessible(interview, "leave dialog");
    await interview.keyboard.press("Escape");
    await playback.evaluate((audio) => (audio as unknown as { play: () => Promise<void> }).play());
    await expect
      .poll(() =>
        playback.evaluate((audio) => (audio as unknown as { currentTime: number }).currentTime),
      )
      .toBeGreaterThan(0);
    await button(interview, "Submit interview").click();
    await interview
      .getByRole("alertdialog")
      .getByRole("button", { name: "Submit interview" })
      .click();

    await expect(interview.getByText("Practice complete")).toBeVisible({ timeout: 30_000 });
    await expect(interview.getByRole("list", { name: "Practice checks" })).toBeVisible();
    await expect(interview.getByText("The camera preview worked.")).toBeVisible();
    await expect(interview.getByText(/Your microphone recorded a sample/)).toBeVisible();
    await expect(playback).toHaveCount(0);
    await expectAccessible(interview, "practice complete");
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
