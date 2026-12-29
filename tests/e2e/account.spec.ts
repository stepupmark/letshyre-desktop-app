import { expect, test } from "@playwright/test";
import { expectAccessible, fromAccountMenu, launchDesktop, signedOut, signIn } from "./desktop";

// The mock's reset code is always 123456; the password is set back to the one the other
// tests sign in with.
test("a candidate resets their password and reviews interview answers", async () => {
  const app = await launchDesktop();
  try {
    const page = await app.firstWindow();
    await signedOut(page);
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page.getByRole("button", { name: "Send code" })).toBeVisible();
    await page.getByLabel("Email", { exact: true }).fill("candidate@example.test");
    await page.getByRole("button", { name: "Send code" }).click();
    await page.getByLabel("6-digit code").fill("111111");
    await expect(page.getByText("That code isn’t right.")).toBeVisible();
    await page.getByLabel("6-digit code").fill("123456");
    await page.getByLabel("New password").fill("Mock-Pass-101");
    await page.getByLabel("Confirm password").fill("Mock-Pass-101");
    await page.getByRole("button", { name: "Save password" }).click();

    await expect(page.getByText("Password changed.")).toBeVisible();
    await expect(page.getByLabel("Email", { exact: true })).toHaveValue("candidate@example.test");
    await page.getByLabel("Password", { exact: true }).fill("Mock-Pass-101");
    await page.getByRole("button", { name: "Sign in" }).click();

    await fromAccountMenu(page, "Scorecards");
    await expect(page.getByText("Earlier interviews")).toBeVisible();
    await page.getByRole("link", { name: "Open scorecard" }).click();
    await expect(page.getByRole("img", { name: /Overall score 74 out of 100/ })).toBeVisible();
    await page.getByRole("button", { name: /^Incorrect/ }).click();
    await expect(page.getByRole("heading", { name: /^Question 2/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Question 1/ })).toBeHidden();
    // The scorecard does not allow correct answers, so none is shown.
    await page.getByRole("button", { name: /^Question 2/ }).click();
    await expect(page.getByText("Your answer", { exact: true })).toBeVisible();
    await expect(page.getByText(/^(Your answer · )?Correct answer$/)).toBeHidden();
    // A spoken answer loads through main and plays from memory.
    await page.getByRole("button", { name: /^All/ }).click();
    await page.getByRole("button", { name: /Spoken/ }).click();
    await page.getByRole("button", { name: "Play your answer" }).click();
    await expect(page.locator("audio")).toHaveAttribute("src", /^blob:/);
  } finally {
    await app.close();
  }
});

test("an unfinished profile keeps the real interview shut but not practice", async () => {
  const app = await launchDesktop();
  try {
    const page = await app.firstWindow();
    await signIn(page, { email: "newcomer@example.test", password: "Mock-Pass-104" });
    await expect(page.getByText("Complete your profile first")).toBeVisible();
    await expect(page.getByRole("button", { name: "Take interview" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Start practice" })).toBeEnabled();
    await page.getByRole("button", { name: "Check again" }).click();
    await expect(
      page.getByText("Your profile still isn’t complete.", { exact: false }),
    ).toBeVisible();
    await expectAccessible(page, "home with an unfinished profile");

    await fromAccountMenu(page, "Profile");
    await expect(page.getByRole("heading", { name: "Complete your profile first" })).toBeVisible();
    await expectAccessible(page, "profile with an unfinished profile");
  } finally {
    await app.close();
  }
});
