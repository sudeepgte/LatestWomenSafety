import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { prisma } from "../../../src/server/database/prisma";

const BASE_URL = "http://localhost:3000";
const ARTIFACT_DIR = "C:\\Users\\user\\.gemini\\antigravity\\brain\\62a1efa0-a969-4068-bef5-9a44693b463d";
const RUN_ID = Date.now().toString();
const PASSWORD = "QaCentrePass!2026";
const ADMIN_EMAIL = "admin@demo.fightdfear.test";
const ADMIN_PASS = "DemoPass123!";

function getAuthSecret(): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  const envPath = path.resolve(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    const match = fs.readFileSync(envPath, "utf8").match(/^AUTH_SECRET=(.*)$/m);
    if (match?.[1]) return match[1].trim().replace(/^["']|["']$/g, "");
  }
  return "dev-insecure-fallback-pepper-change-me";
}

function hashSecret(raw: string) {
  return createHash("sha256").update(`${getAuthSecret()}:${raw}`).digest("hex");
}

function attachTelemetry(page: Page) {
  const errors: string[] = [];
  const server500s: string[] = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error" && /hydrat|did not match|Minified React error/i.test(msg.text())) {
      errors.push(`hydration: ${msg.text()}`);
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 500) server500s.push(`${res.status()} ${res.url()}`);
  });
  return {
    assertClean(label: string) {
      expect(errors, `${label} console/page errors`).toEqual([]);
      expect(server500s, `${label} 500+ responses`).toEqual([]);
    },
  };
}

