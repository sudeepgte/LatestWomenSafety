import { test, expect } from "@playwright/test";

const BASE_URL = "http://localhost:3000";
const DEMO_PASS = "DemoPass123!";

test.describe("Women Lawyers Module - Flagship E2E Verification", () => {
  test("1. Marketplace & Discovery: search, filters, and advocate card details", async ({ page }) => {
    await page.goto(`${BASE_URL}/lawyers`);
    await expect(page).toHaveTitle(/Women Lawyers/i);

    // Verify editorial hero elements
    await expect(page.locator("h1")).toContainText("Trusted Legal Guidance");
    await expect(page.locator("text=Dedicated Women Legal Counsel")).toBeVisible();

    // Verify search input
    const searchInput = page.locator('input[name="q"]');
    await expect(searchInput).toBeVisible();

    // Verify advocate cards are loaded from PostgreSQL
    const cards = page.locator("a:has-text('View Profile & Book Consultation')");
    await expect(cards.first()).toBeVisible();
    const count = await cards.count();
    expect(count).toBeGreaterThanOrEqual(1);

    // Filter by city
    await page.fill('input[name="city"]', "Mumbai");
    await page.click('button:has-text("Find Advocates")');
    await expect(page).toHaveURL(/city=Mumbai/);
    await expect(page.locator("text=Bar Verified").first()).toBeVisible();
  });

  test("2. Public Lawyer Profile & Sticky Booking Panel", async ({ page }) => {
    await page.goto(`${BASE_URL}/lawyers`);
    await page.locator("a:has-text('View Profile & Book Consultation')").first().click();
    await page.waitForLoadState("networkidle");

    // Profile elements
    await expect(page.locator("text=Bar Council Verified").first()).toBeVisible();
    await expect(page.locator("text=Professional Biography")).toBeVisible();
    await expect(page.locator("text=Licensure & Bar Credentials")).toBeVisible();

    // Sticky consultation booking panel
    await expect(page.locator("text=Request Consultation")).toBeVisible();
    await expect(page.locator("text=100% Confidential Client Intake")).toBeVisible();
  });

  test("3. Lawyer Authentication & Registration split-screen design", async ({ page }) => {
    await page.goto(`${BASE_URL}/lawyer/login`);
    await expect(page.locator("h1")).toContainText("Your Expertise. Her Strength.");
    await expect(page.locator("text=LEGAL ADVOCACY NETWORK")).toBeVisible();
    await expect(page.locator('input[name="email"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();

    await page.goto(`${BASE_URL}/lawyer/register`);
    await expect(page.locator("h1")).toContainText("Apply as a Women Lawyer");
    await expect(page.locator("text=BAR COUNCIL VERIFIED PARTNER NETWORK")).toBeVisible();
  });

  test("4. Lawyer Login & Workspace Dashboard Access", async ({ page }) => {
    await page.goto(`${BASE_URL}/lawyer/login`);
    await page.fill('input[type="email"]', "lawyer@demo.fightdfear.test");
    await page.fill('input[type="password"]', DEMO_PASS);
    await page.click('button:has-text("Sign In to Workspace")');

    // Wait for redirect to Lawyer dashboard
    await page.waitForURL(/\/lawyer\/dashboard/, { timeout: 15_000 });
    await expect(page.locator("h1")).toContainText("Advocate");
    await expect(page.locator("text=Legal Practice Workspace")).toBeVisible();

    // Verify key practice management metrics
    await expect(page.locator("span.text-xs.font-bold.uppercase:has-text('Active Matters')")).toBeVisible();
    await expect(page.locator("span.text-xs.font-bold.uppercase:has-text('Authorized Clients')")).toBeVisible();
    await expect(page.locator("span.text-xs.font-bold.uppercase:has-text('Total Consults')")).toBeVisible();
  });

  test("5. Comprehensive Lawyer Onboarding Workflow & Section Steps", async ({ page }) => {
    await page.goto(`${BASE_URL}/lawyer/login`);
    await page.fill('input[name="email"]', "pending.lawyer.1@demo.fightdfear.test");
    await page.fill('input[name="password"]', DEMO_PASS);
    await page.click('button:has-text("Sign In to Workspace"), button:has-text("Sign in")');
    await page.waitForURL(/\/lawyer\/dashboard|\/partner/, { timeout: 15_000 });

    await page.goto(`${BASE_URL}/lawyer/profile-completion`);
    await expect(page.locator("h1")).toContainText("Complete Your Professional Legal Profile");

    // Check step items in left navigation
    await expect(page.getByRole("button", { name: "Bar Council Enrollment" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Legal Qualifications" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Practice Areas & Scope" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Chambers & Office" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Credential Documents" })).toBeVisible();

    // Verify Save Draft action works
    const saveDraftBtn = page.locator('button:has-text("Save Draft")');
    await expect(saveDraftBtn).toBeVisible();
    await saveDraftBtn.click();
    await expect(page.locator("text=Your application draft has been securely updated.")).toBeVisible();
  });

  test("6. Admin Lawyer Management & Credential Review Queue", async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', "admin@demo.fightdfear.test");
    await page.fill('input[name="password"]', DEMO_PASS);
    await page.click('button:has-text("Sign In to Workspace"), button:has-text("Sign in")');
    await page.waitForURL(/\/dashboard|\/admin/, { timeout: 15_000 });

    // Navigate to Admin Lawyer overview
    await page.goto(`${BASE_URL}/admin/lawyer-overview`);
    await expect(page.locator("h1")).toContainText("lawyer overview");
    await expect(page.locator("text=Active Legal Matters")).toBeVisible();

    // Navigate to pending lawyers queue
    await page.goto(`${BASE_URL}/admin/pending-lawyers`);
    await expect(page.locator("table")).toBeVisible();
  });

  test("7. Member Legal Consultations Portal View", async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', "member@demo.fightdfear.test");
    await page.fill('input[name="password"]', DEMO_PASS);
    await page.click('button:has-text("Sign In to Workspace"), button:has-text("Sign in")');
    await page.waitForURL(/\/dashboard/, { timeout: 15_000 });

    await page.goto(`${BASE_URL}/lawyers/consultations`);
    await expect(page.locator("h1")).toContainText("My Legal Appointments");
    await expect(page.locator("text=CONFIDENTIAL LEGAL COUNSEL")).toBeVisible();
  });
});
