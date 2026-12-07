import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function extractOtpFromEmailBody(body: string): string {
  const match = body.match(/\b(\d{6})\b/);
  if (!match) throw new Error(`Could not find 6-digit OTP in email body: ${body}`);
  return match[1];
}

test.describe.serial("Lawyer Registration, Preview & Login E2E Workflow", () => {
  const ts = Date.now();
  const suffix = String(ts).slice(-8);
  const testEmail = `adv.e2e.${ts}@fightdfear.test`;
  const testEmailAlt = `adv.alt.${ts}@fightdfear.test`;
  const testEmailFail = `adv.fail.${ts}@fightdfear.test`;
  const testPhone = `98${suffix}`;
  const testBarId = `MAH/${suffix.slice(-5)}/2021`;
  const testName = "Adv. Meera Nair-O'Connor";
  const testPassword = "Advocate@1";

  const createdEmails = [testEmail, testEmailAlt, testEmailFail];

  test.afterAll(async () => {
    try {
      await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
      await prisma.otpCode.deleteMany({ where: { target: { in: createdEmails } } });
      await prisma.emailLog.deleteMany({ where: { toAddress: { in: createdEmails } } });
    } finally {
      await prisma.$disconnect();
    }
  });

  test("1. Navigation: top-right Home removed on /lawyer/register and Back to Home works", async ({ page }) => {
    await page.goto("/lawyer/register");

    const topNav = page.locator('nav[aria-label="Lawyer authentication navigation"]');
    await expect(topNav).toBeVisible();
    await expect(topNav.getByRole("link", { name: "Home", exact: true })).toHaveCount(0);
    await expect(topNav.getByRole("link", { name: "Lawyer Sign In" })).toBeVisible();

    const backToHome = page.getByRole("link", { name: "Back to Home" });
    await expect(backToHome).toBeVisible();
    await backToHome.click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("2. Mobile number strict input restrictions & validation", async ({ page }) => {
    await page.goto("/lawyer/register");
    const phoneInput = page.locator('input[name="phone"]');

    // Alphabetic input rejected
    await phoneInput.fill("abcdefghij");
    await expect(phoneInput).toHaveValue("");

    // Oversized / 11+ digits blocked at 10 digits
    await phoneInput.fill("987654321012");
    await expect(phoneInput).toHaveValue("9876543210");

    // Special characters stripped -> 987654321 (9 digits, invalid)
    await phoneInput.fill("98765@4321");
    await expect(phoneInput).toHaveValue("987654321");

    // 10 digits starting with 1 -> rejected on blur/submit with exact message
    await phoneInput.fill("1234567890");
    await expect(phoneInput).toHaveValue("1234567890");
    await expect(page.locator("#lawyer-phone-error")).toHaveText("Please enter a valid 10-digit mobile number.");

    // Valid 10-digit Indian mobile number accepted
    await phoneInput.fill("9876543210");
    await expect(phoneInput).toHaveValue("9876543210");
    await expect(page.locator("#lawyer-phone-error")).toHaveCount(0);
  });

  test("3. Empty form, invalid email, password mismatch, terms & email-change OTP invalidation", async ({ page }) => {
    await page.goto("/lawyer/register");

    // Submit empty form
    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page.locator("#lawyer-name-error")).toBeVisible();
    await expect(page.locator("#lawyer-bar-id-error")).toBeVisible();
    await expect(page.locator("#lawyer-phone-error")).toHaveText("Please enter a valid 10-digit mobile number.");
    await expect(page.locator("#lawyer-email-error")).toBeVisible();
    await expect(page.locator("#lawyer-password-error")).toBeVisible();
    await expect(page.locator("#lawyer-confirm-password-error")).toBeVisible();

    // Invalid email blocks OTP
    await page.fill('input[name="email"]', "not-an-email");
    await page.getByRole("button", { name: "Send Email OTP" }).click();
    await expect(page.locator("#lawyer-email-error")).toHaveText("Enter a valid email address.");

    // Real-time password mismatch
    await page.fill('input[name="password"]', testPassword);
    await page.fill('input[name="confirmPassword"]', "WrongPass@1");
    await expect(page.locator("#lawyer-confirm-password-error")).toHaveText(
      "Password and Confirm Password do not match.",
    );

    // Matching password clears mismatch
    await page.fill('input[name="confirmPassword"]', testPassword);
    await expect(page.getByText("Passwords match")).toBeVisible();

    // Verify OTP then change email -> invalidates verification
    await page.fill('input[name="email"]', testEmailAlt);
    const otpReq = page.waitForResponse((r) => r.url().includes("/api/auth/lawyer-otp/request"));
    await page.getByRole("button", { name: "Send Email OTP" }).click();
    expect((await otpReq).status()).toBe(200);

    const log = await prisma.emailLog.findFirst({
      where: { toAddress: testEmailAlt, subject: "Your Fight D Fear Lawyer Registration OTP" },
      orderBy: { createdAt: "desc" },
    });
    expect(log).toBeTruthy();
    const otp = extractOtpFromEmailBody(log!.body);

    await page.fill('input[name="otp"]', otp);
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page.getByText("Verified", { exact: true }).first()).toBeVisible();

    // Changing email invalidates verified state
    await page.fill('input[name="email"]', testEmail);
    await expect(page.getByRole("button", { name: "Send Email OTP" })).toBeVisible();
  });

  test("4. Simulated backend 500 preserves entered form data and shows error", async ({ page }) => {
    await page.goto("/lawyer/register");

    await page.fill('input[name="name"]', testName);
    await page.fill('input[name="barCouncilId"]', testBarId);
    await page.fill('input[name="phone"]', testPhone);
    await page.fill('input[name="email"]', testEmailFail);

    // Verify OTP for testEmailFail
    const otpReq = page.waitForResponse((r) => r.url().includes("/api/auth/lawyer-otp/request"));
    await page.getByRole("button", { name: "Send Email OTP" }).click();
    expect((await otpReq).status()).toBe(200);

    const log = await prisma.emailLog.findFirst({
      where: { toAddress: testEmailFail, subject: "Your Fight D Fear Lawyer Registration OTP" },
      orderBy: { createdAt: "desc" },
    });
    expect(log).toBeTruthy();
    const otp = extractOtpFromEmailBody(log!.body);

    await page.fill('input[name="otp"]', otp);
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page.getByText("Verified", { exact: true }).first()).toBeVisible();

    await page.fill('input[name="password"]', testPassword);
    await page.fill('input[name="confirmPassword"]', testPassword);
    await page.check('input[name="acceptTerms"]');

    // Intercept registration endpoint once with 500
    await page.route("**/api/auth/lawyer/register", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ success: false, error: "Internal server error. Please try again." }),
      });
    });

    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page.locator('form [role="alert"]')).toContainText("Internal server error");

    // Entered form data is preserved
    await expect(page.locator('input[name="name"]')).toHaveValue(testName);
    await expect(page.locator('input[name="barCouncilId"]')).toHaveValue(testBarId);
    await expect(page.locator('input[name="phone"]')).toHaveValue(testPhone);
    await expect(page.locator('input[name="email"]')).toHaveValue(testEmailFail);

    await page.unroute("**/api/auth/lawyer/register");
  });

  test("5. Full registration -> Success Popup -> Preview Card -> Auto-filled Login -> Dashboard", async ({ page }) => {
    await page.goto("/lawyer/register");

    await page.fill('input[name="name"]', testName);
    await page.fill('input[name="barCouncilId"]', ` ${testBarId.toLowerCase()} `);
    await page.fill('input[name="phone"]', testPhone);
    await page.fill('input[name="email"]', testEmail);

    // Send & verify OTP (reuse fresh OTP)
    const otpReq = page.waitForResponse((r) => r.url().includes("/api/auth/lawyer-otp/request"));
    await page.getByRole("button", { name: "Send Email OTP" }).click();
    expect((await otpReq).status()).toBe(200);

    const log = await prisma.emailLog.findFirst({
      where: { toAddress: testEmail, subject: "Your Fight D Fear Lawyer Registration OTP" },
      orderBy: { createdAt: "desc" },
    });
    expect(log).toBeTruthy();
    const otp = extractOtpFromEmailBody(log!.body);

    await page.fill('input[name="otp"]', otp);
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page.getByText("Verified", { exact: true }).first()).toBeVisible();

    await page.fill('input[name="password"]', testPassword);
    await page.fill('input[name="confirmPassword"]', testPassword);
    await page.check('input[name="acceptTerms"]');

    const regResPromise = page.waitForResponse((r) => r.url().includes("/api/auth/lawyer/register"));
    await page.getByRole("button", { name: "Create Account" }).click();
    const regRes = await regResPromise;
    expect(regRes.status()).toBe(200);

    // Success Popup appears
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Registration Successful!");
    await expect(dialog.getByRole("button", { name: "View Registration Details", exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Continue to Login", exact: true })).toBeVisible();

    // Click View Registration Details -> Preview Card
    await dialog.getByRole("button", { name: "View Registration Details", exact: true }).click();
    await expect(dialog).toBeHidden();

    const summary = page.locator('section[aria-label="Lawyer Registration Summary"]');
    await expect(summary).toBeVisible();
    await expect(summary).toContainText("Lawyer Registration Summary");
    await expect(summary).toContainText(testName);
    await expect(summary).toContainText(testBarId);
    await expect(summary).toContainText(testPhone);
    await expect(summary).toContainText(testEmail);
    await expect(summary).toContainText("Verified");
    await expect(summary).toContainText("Registered · Pending Verification");
    await expect(summary).not.toContainText(testPassword);

    // Responsive check on Preview Card at 320px
    await page.setViewportSize({ width: 320, height: 700 });
    const overflowPreview = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflowPreview).toBe(false);
    await page.setViewportSize({ width: 1280, height: 800 });

    // Continue to Lawyer Login -> email auto-populated WITHOUT URL query param, password empty
    await summary.getByRole("button", { name: "Continue to Lawyer Login" }).click();
    await page.waitForURL(/\/lawyer\/login$/);
    expect(page.url()).not.toContain("email=");

    const loginEmailInput = page.locator('input[name="email"]');
    const loginPasswordInput = page.locator('input[name="password"]');
    await expect(loginEmailInput).toHaveValue(testEmail);
    await expect(loginEmailInput).toBeEditable();
    await expect(loginPasswordInput).toHaveValue("");

    // Sign in with registered credentials
    await loginPasswordInput.fill(testPassword);
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL(/\/lawyer\/dashboard/, { timeout: 15_000 });
    await expect(page.locator("h1")).toContainText("Meera");
  });

  test("6. Duplicate email & existing Lawyer Dashboard regression check", async ({ page, request }) => {
    // Duplicate email rejected at OTP request
    const dupOtpRes = await request.post("/api/auth/lawyer-otp/request", {
      headers: { "x-fdf-requested-with": "fdf" },
      data: { email: testEmail },
    });
    expect(dupOtpRes.status()).toBe(409);

    // Existing demo lawyer dashboard works without regression
    await page.goto("/lawyer/login");
    await page.fill('input[name="email"]', "lawyer@demo.fightdfear.test");
    await page.fill('input[name="password"]', "DemoPass123!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL(/\/lawyer\/dashboard/, { timeout: 15_000 });
    await expect(page.locator("h1")).toContainText("Advocate");
  });

  test("7. Responsive layout across all target viewports (320px - 1920px)", async ({ page }) => {
    const widths = [320, 375, 390, 425, 768, 1024, 1280, 1440, 1920];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/lawyer/register");
      const regOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(regOverflow, `Horizontal overflow on /lawyer/register at ${width}px`).toBe(false);

      await page.goto("/lawyer/login");
      const loginOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(loginOverflow, `Horizontal overflow on /lawyer/login at ${width}px`).toBe(false);
    }
  });
});