test.describe.serial("Martial Arts Centre Registration & Login Consistency + OTP + Status Popups", () => {
  const email1 = `qa.centreauth1.${RUN_ID}@test.fightdfear.local`;
  const email2 = `qa.centreauth2.${RUN_ID}@test.fightdfear.local`;
  const phone2 = `91${RUN_ID.slice(-8)}`;
  const centreName = `QA Harmony Dojo ${RUN_ID.slice(-6)}`;
  const ownerName = "Kavya Menon";

  test("CA01: Consistent UI Layout, Validation, Inline OTP Verification, Registration Popup & Responsive Viewports", async ({
    page,
  }) => {
    const tel = attachTelemetry(page);

    // 1. Visual consistency & removal of split-screen navy/medical panel
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}/centres/registerCentre`);
    await expect(page.locator("header")).toBeVisible();
    await expect(page.locator("header").getByRole("link", { name: "Home", exact: true })).toHaveAttribute("href", "/");
    await expect(page.locator("header").getByRole("link", { name: "Centre Sign In" })).toHaveAttribute("href", "/centres/login");
    await expect(page.locator("h1")).toContainText("Martial Arts Centre Registration");
    await expect(page.getByText(/Medical & Bar Council/i)).toHaveCount(0);
    await expect(page.getByText(/Protected by End-to-End Encryption/i)).toHaveCount(0);
    await expect(page.locator("aside")).toHaveCount(0);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "after-centre-register.png"), fullPage: true });

    // Check Terms & Privacy links
    await expect(page.getByRole("link", { name: /Terms & Conditions/i })).toHaveAttribute("href", "/terms");
    await expect(page.getByRole("link", { name: /Privacy Policy/i })).toHaveAttribute("href", "/privacy");

    // 2. Empty submit -> focuses first invalid field (#centre-name) & displays inline errors
    await page.getByRole("button", { name: "Create Centre Account" }).click();
    await expect(page.locator("#centre-name")).toBeFocused();
    await expect(page.getByText(/at least 2 characters/i)).toBeVisible();

    // 3. Invalid email & duplicate email on Send Email OTP
    await page.fill("#centre-name", centreName);
    await page.fill("#centre-owner-name", ownerName);
    await page.fill("#centre-email", "bad-email");
    await page.getByRole("button", { name: "Send Email OTP" }).click();
    await expect(page.getByText(/valid email address/i)).toBeVisible();

    await page.fill("#centre-email", ADMIN_EMAIL);
    await page.getByRole("button", { name: "Send Email OTP" }).click();
    await expect(page.locator("form [role='alert']", { hasText: /already exists/i })).toBeVisible();

    // 4. Send Email OTP to fresh email1 -> inline OTP panel renders
    await page.fill("#centre-email", email1);
    await page.getByRole("button", { name: "Send Email OTP" }).click();
    await expect(page.locator("#centre-otp")).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/OTP expires in \d+ minutes/i)).toBeVisible();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "after-centre-register-otp.png"), fullPage: true });

    // Incorrect OTP rejected
    await page.fill("#centre-otp", "000000");
    await page.getByRole("button", { name: "Verify OTP" }).click();
    await expect(page.locator("form [role='alert']", { hasText: /Incorrect OTP/i })).toBeVisible();

    // Set known hash for isolated QA OTP verification & verify
    const otp1 = await prisma.otpCode.findFirst({
      where: { target: email1, purpose: "centre-register", consumedAt: null },
      orderBy: { createdAt: "desc" },
    });
    expect(otp1).toBeTruthy();
    await prisma.otpCode.update({ where: { id: otp1!.id }, data: { codeHash: hashSecret("654321") } });

    await page.fill("#centre-otp", "654321");
    await page.getByRole("button", { name: "Verify OTP" }).click();
    await expect(page.getByText("Email Verified", { exact: true })).toBeVisible();

    // 5. Changing email after verification invalidates verification
    await page.fill("#centre-email", email2);
    await expect(page.getByText("Email Verified", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Send Email OTP" })).toBeEnabled();

    // Backend rejects registration without verified email2
    const unverifiedApi = await page.request.post(`${BASE_URL}/api/auth/centre/register`, {
      headers: { origin: BASE_URL, "x-fdf-requested-with": "fdf" },
      data: {
        centreName,
        name: ownerName,
        phone: phone2,
        email: email2,
        password: PASSWORD,
        confirmPassword: PASSWORD,
        emailVerificationToken: "invalid.token.here",
        acceptTerms: true,
      },
    });
    expect(unverifiedApi.status()).toBe(400);

    // Clear cooldown for email2 OTP send in isolated QA test & verify email2
    await prisma.otpCode.deleteMany({ where: { target: email2, purpose: "centre-register" } });
    await page.getByRole("button", { name: "Send Email OTP" }).click();
    await expect(page.locator("#centre-otp")).toBeVisible({ timeout: 10000 });
    const otp2 = await prisma.otpCode.findFirst({
      where: { target: email2, purpose: "centre-register", consumedAt: null },
      orderBy: { createdAt: "desc" },
    });
    expect(otp2).toBeTruthy();
    await prisma.otpCode.update({ where: { id: otp2!.id }, data: { codeHash: hashSecret("123456") } });
    await page.fill("#centre-otp", "123456");
    await page.getByRole("button", { name: "Verify OTP" }).click();
    await expect(page.getByText("Email Verified", { exact: true })).toBeVisible();

    // 6. Phone, Password, Confirm Password & Show/Hide Toggles validation
    await page.fill("#centre-phone", "abcd");
    await page.fill("#centre-password", "weak");
    await page.fill("#centre-confirm-password", "mismatch");
    await page.getByRole("button", { name: "Create Centre Account" }).click();
    await expect(page.getByText(/valid 10-digit Indian mobile number/i)).toBeVisible();
    await expect(page.getByText(/Password and confirm password must match/i)).toBeVisible();

    // Show/hide password controls on both fields
    const pwdInput = page.locator("#centre-password");
    const confirmInput = page.locator("#centre-confirm-password");
    await expect(pwdInput).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(pwdInput).toHaveAttribute("type", "text");
    await expect(confirmInput).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show confirm password" }).click();
    await expect(confirmInput).toHaveAttribute("type", "text");

    // 7. Valid submission -> Registration Success Popup -> Continue to Login
    await page.fill("#centre-phone", phone2);
    await page.fill("#centre-password", PASSWORD);
    await page.fill("#centre-confirm-password", PASSWORD);
    await page.check("#centre-accept-terms");
    await page.getByRole("button", { name: "Create Centre Account" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await expect(dialog).toContainText("Registration Successful!");
    await expect(dialog).toContainText("Welcome to Fight D Fear Martial Arts.");
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "after-centre-register-success.png"), fullPage: true });

    // Confirm DB records created
    const createdUser = await prisma.user.findUnique({ where: { email: email2 } });
    expect(createdUser?.role).toBe("MARTIAL_ARTS_CENTRE");
    expect(createdUser?.emailVerified).toBe(true);
    const createdCentre = await prisma.martialCentre.findUnique({ where: { ownerId: createdUser!.id } });
    const createdVer = await prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: createdUser!.id, module: "MARTIAL_ARTS" } },
    });
    expect(createdCentre?.name).toBe(centreName);
    expect(createdVer?.status).toBe("DRAFT");

    await dialog.getByRole("button", { name: "Continue to Login" }).click();
    await page.waitForURL(new RegExp(`/centres/login\\?email=${encodeURIComponent(email2)}`));

    // Responsive check on Register & Login (Desktop, Tablet, Mobile)
    for (const vp of [
      { width: 1440, height: 900 },
      { width: 768, height: 1024 },
      { width: 375, height: 667 },
    ]) {
      await page.setViewportSize(vp);
      for (const route of ["/centres/registerCentre", "/centres/login"]) {
        await page.goto(`${BASE_URL}${route}`);
        const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(ov, `${route} at ${vp.width}x${vp.height} overflow`).toBeLessThanOrEqual(2);
      }
    }

    tel.assertClean("CA01");
  });

  test("CA02: Login UI, Validation, Role Guard, All 6 Status-Based Popups, Forgot Password & Logout", async ({
    page,
    context,
  }) => {
    const tel = attachTelemetry(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}/centres/login`);

    await expect(page.locator("h1")).toContainText("Welcome Back to Your Martial Arts Centre");
    await expect(
      page.getByText("Sign in to manage your training programs, instructors, batches, student enrollments and centre operations."),
    ).toBeVisible();
    await expect(page.locator("aside")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Forgot Password?" })).toHaveAttribute(
      "href",
      "/forgot-password?redirect=/centres/login",
    );
    await expect(page.getByRole("link", { name: "Register a Centre" }).last()).toHaveAttribute(
      "href",
      "/centres/registerCentre",
    );
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "after-centre-login.png"), fullPage: true });

    // Validation & wrong credentials
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page.getByText("Registered email address is required.")).toBeVisible();
    await page.fill("#centre-login-email", "invalid-email");
    await page.fill("#centre-login-password", "x");
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page.getByText("Please enter a valid email address.")).toBeVisible();

    await page.fill("#centre-login-email", email2);
    await page.fill("#centre-login-password", "WrongPass123!");
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page.locator("form [role='alert']", { hasText: /Email or password is incorrect/i })).toBeVisible();

    // Role mismatch (ADMIN logging into Centre portal)
    await page.fill("#centre-login-email", ADMIN_EMAIL);
    await page.fill("#centre-login-password", ADMIN_PASS);
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page.locator("form [role='alert']", { hasText: /for Martial Arts Centre accounts/i })).toBeVisible();

    const user = await prisma.user.findUniqueOrThrow({ where: { email: email2 } });

    // Status A: DRAFT -> Login Successful! -> Complete Centre Profile
    await page.fill("#centre-login-email", email2);
    await page.fill("#centre-login-password", PASSWORD);
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page.getByRole("dialog")).toContainText("Login Successful!");
    await expect(page.getByRole("dialog")).toContainText("Complete Centre Profile");
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "after-centre-login-popup.png"), fullPage: true });
    await page.getByRole("button", { name: "Complete Centre Profile" }).click();
    await page.waitForURL(/\/centres\/profile-completion/);

    // Operational API blocked in DRAFT
    const lockedRes = await page.request.post(`${BASE_URL}/api/martial-arts/centre/batches`, {
      headers: { origin: BASE_URL, "x-fdf-requested-with": "fdf" },
      data: { name: "Blocked" },
    });
    expect(lockedRes.status()).toBe(403);

    // Logout
    await page.getByRole("button", { name: /Logout/i }).click();
    await page.waitForURL(/\/centres\/login/);

    // Status B: PENDING_REVIEW -> Application Under Review
    await prisma.verificationRequest.update({
      where: { userId_module: { userId: user.id, module: "MARTIAL_ARTS" } },
      data: { status: "PENDING_REVIEW" },
    });
    await context.clearCookies();
    await page.goto(`${BASE_URL}/centres/login`);
    await page.fill("#centre-login-email", email2);
    await page.fill("#centre-login-password", PASSWORD);
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page.getByRole("dialog")).toContainText("Application Under Review");
    await page.getByRole("button", { name: "View Verification Status" }).click();
    await page.waitForURL(/\/centres\/verification-status/);

    // Status C: CHANGES_REQUESTED -> Profile Updates Required + note
    await prisma.verificationRequest.update({
      where: { userId_module: { userId: user.id, module: "MARTIAL_ARTS" } },
      data: { status: "CHANGES_REQUESTED", reviewNote: "Please clarify mat dimensions." },
    });
    await context.clearCookies();
    await page.goto(`${BASE_URL}/centres/login`);
    await page.fill("#centre-login-email", email2);
    await page.fill("#centre-login-password", PASSWORD);
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page.getByRole("dialog")).toContainText("Profile Updates Required");
    await expect(page.getByRole("dialog")).toContainText("Please clarify mat dimensions.");
    await page.getByRole("button", { name: "Review Requested Changes" }).click();
    await page.waitForURL(/\/centres\/profile-completion/);

    // Status D: APPROVED -> Login Successful! -> Go to Centre Dashboard
    await prisma.user.update({ where: { id: user.id }, data: { status: "ACTIVE" } });
    await prisma.verificationRequest.update({
      where: { userId_module: { userId: user.id, module: "MARTIAL_ARTS" } },
      data: { status: "APPROVED", reviewNote: null },
    });
    await context.clearCookies();
    await page.goto(`${BASE_URL}/centres/login`);
    await page.fill("#centre-login-email", email2);
    await page.fill("#centre-login-password", PASSWORD);
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page.getByRole("dialog")).toContainText("Login Successful!");
    await page.getByRole("button", { name: "Go to Centre Dashboard" }).click();
    await page.waitForURL(/\/centres\/dashboard/);

    // Status E: REJECTED -> Application Not Approved
    await prisma.verificationRequest.update({
      where: { userId_module: { userId: user.id, module: "MARTIAL_ARTS" } },
      data: { status: "REJECTED", reviewNote: "Registration proof blurry." },
    });
    await context.clearCookies();
    await page.goto(`${BASE_URL}/centres/login`);
    await page.fill("#centre-login-email", email2);
    await page.fill("#centre-login-password", PASSWORD);
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page.getByRole("dialog")).toContainText("Application Not Approved");
    await expect(page.getByRole("dialog")).toContainText("Registration proof blurry.");
    await page.getByRole("button", { name: "View Application Status" }).click();
    await page.waitForURL(/\/centres\/verification-status/);

    // Status F: SUSPENDED -> Account Access Restricted WITHOUT creating session
    await prisma.user.update({ where: { id: user.id }, data: { status: "SUSPENDED" } });
    await prisma.verificationRequest.update({
      where: { userId_module: { userId: user.id, module: "MARTIAL_ARTS" } },
      data: { status: "SUSPENDED" },
    });
    await context.clearCookies();
    await page.goto(`${BASE_URL}/centres/login`);
    await page.fill("#centre-login-email", email2);
    await page.fill("#centre-login-password", PASSWORD);
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page.getByRole("dialog")).toContainText("Account Access Restricted");
    const meCheck = await page.request.get(`${BASE_URL}/api/auth/me`);
    expect(meCheck.status()).toBe(401);

    // Forgot password flow check
    await page.goto(`${BASE_URL}/forgot-password?redirect=/centres/login`);
    await expect(page.getByRole("link", { name: "Back to Sign In" })).toHaveAttribute("href", "/centres/login");

    tel.assertClean("CA02");
  });
});
