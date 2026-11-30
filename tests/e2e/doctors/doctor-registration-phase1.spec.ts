import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function extractOtpFromEmailBody(body: string): string {
  const match = body.match(/\b(\d{6})\b/);
  if (!match) throw new Error(`Could not find 6-digit OTP in email body: ${body}`);
  return match[1];
}

test.describe.serial("Phase 1: Doctor Registration, OTP Verification, Responsive UI & Profile Completion", () => {
  const timestamp = Date.now();
  const validEmail = `dr.otp.${timestamp}@fightdfear.test`;
  const validPhone = `9${String(timestamp).slice(-9)}`;
  const validPassword = "Doc@123";

  test.afterAll(async () => {
    await prisma.$disconnect();
  });

  test("OTP: validates email, sends OTP without exposing it, rejects wrong/expired/reused OTP, and verifies", async ({
    page,
    request,
  }) => {
    await page.goto("/doctors/register");

    // Invalid email rejected on Send OTP
    await page.fill('input[name="email"]', "bad-email");
    await page.getByRole("button", { name: /Send OTP/i }).click();
    await expect(page.locator("#doctor-email-error")).toHaveText("Enter a valid email address.");

    // Valid email sends OTP
    await page.fill('input[name="email"]', validEmail);
    const otpReqPromise = page.waitForResponse((r) => r.url().includes("/api/auth/doctor-otp/request"));
    await page.getByRole("button", { name: /Send OTP/i }).click();
    const otpReqRes = await otpReqPromise;
    expect(otpReqRes.status()).toBe(200);
    const otpReqJson = await otpReqRes.json();
    expect(otpReqJson.data.message).toBe("OTP has been sent to your registered email address.");
    expect(JSON.stringify(otpReqJson)).not.toMatch(/\b\d{6}\b/); // Never expose OTP in response

    await expect(page.locator("body")).toContainText("OTP has been sent to your registered email address.");
    await expect(page.locator('input[name="otp"]')).toBeVisible();

    // Incorrect OTP is rejected
    await page.fill('input[name="otp"]', "000000");
    await page.getByRole("button", { name: /Verify OTP/i }).click();
    await expect(page.locator("#doctor-otp-error")).toContainText("Incorrect OTP");

    // Fetch actual OTP from EmailLog
    const emailLog = await prisma.emailLog.findFirst({
      where: { toAddress: validEmail, subject: "Your Fight D Fear Doctor Registration OTP" },
      orderBy: { createdAt: "desc" },
    });
    expect(emailLog).toBeTruthy();
    const firstOtp = extractOtpFromEmailBody(emailLog!.body);

    // Expired OTP is rejected (test via API with a second test email)
    const expiredEmail = `expired.${timestamp}@fightdfear.test`;
    const expReq = await request.post("/api/auth/doctor-otp/request", {
      headers: { "x-fdf-requested-with": "fdf" },
      data: { email: expiredEmail },
    });
    expect(expReq.status()).toBe(200);
    const expLog = await prisma.emailLog.findFirst({
      where: { toAddress: expiredEmail },
      orderBy: { createdAt: "desc" },
    });
    const expOtpCode = extractOtpFromEmailBody(expLog!.body);
    await prisma.otpCode.updateMany({
      where: { target: expiredEmail, purpose: "doctor-register" },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const expVerify = await request.post("/api/auth/doctor-otp/verify", {
      headers: { "x-fdf-requested-with": "fdf" },
      data: { email: expiredEmail, code: expOtpCode },
    });
    expect(expVerify.status()).toBe(400);

    // Verify valid OTP in UI
    await page.fill('input[name="otp"]', firstOtp);
    await page.getByRole("button", { name: /Verify OTP/i }).click();
    await expect(page.locator("body")).toContainText("Verified");

    // Old OTP cannot be reused
    const reuseRes = await request.post("/api/auth/doctor-otp/verify", {
      headers: { "x-fdf-requested-with": "fdf" },
      data: { email: validEmail, code: firstOtp },
    });
    expect(reuseRes.status()).toBe(400);
  });

  test("Registration: blocks unverified email, checks all fields & icons, registers, and prefills login", async ({
    page,
    request,
  }) => {
    // Registration without verified email is blocked on backend
    const unverifiedRes = await request.post("/api/auth/register", {
      headers: { "x-fdf-requested-with": "fdf" },
      data: {
        name: "Dr. Unverified",
        email: `unverified.${timestamp}@fightdfear.test`,
        phone: `8${String(timestamp).slice(-9)}`,
        password: validPassword,
        confirmPassword: validPassword,
        role: "DOCTOR",
        acceptTerms: true,
      },
    });
    expect(unverifiedRes.status()).toBe(400);

    // Responsive check on mobile viewport (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/doctors/register");
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);

    // Test both password & confirmPassword eye icons work
    await page.locator('button[aria-label="Show password"]').click();
    await expect(page.locator('input[name="password"]')).toHaveAttribute("type", "text");
    await page.locator('button[aria-label="Show confirm password"]').click();
    await expect(page.locator('input[name="confirmPassword"]')).toHaveAttribute("type", "text");

    // Verify email via OTP (using a fresh email for this full flow)
    const regEmail = `dr.full.${timestamp}@fightdfear.test`;
    await page.fill('input[name="name"]', "Dr. Kavya Rao");
    await page.fill('input[name="email"]', regEmail);
    await page.getByRole("button", { name: /Send OTP/i }).click();
    await expect(page.locator('input[name="otp"]')).toBeVisible();

    const emailLog = await prisma.emailLog.findFirst({
      where: { toAddress: regEmail, subject: "Your Fight D Fear Doctor Registration OTP" },
      orderBy: { createdAt: "desc" },
    });
    const otp = extractOtpFromEmailBody(emailLog!.body);
    await page.fill('input[name="otp"]', otp);
    await page.getByRole("button", { name: /Verify OTP/i }).click();
    await expect(page.locator("body")).toContainText("Verified");

    // Fill phone & mismatched password first
    await page.fill('input[name="phone"]', validPhone);
    await page.fill('input[name="password"]', validPassword);
    await page.fill('input[name="confirmPassword"]', "mismatch");
    await page.click('button[type="submit"]');
    await expect(page.locator("#doctor-confirm-password-error")).toHaveText(
      "Password and Confirm Password do not match.",
    );

    // Fix confirm password & check terms before completing registration
    await page.fill('input[name="confirmPassword"]', validPassword);
    await page.click('button[type="submit"]');
    await expect(page.locator("#doctor-terms-error")).toHaveText(
      "You must agree to the Terms & Conditions and Privacy Policy.",
    );

    await page.check('input[name="acceptTerms"]');
    await page.click('button[type="submit"]');

    await page.waitForURL(/\/doctors\/login/);
    await expect(page.locator("body")).toContainText(
      "Your account has been created successfully. Please sign in to continue.",
    );

    // Mobile login page responsive check
    const loginOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(loginOverflow).toBe(false);

    await expect(page.locator('input[name="email"]')).toHaveValue(regEmail);
    await expect(page.locator('input[name="password"]')).toHaveValue("");

    // Log in
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.fill('input[name="password"]', validPassword);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/doctors\/dashboard/);

    // 6. First Login: Mandatory Complete Your Doctor Profile popup
    const profileModal = page.locator('[role="dialog"]');
    await expect(profileModal).toHaveCount(1);
    await expect(profileModal.locator("h2")).toHaveText("Complete Your Doctor Profile");
    await expect(profileModal).toContainText(
      "Welcome! Before accessing other dashboard features, please complete your doctor profile.",
    );

    // 7. Sidebar: My Profile must be the first sidebar item
    const firstNavLink = page.locator("aside nav a").first();
    await expect(firstNavLink).toContainText("My Profile");
    await expect(firstNavLink).toHaveAttribute("href", "/doctors/profile-completion");

    // 8. Restricted API endpoints must return 403 PROFILE_INCOMPLETE
    const apiAppt = await page.request.get("/api/doctors/provider/appointments");
    expect(apiAppt.status()).toBe(403);
    const apiSummary = await page.request.get("/api/doctors/provider/summary");
    expect(apiSummary.status()).toBe(403);

    // 8. Direct URL access to restricted routes redirects to /doctors/profile-completion
    await page.goto("/doctors/dashboard/appointments");
    await page.waitForURL(/\/doctors\/profile-completion/);

    await page.goto("/doctors/dashboard/availability");
    await page.waitForURL(/\/doctors\/profile-completion/);

    // Click Complete My Profile from dashboard popup
    await page.goto("/doctors/dashboard");
    await page.locator('[role="dialog"]').getByRole("link", { name: /Complete My Profile/i }).click();
    await page.waitForURL(/\/doctors\/profile-completion/);
    await expect(page.locator("h1")).toContainText("Complete your professional profile");
  });

  test("Existing completed doctor accesses dashboard and modules without mandatory popup", async ({ page }) => {
    await page.goto("/doctors/login");
    await page.fill('input[name="email"]', "doctor@demo.fightdfear.test");
    await page.fill('input[name="password"]', "DemoPass123!");
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/doctors\/dashboard/);

    // No mandatory profile popup
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);

    // Can access appointments directly
    await page.goto("/doctors/dashboard/appointments");
    await expect(page).toHaveURL(/\/doctors\/dashboard\/appointments/);
  });
});
