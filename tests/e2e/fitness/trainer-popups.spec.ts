import { test, expect } from "@playwright/test";

test.describe("Fitness Trainer Registration & Login Success Popups Verification", () => {
  const timestamp = Date.now();
  const TEST_TRAINER = {
    firstName: "Pooja",
    middleName: "K",
    lastName: "Verma",
    email: `pooja.trainer.${timestamp}@fightdfear.test`,
    mobile: `9${Math.floor(100000000 + Math.random() * 900000000)}`,
    password: "Password123!",
  };

  test("1, 2, 3: Successful Trainer registration, popup display, and profile redirection", async ({ page }) => {
    await page.goto("http://localhost:3000/fitness/trainer/register");
    await expect(page.getByRole("heading", { name: "Join Coach Studio" })).toBeVisible();

    // Fill registration form
    await page.getByPlaceholder("Rani").fill(TEST_TRAINER.firstName);
    await page.getByPlaceholder("Devi").fill(TEST_TRAINER.middleName);
    await page.getByPlaceholder("Lakshmibai").fill(TEST_TRAINER.lastName);
    await page.getByPlaceholder("coach@fightdfear.com").fill(TEST_TRAINER.email);
    await page.getByPlaceholder("98765 43210").fill(TEST_TRAINER.mobile);
    await page.getByPlaceholder("Min 10 characters").fill(TEST_TRAINER.password);
    await page.getByPlaceholder("Re-enter password").fill(TEST_TRAINER.password);

    await page.getByRole("checkbox").first().check();
    await page.getByRole("checkbox").nth(1).check();

    await page.getByRole("button", { name: /Register as Fitness Trainer/i }).click();

    // Verify OTP page
    await expect(page).toHaveURL(/.*\/fitness\/trainer\/verify-otp.*/);
    await expect(page.getByRole("heading", { name: "Verify Trainer Account" })).toBeVisible();

    // Get dev OTP
    const devOtpText = await page.locator("p.font-mono").textContent();
    expect(devOtpText).toBeTruthy();

    const codeInput = page.locator('input[name="code"]');
    await codeInput.fill(devOtpText!.trim());

    // Submit OTP
    await page.getByRole("button", { name: /Confirm & Proceed to Onboarding/i }).click();

    // Check modal appears (do not redirect immediately)
    const successModal = page.getByRole("dialog");
    await expect(successModal).toBeVisible();
    await expect(page.getByRole("heading", { name: "Registration Successful!" })).toBeVisible();
    await expect(
      page.getByText("Welcome to Coach Studio! Your Fitness Trainer account has been created successfully.")
    ).toBeVisible();
    await expect(
      page.getByText("Complete your professional profile to begin your coaching journey.")
    ).toBeVisible();

    const continueBtn = page.getByRole("button", { name: "Continue to Profile Completion" });
    await expect(continueBtn).toBeVisible();

    // Click Continue to Profile Completion
    await continueBtn.click();

    // Navigates to onboarding
    await expect(page).toHaveURL(/.*\/fitness\/trainer\/profile-completion/);
    await expect(page.getByRole("heading", { name: "Complete Coach Profile" })).toBeVisible();
  });

  test("7: Failed registration must not display a success popup", async ({ page }) => {
    await page.goto("http://localhost:3000/fitness/trainer/register");

    // Attempt to register with the same email as already registered
    await page.getByPlaceholder("Rani").fill(TEST_TRAINER.firstName);
    await page.getByPlaceholder("Devi").fill(TEST_TRAINER.middleName);
    await page.getByPlaceholder("Lakshmibai").fill(TEST_TRAINER.lastName);
    await page.getByPlaceholder("coach@fightdfear.com").fill(TEST_TRAINER.email);
    await page.getByPlaceholder("98765 43210").fill(`9${Math.floor(100000000 + Math.random() * 900000000)}`);
    await page.getByPlaceholder("Min 10 characters").fill(TEST_TRAINER.password);
    await page.getByPlaceholder("Re-enter password").fill(TEST_TRAINER.password);
    await page.getByRole("checkbox").first().check();
    await page.getByRole("checkbox").nth(1).check();

    await page.getByRole("button", { name: /Register as Fitness Trainer/i }).click();

    // Check error toast is displayed and no modal exists
    await expect(page.getByText(/already exists/i)).toBeVisible();
    await expect(page.getByRole("dialog")).not.toBeVisible();
  });

  test("8: Invalid login must not display a success popup", async ({ page }) => {
    await page.context().clearCookies();
    await page.goto("http://localhost:3000/fitness/trainer/login");

    await page.getByPlaceholder(/coach@example.com/).fill(TEST_TRAINER.email);
    await page.getByPlaceholder("Enter your password").fill("WrongPassword999!");
    await page.getByRole("button", { name: /Sign In to Coach Studio/i }).click();

    await expect(page.getByText(/Invalid credentials|Email or password is incorrect/i)).toBeVisible();
    await expect(page.getByRole("dialog")).not.toBeVisible();
  });

  test("4, 5, 6: Status-based login popup & redirection (Incomplete profile)", async ({ page }) => {
    await page.context().clearCookies();
    await page.goto("http://localhost:3000/fitness/trainer/login");

    // Login with newly created trainer (incomplete profile)
    await page.getByPlaceholder(/coach@example.com/).fill(TEST_TRAINER.email);
    await page.getByPlaceholder("Enter your password").fill(TEST_TRAINER.password);
    await page.getByRole("button", { name: /Sign In to Coach Studio/i }).click();

    // Success popup must appear
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible();
    await expect(page.getByRole("heading", { name: "Login Successful!" })).toBeVisible();
    await expect(
      page.getByText("Welcome back to Coach Studio! You have successfully signed in to your account.")
    ).toBeVisible();

    // Primary button for incomplete profile must be "Continue Profile Completion"
    const continueBtn = page.getByRole("button", { name: "Continue Profile Completion" });
    await expect(continueBtn).toBeVisible();

    await continueBtn.click();
    await expect(page).toHaveURL(/.*\/fitness\/trainer\/profile-completion/);
  });

  test("4, 5, 6: Status-based login popup & redirection (Approved trainer)", async ({ page }) => {
    await page.context().clearCookies();
    await page.goto("http://localhost:3000/fitness/trainer/login");

    // Login with seeded approved trainer
    await page.getByPlaceholder(/coach@example.com/).fill("trainer@demo.fightdfear.test");
    await page.getByPlaceholder("Enter your password").fill("DemoPass123!");
    await page.getByRole("button", { name: /Sign In to Coach Studio/i }).click();

    // Success popup must appear
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible();
    await expect(page.getByRole("heading", { name: "Login Successful!" })).toBeVisible();

    // Primary button for approved trainer must be "Continue to Dashboard"
    const continueBtn = page.getByRole("button", { name: "Continue to Dashboard" });
    await expect(continueBtn).toBeVisible();

    await continueBtn.click();
    await expect(page).toHaveURL(/.*\/fitness\/trainer\/dashboard/);
    await expect(page.getByRole("heading", { name: /Coach Studio/i })).toBeVisible();
  });
});
