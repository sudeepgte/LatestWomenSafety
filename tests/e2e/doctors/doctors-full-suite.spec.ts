import { test, expect } from "@playwright/test";

test.describe.serial("Women Doctors Module E2E Test Suite", () => {
  const timestamp = Date.now();
  const doctorEmail = `dr.ananya.${timestamp}@fightdfear.test`;
  const memberEmail = `member.priya.${timestamp}@fightdfear.test`;
  const doctorPhone = `9${Math.floor(100000000 + Math.random() * 900000000)}`;
  const memberPhone = `9${Math.floor(100000000 + Math.random() * 900000000)}`;
  const password = "TestPassword123!";

  test("Phase 1: Homepage and Partner Navigation", async ({ page }) => {
    await page.goto("http://localhost:3000/");
    await expect(page).toHaveTitle(/Fight D Fear/);
    
    // Check Women Doctors card
    await expect(page.locator("a[href='/doctors']").first()).toBeVisible();

    // Navigate to /doctors
    await page.goto("http://localhost:3000/doctors");
    await expect(page).toHaveTitle(/Women Doctors/);
    await expect(page.locator("h1")).toContainText("Expert Care. Trusted Women Doctors.");

    // Navigate to /partner
    await page.goto("http://localhost:3000/partner");
    await expect(page.locator("a[href='/doctors/register']").first()).toBeVisible();
    await expect(page.locator("a[href='/doctors/login']").first()).toBeVisible();
  });

  test("Phase 2 & 3: Doctor Registration and Onboarding Profile Flow", async ({ page }) => {
    // Register doctor
    await page.goto("http://localhost:3000/doctors/register");
    await page.fill('input[name="name"]', `Dr. Ananya ${timestamp}`);
    await page.fill('input[name="email"]', doctorEmail);
    await page.fill('input[name="phone"]', doctorPhone);
    await page.fill('input[name="password"]', password);

    // Show password test
    await page.check('input[name="show"]');
    const type = await page.locator('input[name="password"]').getAttribute("type");
    expect(type).toBe("text");

    await page.click('button[type="submit"]');

    // OTP verification
    await page.waitForURL(/\/verify-otp/);
    const url = new URL(page.url());
    const devOtp = url.searchParams.get("devOtp");
    expect(devOtp).toBeTruthy();

    await page.fill('input[name="code"]', devOtp!);
    await page.click('button[type="submit"]');

    // Wait for redirect to profile completion or partner page
    await page.waitForURL(/\/doctors\/profile-completion|\/partner/);

    // Navigate to profile completion if not already there
    if (!page.url().includes("/doctors/profile-completion")) {
      await page.goto("http://localhost:3000/doctors/profile-completion");
    }
    await expect(page.locator("h1")).toContainText("Complete your professional profile");

    // Fill Step 0: Personal & Contact
    await page.click("text=Save & Continue");

    // Fill Step 1: Medical Registration
    await page.fill('input[placeholder="MCI-2018-987654"]', "MCI-123456");
    await page.click("text=Save & Continue");

    // Step 2: Education & Degrees
    await page.click("text=Save & Continue");

    // Step 3: Specialization & Scope
    await page.fill('textarea[placeholder*="Provide a detailed clinical overview"]', "Playwright automated test doctor dedicated to women healthcare, clinical excellence and wellness.");
    await page.click("text=Save & Continue");

    // Step 4: Clinical Experience
    await page.click("text=Save & Continue");

    // Step 5: Clinic & Practice
    await page.fill('input[placeholder="Suite 401, Healthcare Towers, 14th Road"]', "456 Test Road, Indiranagar");
    await page.click("text=Save & Continue");

    // Step 6: Consultation Modes & Fees
    await page.click("text=Save & Continue");

    // Step 7: Credential Documents
    await page.setInputFiles('input[accept*=".pdf"]', {
      name: "test-doc.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4 test synthetic document"),
    });
    await page.click("text=Save & Continue");

    // Step 8: Settlement & Banking (Optional)
    await page.click("text=Save & Continue");

    // Step 9: Declarations & Submit
    await page.click("text=Submit for Verification");

    // Should redirect to verification status
    await page.waitForURL(/\/doctors\/verification-status/);
    await expect(page.locator("text=Verification under review").first()).toBeVisible();
  });

  test("Phase 4: Admin Verification Approval", async ({ page }) => {
    // Clear cookies before admin login so doctor session does not interfere
    await page.context().clearCookies();

    // Admin login
    await page.goto("http://localhost:3000/admin/login");
    await page.fill('input[name="email"]', "admin@demo.fightdfear.test");
    await page.fill('input[name="password"]', "DemoPass123!");
    await page.click('button[type="submit"]');
    
    // Wait for URL to reach admin dashboard
    await page.waitForURL(/\/admin\/dashboard/, { timeout: 15000 });

    // Go to pending doctors
    await page.goto("http://localhost:3000/admin/pending-doctors");
    const applicantRow = page.locator("tr", { hasText: doctorEmail });
    await expect(applicantRow).toBeVisible();

    await applicantRow.getByRole("link", { name: "Review application" }).click();

    // Approve doctor
    page.on("dialog", (dialog) => dialog.accept("Approved via automated test"));
    await page.click("text=APPROVED");
    await expect(page.locator("text=Profile verified").first()).toBeVisible();
  });

  test("Phase 5 & 6: Approved Doctor Dashboard and Availability", async ({ page }) => {
    // Clear cookies before doctor login
    await page.context().clearCookies();

    // Login as approved doctor
    await page.goto("http://localhost:3000/doctors/login");
    await page.fill('input[name="email"]', doctorEmail);
    await page.fill('input[name="password"]', password);
    await page.click('button[type="submit"]');

    await page.waitForURL(/\/doctors\/dashboard/);
    await expect(page.locator("h1")).toContainText("Welcome back");
    await expect(page.locator("text=Verification under review")).not.toBeVisible();

    // Save the suggested weekday schedule, including Friday.
    await page.goto("http://localhost:3000/doctors/dashboard/availability");
    await page.getByRole("button", { name: "Save weekly availability" }).click();
    await expect(page.locator("text=Availability saved.")).toBeVisible();

    // Check calendar
    await page.goto("http://localhost:3000/doctors/dashboard/calendar");
    await expect(page.locator("h1")).toContainText("Calendar");
  });

  test("Phase 7 & 8: Member Registration, Marketplace Discovery and Booking", async ({ page }) => {
    // Clear cookies before member registration
    await page.context().clearCookies();

    // Member register
    await page.goto("http://localhost:3000/register");
    await page.fill('input[name="name"]', "Priya Automated");
    await page.fill('input[name="email"]', memberEmail);
    await page.fill('input[name="phone"]', memberPhone);
    await page.fill('input[name="password"]', password);
    await page.click('button[type="submit"]');

    await page.waitForURL(/\/verify-otp/);
    const url = new URL(page.url());
    const devOtp = url.searchParams.get("devOtp");
    expect(devOtp).toBeTruthy();

    await page.fill('input[name="code"]', devOtp!);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/);

    // Discover Doctor
    await page.goto(`http://localhost:3000/doctors?q=${timestamp}`);
    await expect(page.locator(`text=Dr. Ananya ${timestamp}`).first()).toBeVisible();

    // View Profile
    await page.locator("a", { hasText: "Book appointment" }).first().click();
    await expect(page.locator("text=Choose a time")).toBeVisible();

    // Wait for open slots to load and book first slot
    const slotButton = page.getByRole("button", { name: /am|pm/i }).first();
    await expect(slotButton).toBeVisible({ timeout: 15000 });
    await slotButton.click();
    await page.getByRole("button", { name: "Book appointment" }).click();

    // Reached checkout
    await page.waitForURL(/\/payments\/checkout/);
    await expect(page.getByRole("heading", { name: "Checkout" })).toBeVisible();
    const pay = page.getByRole("button", { name: "Confirm sandbox payment" });
    await expect(pay).toBeEnabled();
    await pay.click();
    await expect(page.locator("text=Booking confirmed!")).toBeVisible();

    // Member Appointments
    await page.goto("http://localhost:3000/doctors/myAppointments");
    await expect(page.locator(`text=Dr. Ananya ${timestamp}`).first()).toBeVisible();
    await expect(page.locator("text=confirmed").first()).toBeVisible();
  });

  test("Phase 14 & 15: Responsive & Security Access Controls", async ({ page }) => {
    // Viewport responsive test - 375px
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("http://localhost:3000/doctors");
    await expect(page.locator("h1")).toBeVisible();

    // Viewport responsive test - 768px
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("http://localhost:3000/partner");
    await expect(page.locator("h2:has-text('Women Doctors')")).toBeVisible();

    // Security check: unauthenticated access to admin redirects to login
    await page.context().clearCookies();
    await page.goto("http://localhost:3000/admin/dashboard");
    await expect(page).toHaveURL(/login/);

    // Security check: unauthenticated access to doctor dashboard redirects to login
    await page.goto("http://localhost:3000/doctors/dashboard");
    await expect(page).toHaveURL(/login/);
  });
});
