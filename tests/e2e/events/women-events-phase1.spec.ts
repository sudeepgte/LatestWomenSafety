import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const ADMIN_EMAIL = "admin@demo.fightdfear.test";
const ADMIN_PASS = process.env.DEMO_PASSWORD || "DemoPass123!";

// Minimal 1x1 PNG buffer for file upload tests
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test.describe.serial("Women Events Module - Phase 1 End-to-End", () => {
  const unique = Date.now();
  const hostEmail = `host.e2e.${unique}@fightdfear.test`;
  const hostPhone = `98${String(unique).slice(-8)}`;
  const hostPassword = "HostPass123!";
  const hostName = "Ananya E2E Organizer";
  const orgName = `Shakti Safety E2E ${unique}`;

  test.afterAll(async () => {
    await prisma.$disconnect();
  });

  test("TC1-TC9: Complete Host Registration, 11-Section Profile, Admin Verification, Access Control, Event Wizard, Drafts, Event Approval & Notifications", async ({
    page,
    browser,
  }) => {
    test.setTimeout(300_000);
    // ---------------------------------------------------------
    // TEST CASE 1: REGISTRATION
    // ---------------------------------------------------------
    await page.goto("/women-events/host/register");
    await expect(page.getByRole("heading", { name: "Join as an Event Host" })).toBeVisible();

    await page.fill("#host-reg-name", hostName);
    await page.fill("#host-reg-email", hostEmail);
    await page.getByRole("button", { name: "Send Email OTP" }).click();

    // Verify resend cooldown is active
    await expect(page.getByRole("button", { name: /Resend \(\d+s\)/ })).toBeVisible({ timeout: 20000 });

    // Fetch OTP from EmailLog
    await expect
      .poll(async () => {
        const log = await prisma.emailLog.findFirst({
          where: { toAddress: hostEmail },
          orderBy: { createdAt: "desc" },
        });
        return log?.body ?? "";
      })
      .toContain("6-digit verification OTP");

    const emailLog = await prisma.emailLog.findFirst({
      where: { toAddress: hostEmail },
      orderBy: { createdAt: "desc" },
    });
    const otpMatch = emailLog?.body.match(/\b(\d{6})\b/);
    const otpCode = otpMatch?.[1] || "";
    expect(otpCode).toMatch(/^\d{6}$/);

    // Test invalid OTP first
    await page.fill("#host-reg-otp", "000000");
    await page.getByRole("button", { name: "Verify OTP" }).click();
    await expect(page.getByText(/Incorrect OTP/i).first()).toBeVisible();

    // Verify valid OTP
    await page.fill("#host-reg-otp", otpCode);
    await page.getByRole("button", { name: "Verify OTP" }).click();
    await expect(page.getByText("Verified", { exact: true })).toBeVisible();

    await page.fill("#host-reg-phone", hostPhone);
    await page.fill("#host-reg-password", hostPassword);
    await page.fill("#host-reg-confirm-password", hostPassword);
    await page.check("#host-reg-terms");

    await page.getByRole("button", { name: "Create Account" }).click();

    // Confirm success popup
    await expect(
      page.getByText("Your Event Host account has been created successfully! Please sign in to continue."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Go to Login" }).click();
    await expect(page).toHaveURL(/\/women-events\/host\/login/);

    // Test duplicate email OTP request via API
    const dupRes = await page.request.post("/api/auth/event-host-otp/request", {
      headers: { origin: "http://localhost:3000" },
      data: { email: hostEmail },
    });
    expect(dupRes.status()).toBe(409);

    // ---------------------------------------------------------
    // TEST CASE 2: LOGIN
    // ---------------------------------------------------------
    await expect(page.getByRole("heading", { name: "Host Sign In" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Forgot Password?" })).toHaveAttribute(
      "href",
      "/forgot-password?redirect=/women-events/host/login",
    );

    // Wrong password
    await page.fill("#host-login-email", hostEmail);
    await page.fill("#host-login-password", "WrongPassword!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.getByText(/Email or password is incorrect/i).first()).toBeVisible();

    // Correct login -> redirects to profile completion
    await page.fill("#host-login-password", hostPassword);
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/women-events\/organizer\/profile-completion/, { timeout: 15000 });

    // ---------------------------------------------------------
    // TEST CASE 5 (Part 1): ACCESS CONTROL BEFORE APPROVAL
    // ---------------------------------------------------------
    await page.goto("/women-events/host/create-event");
    await expect(page).toHaveURL(/\/women-events\/organizer\/profile-completion/);

    await page.goto("/women-events/organizer/events");
    await expect(page).toHaveURL(/\/women-events\/organizer\/profile-completion/);

    const blockedApi = await page.request.post("/api/women-events/host/events/wizard", {
      headers: { origin: "http://localhost:3000" },
      data: { title: "Unauthorized Event" },
    });
    expect(blockedApi.status()).toBe(403);

    // ---------------------------------------------------------
    // TEST CASE 3: 11-SECTION PROFILE COMPLETION
    // ---------------------------------------------------------
    await page.goto("/women-events/organizer/profile-completion");
    await expect(page.getByRole("heading", { name: "Organizer Profile Completion" })).toBeVisible({ timeout: 20000 });

    // Section 1: Identity
    await page.locator("select").first().selectOption("NGO / Non-Profit");
    await page.locator('input[placeholder="e.g. Shakti Safety Foundation"]').fill(orgName);
    await page.locator('input[placeholder="e.g. NGO/MH/2020/12345"]').fill("NGO/MH/2026/9988");
    await page.locator('input[type="number"]').first().fill("6");
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // Section 2: Location + SearchableSelect
    await expect(page.getByRole("heading", { name: "2. Venue Base & Operational Location" })).toBeVisible();
    await page.locator('input[placeholder="Building, street, landmark"]').fill("42 Empowerment Plaza, Bandra West");
    await page.locator("#loc-state").click();
    await page.locator('input[placeholder="Search state or UT..."]').fill("Maharashtra");
    await page.getByRole("option", { name: "Maharashtra" }).click();
    await page.locator("#loc-city").click();
    await page.locator('input[placeholder="Search city or district..."]').fill("Mumbai");
    await page.getByRole("option", { name: "Mumbai", exact: true }).click();
    await page.locator('input[placeholder*="PIN"]').fill("400050");
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // Refresh browser & confirm persistence
    await page.reload();
    await expect(page.getByRole("heading", { name: "1. Host Identity & Organization Details" })).not.toBeVisible();
    await expect(page.getByRole("heading", { name: "3. Event Categories Offered *" })).toBeVisible();

    // Section 3: Categories
    await page.getByLabel("Women Empowerment").check();
    await page.getByLabel("Self-Defence & Safety").check();
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // Section 4: Target Audience & Modality
    await page.getByLabel("Working Women").check();
    await page.getByLabel("College Students").check();
    await page.getByLabel("Doorstep / On-Site").check();
    await page.getByLabel("Group Sessions").check();
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // Section 5: Venue Amenities
    await page.getByLabel("Women Security Staff").check();
    await page.getByLabel("CCTV Surveillance").check();
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // Section 6: Schedule
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // Section 7: Mission Bio (min 50 chars)
    await page.locator("textarea").fill(
      "We empower women across Mumbai with practical self-defense workshops, legal awareness seminars, and community safety networks.",
    );
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // Section 8: Offering & Pricing
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // Section 9: Payout
    await page.locator('input[placeholder*="okhdfcbank"]').fill("shaktie2e@okhdfcbank");
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // Section 10: Visuals & Verification Documents
    const fileInputs = page.locator('input[type="file"]');
    await fileInputs.nth(0).setInputFiles({ name: "profile.png", mimeType: "image/png", buffer: TINY_PNG });
    await expect(page.getByText("Replace Photo")).toBeVisible({ timeout: 10000 });
    await fileInputs.nth(1).setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: TINY_PNG });
    await expect(page.getByText("Replace Logo")).toBeVisible({ timeout: 10000 });
    await fileInputs.nth(2).setInputFiles({ name: "ngo-cert.png", mimeType: "image/png", buffer: TINY_PNG });
    await expect(page.getByText(/View Existing Document/)).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // Section 11: Social Media & Final Submit
    await page.locator('input[placeholder="https://organization.org"]').fill("https://shaktisafety.org");
    await page.getByRole("button", { name: "Submit for Admin Verification" }).click();
    await expect(page.getByText(/locked against edits until reviewed/i)).toBeVisible({ timeout: 15000 });

    // ---------------------------------------------------------
    // TEST CASE 4: ADMIN VERIFICATION
    // ---------------------------------------------------------
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await adminPage.goto("/admin/login");
    await adminPage.fill('input[name="email"]', ADMIN_EMAIL);
    await adminPage.fill('input[name="password"]', ADMIN_PASS);
    await adminPage.getByRole("button", { name: /Sign in/i }).click();
    await expect(adminPage).toHaveURL(/\/admin\/dashboard/, { timeout: 30000 });

    await adminPage.goto("/admin/event-hosts");
    await expect(adminPage.getByText(orgName)).toBeVisible();
    const row = adminPage.locator("tr", { hasText: orgName });
    await row.getByRole("link", { name: "View Details" }).click();
    await expect(adminPage).toHaveURL(/\/admin\/event-host-application\//, { timeout: 15000 });
    await expect(adminPage.getByText("1. Host Identity & Organization Details")).toBeVisible({ timeout: 10000 });
    await expect(adminPage.getByText("NGO/MH/2026/9988")).toBeVisible();
    await expect(adminPage.getByText("11. Social Media & Web Presence")).toBeVisible();

    await adminPage.getByRole("button", { name: "Approve Profile" }).click();
    await expect(adminPage.getByText("APPROVED").first()).toBeVisible({ timeout: 10000 });

    // ---------------------------------------------------------
    // TEST CASE 5 (Part 2): ACCESS CONTROL AFTER APPROVAL
    // ---------------------------------------------------------
    await page.goto("/women-events/organizer/dashboard");
    await expect(page.getByText("Your Event Host Studio is Unlocked!")).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: "Continue to Dashboard" }).click();

    // ---------------------------------------------------------
    // TEST CASE 6: PROFILE EDITING
    // ---------------------------------------------------------
    await page.goto("/women-events/organizer/profile-completion");
    await page.getByRole("button", { name: "Edit Profile" }).click();
    await page.getByRole("button", { name: /11\. Social Media/ }).click();
    await page.locator('input[placeholder*="instagram"]').fill("https://instagram.com/shaktisafety");
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expect(page.getByText("All 11 Profile Sections")).toBeVisible({ timeout: 10000 });

    // ---------------------------------------------------------
    // TEST CASE 7: EVENT CREATION (4-STEP WIZARD + DRAFT)
    // ---------------------------------------------------------
    await page.goto("/women-events/host/create-event");
    await expect(page.getByRole("heading", { name: "Create Event" })).toBeVisible();

    const eventTitle = `Women Self-Defense Camp ${unique}`;
    await page.locator('input[placeholder*="Urban Self-Defence"]').fill(eventTitle);
    await page.locator("textarea").fill(
      "Hands-on self-defense training, situational awareness drills, and legal rights briefing for working women and students.",
    );
    await page.getByRole("button", { name: "Continue", exact: true }).click();

    // Step 2: Date & Location (future date)
    const futureDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await page.locator('input[type="date"]').first().fill(futureDate);
    await page.locator('input[placeholder*="Auditorium"]').fill("Savitribai Phule Community Hall");
    await page.locator("#event-state").click();
    await page.locator('input[placeholder="Search state or UT..."]').fill("Maharashtra");
    await page.getByRole("option", { name: "Maharashtra" }).click();
    await page.locator("#event-city").click();
    await page.locator('input[placeholder="Search city or district..."]').fill("Mumbai");
    await page.getByRole("option", { name: "Mumbai", exact: true }).click();
    await page.getByRole("button", { name: "Continue", exact: true }).click();

    // Step 3: Fee & Capacity
    await page.getByRole("button", { name: "Continue", exact: true }).click();

    // Step 4: Banner & Save Draft
    await page.locator('input[type="file"]').setInputFiles({ name: "banner.png", mimeType: "image/png", buffer: TINY_PNG });
    await expect(page.getByText("Replace Banner")).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(page).toHaveURL(/\/women-events\/organizer\/drafts/, { timeout: 30000 });
    await expect(page.getByText(eventTitle)).toBeVisible({ timeout: 15000 });

    // Reopen draft & Publish Event directly (Phase 4 rule: no separate admin event approval)
    await page.getByRole("link", { name: /Continue/ }).first().click();
    await expect(page).toHaveURL(/draftId=/, { timeout: 15000 });
    await page.getByRole("button", { name: "Publish Event" }).click();
    await expect(page).toHaveURL(/\/women-events\/organizer\/events/, { timeout: 30000 });
    await expect(page.getByText(eventTitle)).toBeVisible();
    await expect(page.getByText("PUBLISHED").first()).toBeVisible();

    // ---------------------------------------------------------
    // TEST CASE 8: PUBLIC VISIBILITY WITHOUT EVENT-LEVEL ADMIN APPROVAL
    // ---------------------------------------------------------
    await page.goto("/women-events");
    await expect(page.getByText(eventTitle)).toBeVisible();

    // ---------------------------------------------------------
    // TEST CASE 9: NOTIFICATIONS
    // ---------------------------------------------------------
    await page.goto("/women-events/organizer/notifications");
    await expect(page.getByText("Welcome to Fight D Fear Event Host Studio")).toBeVisible();
    await expect(page.getByText("Event Published").first()).toBeVisible();

    const markAll = page.getByRole("button", { name: /Mark all as read/i });
    if (await markAll.isVisible()) {
      await markAll.click();
    }
    await page.reload();
    await expect(page.getByText("Event Published").first()).toBeVisible();

    await adminContext.close();
  });
});
