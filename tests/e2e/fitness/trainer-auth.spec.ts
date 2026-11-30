import { test, expect } from "@playwright/test";

test.describe("Fight D Fear — Fitness Trainer Auth & Lifecycle (Visible Chrome)", () => {
  // Shared trainer account created in test 3 and reused in 4, 5, 6
  const TEST_ID = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const SHARED_TRAINER = {
    firstName: "Aaradhya",
    middleName: "Devi",
    lastName: "Kaur",
    email: `trainer.coach.${TEST_ID}@fightdfear.test`,
    mobile: `9${Math.floor(100000000 + Math.random() * 900000000)}`,
    password: "FitnessPassword123",
  };

  test("1. Homepage to Become a Partner to Fitness & Wellness selection", async ({ page }) => {
    // 1. Homepage navigation
    await page.goto("http://localhost:3000/");
    await expect(page).toHaveTitle(/Fight D Fear/i);

    // 2. Click Join as Partner / Apply to Partner Network
    const partnerLink = page.getByRole("link", { name: /Join as Partner|Apply to Partner Network|Partner with us/i }).first();
    await partnerLink.click();
    await expect(page).toHaveURL(/.*\/partner/);

    // 3. Verify Fitness & Wellness partner card
    const fitnessHeading = page.getByRole("heading", { name: "Fitness & Wellness" });
    await expect(fitnessHeading).toBeVisible();

    // 4. Click Register as Fitness Trainer
    const registerBtn = page.getByRole("link", { name: /Register as Fitness Trainer/i });
    await expect(registerBtn).toBeVisible();
    await registerBtn.click();
    await expect(page).toHaveURL(/.*\/fitness\/trainer\/register/);

    // Verify Heading & description
    await expect(page.getByRole("heading", { name: "Join Coach Studio" })).toBeVisible();
    await expect(page.getByText("Start your professional fitness coaching journey with Fight D Fear.")).toBeVisible();
  });

  test("2. Form Validations: Empty, invalid name, invalid phone, weak password, unaccepted terms", async ({ page }) => {
    await page.goto("http://localhost:3000/fitness/trainer/register");

    // Click submit empty
    const submitBtn = page.getByRole("button", { name: /Register as Fitness Trainer/i });
    await submitBtn.click();

    // Fill invalid numeric name
    const firstNameInput = page.getByPlaceholder("Rani");
    await firstNameInput.fill("12345");
    await firstNameInput.blur();
    await expect(page.getByText("Enter a valid first name.")).toBeVisible();

    // Test legitimate Unicode name
    await firstNameInput.fill("Aaradhya-Renée");
    await firstNameInput.blur();
    await expect(page.getByText("Enter a valid first name.")).not.toBeVisible();

    // Test Invalid Email
    const emailInput = page.getByPlaceholder("coach@fightdfear.com");
    await emailInput.fill("invalid-email");
    await emailInput.blur();
    await expect(page.getByText("Please provide a valid email address.")).toBeVisible();

    // Test Invalid Phone
    const phoneInput = page.getByPlaceholder("98765 43210");
    await phoneInput.fill("12345"); // invalid length & format
    await phoneInput.blur();
    await expect(page.getByText(/Enter a valid 10-digit Indian mobile number/i)).toBeVisible();

    // Test Weak Password
    const passwordInput = page.getByPlaceholder("Min 10 characters");
    await passwordInput.fill("short");
    await passwordInput.blur();
    await expect(page.getByText("10 to 72 characters")).not.toHaveClass(/text-emerald-700/);

    // Test Password Mismatch
    await passwordInput.fill("FitnessPassword123");
    const confirmInput = page.getByPlaceholder("Re-enter password");
    await confirmInput.fill("DifferentPassword123");
    await confirmInput.blur();
    await expect(page.getByText("Passwords do not match")).toBeVisible();
  });

  test("3. Complete Successful Registration, OTP delivery, Verification, and Profile Redirection", async ({ page }) => {
    await page.goto("http://localhost:3000/fitness/trainer/register");

    // Fill valid registration fields
    await page.getByPlaceholder("Rani").fill(SHARED_TRAINER.firstName);
    await page.getByPlaceholder("Devi").fill(SHARED_TRAINER.middleName);
    await page.getByPlaceholder("Lakshmibai").fill(SHARED_TRAINER.lastName);
    await page.getByPlaceholder("coach@fightdfear.com").fill(SHARED_TRAINER.email);
    await page.getByPlaceholder("98765 43210").fill(SHARED_TRAINER.mobile);
    await page.getByPlaceholder("Min 10 characters").fill(SHARED_TRAINER.password);
    await page.getByPlaceholder("Re-enter password").fill(SHARED_TRAINER.password);

    // Accept Terms & Privacy
    await page.getByRole("checkbox").first().check();
    await page.getByRole("checkbox").nth(1).check();

    // Submit Registration
    await page.getByRole("button", { name: /Register as Fitness Trainer/i }).click();

    // Wait for redirect to /fitness/trainer/verify-otp
    await expect(page).toHaveURL(/.*\/fitness\/trainer\/verify-otp.*/);
    await expect(page.getByRole("heading", { name: "Verify Trainer Account" })).toBeVisible();

    // Check dev OTP banner and fill
    const devOtpText = await page.locator("p.font-mono").textContent();
    expect(devOtpText).toBeTruthy();

    // Test invalid OTP first
    const codeInput = page.locator('input[name="code"]');
    await codeInput.fill("000000");
    await page.getByRole("button", { name: /Confirm & Proceed to Onboarding/i }).click();
    await expect(page.getByText(/Invalid verification code|invalid or expired/i)).toBeVisible();

    // Fill legitimate OTP code
    await codeInput.fill(devOtpText!.trim());
    await page.getByRole("button", { name: /Confirm & Proceed to Onboarding/i }).click();

    // Redirects to profile-completion
    await expect(page).toHaveURL(/.*\/fitness\/trainer\/profile-completion/);
    await expect(page.getByRole("heading", { name: "Complete Coach Profile" })).toBeVisible();
  });

  test("4. Duplicate registration rejection", async ({ page }) => {
    await page.goto("http://localhost:3000/fitness/trainer/register");

    await page.getByPlaceholder("Rani").fill(SHARED_TRAINER.firstName);
    await page.getByPlaceholder("Lakshmibai").fill(SHARED_TRAINER.lastName);
    await page.getByPlaceholder("coach@fightdfear.com").fill(SHARED_TRAINER.email);
    await page.getByPlaceholder("98765 43210").fill(SHARED_TRAINER.mobile);
    await page.getByPlaceholder("Min 10 characters").fill(SHARED_TRAINER.password);
    await page.getByPlaceholder("Re-enter password").fill(SHARED_TRAINER.password);
    await page.getByRole("checkbox").first().check();
    await page.getByRole("checkbox").nth(1).check();

    await page.getByRole("button", { name: /Register as Fitness Trainer/i }).click();
    await expect(page.getByText(/already exists/i)).toBeVisible();
  });

  test("5. Trainer Login, Invalid Credential Feedback, and Status-based Navigation", async ({ page }) => {
    // Clear cookies/logout
    await page.context().clearCookies();

    await page.goto("http://localhost:3000/fitness/trainer/login");
    await expect(page.getByRole("heading", { name: "Welcome to Coach Studio" })).toBeVisible();

    // Invalid login attempt
    await page.getByPlaceholder(/coach@example.com/).fill(SHARED_TRAINER.email);
    await page.getByPlaceholder("Enter your password").fill("WrongPassword999");
    await page.getByRole("button", { name: /Sign In to Coach Studio/i }).click();
    await expect(page.getByText(/Invalid credentials|Email or password is incorrect/i)).toBeVisible();

    // Valid login with email
    await page.getByPlaceholder("Enter your password").fill(SHARED_TRAINER.password);
    await page.getByRole("button", { name: /Sign In to Coach Studio/i }).click();

    // Since profile is incomplete, it should land on profile-completion or verification-status
    await expect(page).toHaveURL(/.*\/fitness\/trainer\/(profile-completion|verification-status)/);

    // Verify unauthorized access protection: Navigating to /fitness/trainer/dashboard without approval should redirect
    await page.goto("http://localhost:3000/fitness/trainer/dashboard");
    await expect(page).toHaveURL(/.*\/fitness\/trainer\/verification-status/);
    await expect(page.getByRole("heading", { name: "Verification & Accreditation Status" })).toBeVisible();
  });

  test("6. Forgot Password and Reset Password Flow", async ({ page }) => {
    await page.context().clearCookies();

    // 1. Go to forgot password
    await page.goto("http://localhost:3000/fitness/trainer/forgot-password");
    await expect(page.getByRole("heading", { name: "Reset Trainer Password" })).toBeVisible();

    await page.getByPlaceholder("trainer@example.com").fill(SHARED_TRAINER.email);
    await page.getByRole("button", { name: /Send Reset Link/i }).click();

    // 2. Expect Dev reset link
    const resetLinkLocator = page.locator('a[href*="fitness/trainer/reset-password"]');
    await expect(resetLinkLocator).toBeVisible();
    const resetUrl = await resetLinkLocator.getAttribute("href");
    expect(resetUrl).toBeTruthy();

    // 3. Navigate to reset password page
    const targetUrl = resetUrl!.startsWith("http") ? resetUrl! : `http://localhost:3000${resetUrl}`;
    await page.goto(targetUrl);
    await expect(page.getByRole("heading", { name: "Set New Password" })).toBeVisible();

    // 4. Enter new password
    const NEW_PASSWORD = "NewFitnessPassword456";
    await page.getByPlaceholder("Minimum 10 characters").fill(NEW_PASSWORD);
    await page.getByPlaceholder("Re-enter new password").fill(NEW_PASSWORD);
    await page.getByRole("button", { name: /Save New Password/i }).click();

    // 5. Expect redirect to login
    await expect(page).toHaveURL(/.*\/fitness\/trainer\/login/);

    // 6. Login with new password
    await page.getByPlaceholder(/coach@example.com/).fill(SHARED_TRAINER.email);
    await page.getByPlaceholder("Enter your password").fill(NEW_PASSWORD);
    await page.getByRole("button", { name: /Sign In to Coach Studio/i }).click();

    await expect(page).toHaveURL(/.*\/fitness\/trainer\/(profile-completion|verification-status)/);
  });
});
