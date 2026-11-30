import { test, expect } from "@playwright/test";
import { prisma } from "../../../src/server/database/prisma";

const SCREENSHOT_DIR = "artifacts/fitness-phase-01";

test.describe.serial("Fight D Fear — Fitness & Wellness Phase 01 Mandatory Acceptance Suite", () => {
  let TRAINER: {
    firstName: string;
    middleName: string;
    lastName: string;
    email: string;
    mobile: string;
    password: string;
    newPassword: string;
  };

  test.beforeAll(() => {
    const RUN_ID = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    TRAINER = {
      firstName: "Priya",
      middleName: "Kumari",
      lastName: "Sharma",
      email: `priya.trainer.${RUN_ID}@fightdfear.test`,
      mobile: `9${Math.floor(100000000 + Math.random() * 900000000)}`,
      password: "FitnessPassword123",
      newPassword: "UpdatedFitnessPassword456",
    };
  });

  test("FIT-01-01 — Homepage to Partner selection navigation", async ({ page }) => {
    // Desktop navigation
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("http://localhost:3000/");
    await expect(page).toHaveTitle(/Fight D Fear/i);

    const partnerLink = page.getByRole("link", { name: /Join as Partner|Apply to Partner Network|Partner with us/i }).first();
    await expect(partnerLink).toBeVisible();
    await partnerLink.click();
    await expect(page).toHaveURL("http://localhost:3000/partner");
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-01-partner-desktop.png`, fullPage: true });

    // Test browser Back & Forward
    await page.goBack();
    await expect(page).toHaveURL("http://localhost:3000/");
    await page.goForward();
    await expect(page).toHaveURL("http://localhost:3000/partner");

    // Mobile navigation
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("http://localhost:3000/");
    const mobilePartnerLink = page.getByRole("link", { name: /Join as Partner|Apply to Partner Network|Partner with us/i }).first();
    await expect(mobilePartnerLink).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-01-partner-mobile.png` });
  });

  test("FIT-01-02 — Fitness & Wellness partner selection", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("http://localhost:3000/partner");

    // Locate Fitness & Wellness card
    const cardHeading = page.getByRole("heading", { name: "Fitness & Wellness" });
    await expect(cardHeading).toBeVisible();
    const cardDesc = page.getByText("Offer professional training, fitness coaching and wellness services.");
    await expect(cardDesc).toBeVisible();

    // Verify other categories are unaffected
    await expect(page.getByRole("heading", { name: "Women Doctors" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Women Lawyers" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Women Events" })).toBeVisible();

    const registerBtn = page.getByRole("link", { name: /Register as Fitness Trainer/i });
    await expect(registerBtn).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-02-partner-card.png` });

    await registerBtn.click();
    await expect(page).toHaveURL("http://localhost:3000/fitness/trainer/register");
    await expect(page.getByRole("heading", { name: "Join Coach Studio" })).toBeVisible();
  });

  test("FIT-01-03 — Premium Trainer registration UI", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("http://localhost:3000/fitness/trainer/register");

    // Check Official Fight D Fear Logo
    await expect(page.locator('img[alt*="Brand Logo"]').first()).toBeVisible();
    // Check Coach Studio branding badge
    await expect(page.getByText("FIGHT D FEAR · FITNESS & WELLNESS")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Join Coach Studio" })).toBeVisible();
    await expect(page.getByText("Start your professional fitness coaching journey with Fight D Fear.")).toBeVisible();

    // Check mandatory asterisks
    await expect(page.locator("label:has-text('First Name') span.text-rose-500")).toBeVisible();
    await expect(page.locator("label:has-text('Last Name') span.text-rose-500")).toBeVisible();
    await expect(page.locator("label:has-text('Email Address') span.text-rose-500")).toBeVisible();
    await expect(page.locator("label:has-text('Mobile Number') span.text-rose-500")).toBeVisible();
    await expect(page.locator("label:has-text('Password') span.text-rose-500").first()).toBeVisible();
    await expect(page.locator("label:has-text('Confirm Password') span.text-rose-500")).toBeVisible();

    // Password visibility toggle
    const pwdInput = page.getByPlaceholder("Min 10 characters");
    await pwdInput.fill("SecretTest123");
    await expect(pwdInput).toHaveAttribute("type", "password");
    await page.locator('[data-testid="toggle-password-btn"]').click();
    await expect(pwdInput).toHaveAttribute("type", "text");
    await page.locator('[data-testid="toggle-password-btn"]').click();
    await expect(pwdInput).toHaveAttribute("type", "password");

    // Existing account link
    const loginLink = page.getByRole("link", { name: /Sign In to Coach Studio →/i });
    await expect(loginLink).toBeVisible();
    await expect(loginLink).toHaveAttribute("href", "/fitness/trainer/login");

    // Terms and Privacy links
    await expect(page.getByRole("link", { name: "Terms & Conditions" })).toHaveAttribute("href", "/terms");
    await expect(page.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");

    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-03-premium-ui.png`, fullPage: true });
  });

  test("FIT-01-04 — All mandatory registration fields (Field-level isolation test)", async ({ page }) => {
    await page.goto("http://localhost:3000/fitness/trainer/register");

    // Leaving First Name blank
    await page.getByPlaceholder("Lakshmibai").fill("Sharma");
    await page.getByPlaceholder("coach@fightdfear.com").fill("test@fightdfear.test");
    await page.getByPlaceholder("98765 43210").fill("9876543210");
    await page.getByPlaceholder("Min 10 characters").fill("Password123");
    await page.getByPlaceholder("Re-enter password").fill("Password123");
    await page.getByRole("checkbox").first().check();
    await page.getByRole("checkbox").nth(1).check();

    // Submit
    await page.getByRole("button", { name: /Register as Fitness Trainer/i }).click();
    await expect(page).toHaveURL("http://localhost:3000/fitness/trainer/register");
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-04-missing-firstname.png` });

    // Ensure professional onboarding info (like bank details, certifications) is NOT collected on registration
    await expect(page.getByText(/Bank Account/i)).not.toBeVisible();
    await expect(page.getByText(/IFSC/i)).not.toBeVisible();
  });

  test("FIT-01-05 — Unicode name validation", async ({ page }) => {
    await page.goto("http://localhost:3000/fitness/trainer/register");
    const firstName = page.getByPlaceholder("Rani");

    // Legitimate Unicode names
    const validNames = ["Priya Sharma", "Anne-Marie", "Mary D'Souza", "ಶ್ರೀಲಕ್ಷ್ಮಿ", "प्रिया शर्मा", "A. Lakshmi", "José", "Li"];
    for (const name of validNames) {
      await firstName.fill(name);
      await firstName.blur();
      await expect(page.getByText("Enter a valid first name.")).not.toBeVisible();
    }

    // Invalid values
    const invalidNames = ["123456", "@#$%", "   "];
    for (const inv of invalidNames) {
      await firstName.fill(inv);
      await firstName.blur();
      await expect(page.getByText("Enter a valid first name.")).toBeVisible();
    }
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-05-unicode-validation.png` });
  });

  test("FIT-01-06 — Email validation", async ({ page }) => {
    await page.goto("http://localhost:3000/fitness/trainer/register");
    const email = page.getByPlaceholder("coach@fightdfear.com");

    // Invalid emails
    await email.fill("notanemail");
    await email.blur();
    await expect(page.getByText("Please provide a valid email address.")).toBeVisible();

    await email.fill("missingat.com");
    await email.blur();
    await expect(page.getByText("Please provide a valid email address.")).toBeVisible();

    // Valid email
    await email.fill("VALID.COACH@FightDFear.com");
    await email.blur();
    await expect(page.getByText("Please provide a valid email address.")).not.toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-06-email-validation.png` });
  });

  test("FIT-01-07 — Mobile number validation", async ({ page }) => {
    await page.goto("http://localhost:3000/fitness/trainer/register");
    const phone = page.getByPlaceholder("98765 43210");

    // Invalid: letters, short, wrong start
    await phone.fill("abcdefghij");
    await phone.blur();
    await expect(page.getByText(/Enter a valid 10-digit Indian mobile number/i)).toBeVisible();

    await phone.fill("12345");
    await phone.blur();
    await expect(page.getByText(/Enter a valid 10-digit Indian mobile number/i)).toBeVisible();

    await phone.fill("5555555555"); // Indian numbers start with 6,7,8,9
    await phone.blur();
    await expect(page.getByText(/Enter a valid 10-digit Indian mobile number/i)).toBeVisible();

    // Valid Indian phone
    await phone.fill("9876543210");
    await phone.blur();
    await expect(page.getByText(/Enter a valid 10-digit Indian mobile number/i)).not.toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-07-mobile-validation.png` });
  });

  test("FIT-01-08 — Password validation", async ({ page }) => {
    await page.goto("http://localhost:3000/fitness/trainer/register");
    const pwd = page.getByPlaceholder("Min 10 characters");

    // Too short
    await pwd.fill("Weak1");
    await pwd.blur();
    await expect(page.locator('[data-testid="req-length"]')).not.toHaveClass(/text-emerald-700/);

    // Missing number
    await pwd.fill("WeakPasswordOnly");
    await pwd.blur();
    await expect(page.locator('[data-testid="req-number"]')).not.toHaveClass(/text-emerald-700/);

    // Full valid password
    await pwd.fill("StrongPass123");
    await pwd.blur();
    await expect(page.locator('[data-testid="req-length"]')).toHaveClass(/text-emerald-700/);
    await expect(page.locator('[data-testid="req-upper"]')).toHaveClass(/text-emerald-700/);
    await expect(page.locator('[data-testid="req-lower"]')).toHaveClass(/text-emerald-700/);
    await expect(page.locator('[data-testid="req-number"]')).toHaveClass(/text-emerald-700/);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-08-password-validation.png` });
  });

  test("FIT-01-09 — Confirm Password validation", async ({ page }) => {
    await page.goto("http://localhost:3000/fitness/trainer/register");
    const pwd = page.getByPlaceholder("Min 10 characters");
    const confirm = page.getByPlaceholder("Re-enter password");

    await pwd.fill("StrongPass123");
    await confirm.fill("DifferentPass123");
    await confirm.blur();
    await expect(page.getByText("Passwords do not match")).toBeVisible();

    await confirm.fill("StrongPass123");
    await confirm.blur();
    await expect(page.getByText("Passwords match")).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-09-confirm-password.png` });
  });

  test("FIT-01-10 — Terms and Privacy Policy validation", async ({ page }) => {
    await page.goto("http://localhost:3000/fitness/trainer/register");
    const terms = page.getByRole("checkbox").first();
    const privacy = page.getByRole("checkbox").nth(1);

    // Initially unchecked
    await expect(terms).not.toBeChecked();
    await expect(privacy).not.toBeChecked();

    // Check terms only
    await terms.check();
    await expect(terms).toBeChecked();
    await expect(privacy).not.toBeChecked();

    // Check privacy
    await privacy.check();
    await expect(privacy).toBeChecked();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-10-terms-privacy.png` });
  });

  test("FIT-01-11 — Duplicate account handling (Pre-test check)", async ({ page }) => {
    // Attempt registration with existing doctor/member email
    await page.goto("http://localhost:3000/fitness/trainer/register");
    await page.getByPlaceholder("Rani").fill("Priya");
    await page.getByPlaceholder("Lakshmibai").fill("Sharma");
    await page.getByPlaceholder("coach@fightdfear.com").fill("doctor@demo.fightdfear.test");
    await page.getByPlaceholder("98765 43210").fill("9876543299");
    await page.getByPlaceholder("Min 10 characters").fill("FitnessPassword123");
    await page.getByPlaceholder("Re-enter password").fill("FitnessPassword123");
    await page.getByRole("checkbox").first().check();
    await page.getByRole("checkbox").nth(1).check();

    await page.getByRole("button", { name: /Register as Fitness Trainer/i }).click();
    await expect(page.getByText(/An account with this email already exists/i)).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-11-duplicate-rejected.png` });
  });

  test("FIT-01-12 & FIT-01-13 & FIT-01-14 & FIT-01-15 & FIT-01-16 & FIT-01-17 — Fresh Trainer Registration, OTP, DB Persistence, and Onboarding Redirection", async ({ page }) => {
    await page.goto("http://localhost:3000/fitness/trainer/register");

    await page.getByPlaceholder("Rani").fill(TRAINER.firstName);
    await page.getByPlaceholder("Devi").fill(TRAINER.middleName);
    await page.getByPlaceholder("Lakshmibai").fill(TRAINER.lastName);
    await page.getByPlaceholder("coach@fightdfear.com").fill(TRAINER.email);
    await page.getByPlaceholder("98765 43210").fill(TRAINER.mobile);
    await page.getByPlaceholder("Min 10 characters").fill(TRAINER.password);
    await page.getByPlaceholder("Re-enter password").fill(TRAINER.password);
    await page.getByRole("checkbox").first().check();
    await page.getByRole("checkbox").nth(1).check();

    // Register action
    await page.getByRole("button", { name: /Register as Fitness Trainer/i }).click();

    // Redirection to verify-otp
    await expect(page).toHaveURL(/.*\/fitness\/trainer\/verify-otp.*/);
    await expect(page.getByRole("heading", { name: "Verify Trainer Account" })).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-12-otp-screen.png` });

    // Wait for dev OTP banner and grab the text
    const devOtpLocator = page.locator("p.font-mono");
    await expect(devOtpLocator).toBeVisible();
    const devOtpText = await devOtpLocator.textContent();
    expect(devOtpText).toBeTruthy();
    const validOtp = devOtpText!.trim();

    // Test Invalid OTP
    const codeInput = page.locator('input[name="code"]');
    await codeInput.fill("111111");
    await page.getByRole("button", { name: /Confirm & Proceed to Onboarding/i }).click();
    await expect(page.getByText(/Invalid verification code|invalid or expired/i)).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-12-invalid-otp.png` });

    // Test Resend cooldown visibility
    const resendBtn = page.getByRole("button", { name: /Resend code/i });
    await expect(resendBtn).toBeVisible();

    // Fill legitimate OTP code and submit
    await codeInput.fill(validOtp);
    await Promise.all([
      page.waitForURL(/.*\/fitness\/trainer\/profile-completion/, { timeout: 15000 }),
      page.getByRole("button", { name: /Confirm & Proceed to Onboarding/i }).click(),
    ]);

    // FIT-01-17: Professional onboarding redirection
    await expect(page.getByRole("heading", { name: "Complete Coach Profile" })).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-14-onboarding-redirection.png` });

    // FIT-01-15 & FIT-01-16: PostgreSQL Persistence Verification
    const createdUser = await prisma.user.findUnique({
      where: { email: TRAINER.email.toLowerCase() },
      include: { verificationRequests: true },
    });
    expect(createdUser).toBeTruthy();
    expect(createdUser?.role).toBe("FITNESS_TRAINER");
    expect(createdUser?.emailVerified).toBe(true);
    expect(createdUser?.phone).toBe(`+91${TRAINER.mobile}`);
    expect(createdUser?.status).toBe("PENDING_VERIFICATION");
    expect(createdUser?.verificationRequests.some((v) => v.module === "FITNESS")).toBe(true);
  });

  test("FIT-01-18 — Premium Trainer login UI", async ({ page }) => {
    await page.context().clearCookies();
    await page.goto("http://localhost:3000/fitness/trainer/login");

    await expect(page.getByRole("heading", { name: "Welcome to Coach Studio" })).toBeVisible();
    await expect(page.getByText("Sign in to your professional coaching dashboard.")).toBeVisible();
    await expect(page.getByPlaceholder(/coach@example.com/)).toBeVisible();
    await expect(page.getByPlaceholder("Enter your password")).toBeVisible();
    await expect(page.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/fitness/trainer/forgot-password");
    await expect(page.getByRole("link", { name: /Create Coach Account →/i })).toHaveAttribute("href", "/fitness/trainer/register");
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-18-trainer-login-ui.png` });
  });

  test("FIT-01-19 — Invalid login handling", async ({ page }) => {
    await page.context().clearCookies();
    await page.goto("http://localhost:3000/fitness/trainer/login");

    // Non-existent user
    await page.getByPlaceholder(/coach@example.com/).fill("unknown.trainer@fightdfear.test");
    await page.getByPlaceholder("Enter your password").fill("Password123");
    await page.getByRole("button", { name: /Sign In to Coach Studio/i }).click();
    await expect(page.getByText(/Invalid credentials|Email or password is incorrect/i)).toBeVisible();

    // Wrong password for existing user
    await page.getByPlaceholder(/coach@example.com/).fill(TRAINER.email);
    await page.getByPlaceholder("Enter your password").fill("WrongPass999");
    await page.getByRole("button", { name: /Sign In to Coach Studio/i }).click();
    await expect(page.getByText(/Invalid credentials|Email or password is incorrect/i)).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-19-invalid-login.png` });
  });

  test("FIT-01-20 & FIT-01-23 — Status-based redirection & Unauthorized dashboard access prevention", async ({ page }) => {
    await page.context().clearCookies();

    // 1. Direct unauthenticated dashboard access
    await page.goto("http://localhost:3000/fitness/trainer/dashboard");
    await expect(page).toHaveURL("http://localhost:3000/login");
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-23-unauth-redirect.png` });

    // 2. Login as newly registered unverified/incomplete trainer
    await page.goto("http://localhost:3000/fitness/trainer/login");
    await page.getByPlaceholder(/coach@example.com/).fill(TRAINER.email);
    await page.getByPlaceholder("Enter your password").fill(TRAINER.password);
    await page.getByRole("button", { name: /Sign In to Coach Studio/i }).click();

    // Since profile is incomplete, lands on profile-completion or verification-status
    await expect(page).toHaveURL(/.*\/fitness\/trainer\/(profile-completion|verification-status)/);

    // 3. Try to access operational dashboard while pending review / unapproved
    await page.goto("http://localhost:3000/fitness/trainer/dashboard");
    await expect(page).toHaveURL("http://localhost:3000/fitness/trainer/verification-status");
    await expect(page.getByRole("heading", { name: "Verification & Accreditation Status" })).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-20-status-redirection.png` });
  });

  test("FIT-01-21 & FIT-01-22 — Forgot Password and Reset Password verification", async ({ page }) => {
    await page.context().clearCookies();

    // Forgot password request
    await page.goto("http://localhost:3000/fitness/trainer/forgot-password");
    await page.getByPlaceholder("trainer@example.com").fill(TRAINER.email);
    await page.getByRole("button", { name: /Send Reset Link/i }).click();

    const devResetLink = page.locator('a[href*="fitness/trainer/reset-password"]');
    await expect(devResetLink).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-21-forgot-password.png` });

    const resetHref = await devResetLink.getAttribute("href");
    const targetUrl = resetHref!.startsWith("http") ? resetHref! : `http://localhost:3000${resetHref}`;

    // Reset password execution
    await page.goto(targetUrl);
    await expect(page.getByRole("heading", { name: "Set New Password" })).toBeVisible();

    await page.getByPlaceholder("Minimum 10 characters").fill(TRAINER.newPassword);
    await page.getByPlaceholder("Re-enter new password").fill(TRAINER.newPassword);
    await page.getByRole("button", { name: /Save New Password/i }).click();

    await expect(page).toHaveURL("http://localhost:3000/fitness/trainer/login");
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-22-reset-password-success.png` });

    // Verify old password fails
    await page.getByPlaceholder(/coach@example.com/).fill(TRAINER.email);
    await page.getByPlaceholder("Enter your password").fill(TRAINER.password);
    await page.getByRole("button", { name: /Sign In to Coach Studio/i }).click();
    await expect(page.getByText(/Invalid credentials|Email or password is incorrect/i)).toBeVisible();

    // Verify new password succeeds
    await page.getByPlaceholder("Enter your password").fill(TRAINER.newPassword);
    await page.getByRole("button", { name: /Sign In to Coach Studio/i }).click();
    await expect(page).toHaveURL(/.*\/fitness\/trainer\/(profile-completion|verification-status)/);
  });

  test("FIT-01-24 — Secure logout", async ({ page }) => {
    // Perform logout via API
    await page.request.post("http://localhost:3000/api/auth/logout");
    await page.goto("http://localhost:3000/fitness/trainer/dashboard");
    await expect(page).toHaveURL("http://localhost:3000/login");

    // Clear cookies explicitly and verify protected route redirects
    await page.context().clearCookies();
    await page.goto("http://localhost:3000/fitness/trainer/dashboard");
    await expect(page).toHaveURL("http://localhost:3000/login");
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-24-logout.png` });
  });

  test("FIT-01-25 — Mobile and desktop responsiveness (6 standard viewports)", async ({ page }) => {
    const viewports = [
      { name: "375x667-mobile", width: 375, height: 667 },
      { name: "390x844-iphone", width: 390, height: 844 },
      { name: "768x1024-ipad-portrait", width: 768, height: 1024 },
      { name: "1024x768-ipad-landscape", width: 1024, height: 768 },
      { name: "1440x900-laptop", width: 1440, height: 900 },
      { name: "1920x1080-desktop", width: 1920, height: 1080 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("http://localhost:3000/fitness/trainer/register");
      await expect(page.getByRole("heading", { name: "Join Coach Studio" })).toBeVisible();
      await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-25-reg-${vp.name}.png` });

      await page.goto("http://localhost:3000/fitness/trainer/login");
      await expect(page.getByRole("heading", { name: "Welcome to Coach Studio" })).toBeVisible();
      await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-25-login-${vp.name}.png` });
    }
  });

  test("FIT-01-26 & FIT-01-27 — Visible Browser Complete Journey & Regression Verification", async ({ page }) => {
    // Full sequential journey in visible Chrome
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("http://localhost:3000/");
    await page.getByRole("link", { name: /Join as Partner|Apply to Partner Network/i }).first().click();
    await page.getByRole("link", { name: /Register as Fitness Trainer/i }).click();

    // Verify Member login and Doctor login are still accessible
    await page.goto("http://localhost:3000/doctors/login");
    await expect(page.getByRole("heading", { name: /Welcome back/i })).toBeVisible();

    await page.goto("http://localhost:3000/lawyer/login");
    await expect(page.getByRole("heading", { name: /Your Expertise. Her Strength./i })).toBeVisible();

    await page.goto("http://localhost:3000/login");
    await expect(page.getByRole("heading", { name: /Member login/i })).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/fit-01-27-regression-member.png` });
  });
});
