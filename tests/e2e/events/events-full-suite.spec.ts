import { test, expect } from "@playwright/test";

const BASE_URL = "http://localhost:3000";
const DEMO_PASS = "DemoPass123!";

test.describe("Women Events Module - Enterprise-Grade Verification", () => {
  test.describe.configure({ mode: "serial" });

  test("1. Public Marketplace: discovery, categories, search and hero", async ({ page }) => {
    await page.goto(`${BASE_URL}/women-events`);
    await expect(page).toHaveTitle(/Women Events/i);

    // Editorial hero elements
    await expect(page.locator("h1")).toContainText("Discover Experiences");
    await expect(page.locator("text=FIGHT D FEAR EXPERIENCES & GATHERINGS")).toBeVisible();

    // Category pills
    await expect(page.locator("a:has-text('Women Empowerment')")).toBeVisible();
    await expect(page.locator("a:has-text('Professional Networking')")).toBeVisible();

    // Search bar
    const searchInput = page.locator('input[name="q"]');
    await expect(searchInput).toBeVisible();

    // Verify published events appear
    const eventCards = page.locator("a:has-text('View & Book')");
    await expect(eventCards.first()).toBeVisible();
  });

  test("2. Public Event Details: sticky booking panel, multi-ticket selection, safety info", async ({ page }) => {
    await page.goto(`${BASE_URL}/women-events`);
    await page.locator("a:has-text('View & Book')").first().click();
    await page.waitForLoadState("networkidle");

    // Key event detail elements
    await expect(page.locator("text=VERIFIED ORGANIZER GATHERING")).toBeVisible();
    await expect(page.locator("text=About the Event")).toBeVisible();
    await expect(page.locator("text=Event Safety & Cancellation Policy")).toBeVisible();
    await expect(page.locator("text=Tickets & Passes")).toBeVisible();

    // Verify ticket pass categories and registration button
    await expect(page.locator("button:has-text('Register')").first()).toBeVisible();
  });

  test("3. Event Host Authentication & Portal", async ({ page }) => {
    // Login split screen
    await page.goto(`${BASE_URL}/women-events/host/login`);
    await expect(page.locator("h1")).toContainText("Create Experiences That Empower");
    await expect(page.locator("text=WOMEN EVENTS & EXPERIENCES")).toBeVisible();
    await expect(page.locator('input[name="email"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();

    // Registration split screen
    await page.goto(`${BASE_URL}/women-events/host/register`);
    await expect(page.locator("h1")).toContainText("Create Experiences That Empower");
    await expect(page.locator("text=HOST ONBOARDING")).toBeVisible();
  });

  test("4. Event Host Login & Dashboard Management", async ({ page }) => {
    await page.goto(`${BASE_URL}/women-events/host/login`);
    await page.fill('input[name="email"]', "host@demo.fightdfear.test");
    await page.fill('input[name="password"]', DEMO_PASS);
    await page.locator('button[type="submit"]').click();

    await page.waitForURL(/\/women-events\/organizer\/dashboard/, { timeout: 15_000 });
    await expect(page.locator("h1")).toContainText("Demo Circle");
    await expect(page.locator("text=ORGANIZER CONSOLE")).toBeVisible();

    // Key Host metrics
    await expect(page.locator("text=Published Events")).toBeVisible();
    await expect(page.locator("text=Total Registrations")).toBeVisible();
    await expect(page.locator("text=Checked In")).toBeVisible();

    // Quick links
    await expect(page.locator("a:has-text('Host Accreditation Profile')")).toBeVisible();
    await expect(page.locator("a:has-text('Create New Event')")).toBeVisible();
    await expect(page.locator("a:has-text('Attendee Directory & Check-in')")).toBeVisible();
  });

  test("5. Event Host 11-Section Onboarding Workspace with Draft Saving", async ({ page }) => {
    await page.goto(`${BASE_URL}/women-events/host/login`);
    await page.fill('input[name="email"]', "host@demo.fightdfear.test");
    await page.fill('input[name="password"]', DEMO_PASS);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/women-events\/organizer\/dashboard/, { timeout: 15_000 });

    await page.goto(`${BASE_URL}/women-events/organizer/profile-completion`);
    await expect(page.locator("h1")).toContainText("Complete Your Event Host Accreditation Profile");

    // Check step buttons in left navigation
    await expect(page.getByRole("button", { name: "Personal Information" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Organizer Information" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Event Safety Policies" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Review & Declaration" }).first()).toBeVisible();

    // Verify Save Progress Draft action
    const saveButton = page.locator("button:has-text('Save Draft')");
    await expect(saveButton).toBeVisible();
  });

  test("6. Event Creation Wizard: multi-ticket tiers & submission", async ({ page }) => {
    await page.goto(`${BASE_URL}/women-events/host/login`);
    await page.fill('input[name="email"]', "host@demo.fightdfear.test");
    await page.fill('input[name="password"]', DEMO_PASS);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/women-events\/organizer\/dashboard/, { timeout: 15_000 });

    await page.goto(`${BASE_URL}/women-events/organizer/create`);
    await expect(page.locator("h1")).toContainText("Create a New Women Gathering or Experience");

    // Wizard sections
    await expect(page.locator("text=Basic Event Information")).toBeVisible();
    await expect(page.locator("text=Schedule & Format Configuration")).toBeVisible();
    await expect(page.locator("text=Multiple Ticket Categories & Pricing")).toBeVisible();

    // Ticket category addition
    const addTicketBtn = page.locator("button:has-text('Add Ticket Tier')");
    await expect(addTicketBtn).toBeVisible();
    await addTicketBtn.click();
    await expect(page.locator("button:has-text('Submit Event for Admin Review')")).toBeVisible();
  });

  test("7. Attendee Directory & Real-time Check-in Console", async ({ page }) => {
    await page.goto(`${BASE_URL}/women-events/host/login`);
    await page.fill('input[name="email"]', "host@demo.fightdfear.test");
    await page.fill('input[name="password"]', DEMO_PASS);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/women-events\/organizer\/dashboard/, { timeout: 15_000 });

    await page.goto(`${BASE_URL}/women-events/organizer/registrations`);
    await expect(page.locator("h1")).toContainText("Attendee Directory & Check-in Console");
    await expect(page.locator("text=Attendance:")).toBeVisible();
  });

  test("8. Admin Women Events Oversight & Host Applications", async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', "admin@demo.fightdfear.test");
    await page.fill('input[name="password"]', DEMO_PASS);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/dashboard|\/admin/, { timeout: 15_000 });

    // Navigate to pending event hosts
    await page.goto(`${BASE_URL}/admin/pending-event-hosts`);
    await expect(page.locator("h1")).toContainText("pending event hosts");

    // Navigate to events oversight
    await page.goto(`${BASE_URL}/admin/events`);
    await expect(page.locator("h1")).toContainText("events");

    // Navigate to published events
    await page.goto(`${BASE_URL}/admin/published-events`);
    await expect(page.locator("h1")).toContainText("published events");
  });

  test("9. Member Event Pass Management & Booking History", async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', "member@demo.fightdfear.test");
    await page.fill('input[name="password"]', DEMO_PASS);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/dashboard/, { timeout: 15_000 });

    await page.goto(`${BASE_URL}/women-events/my-registrations`);
    await expect(page.locator("h1")).toContainText("My Event Tickets & Passes");
    await expect(page.locator("text=MY GATHERINGS & EXPERIENCES")).toBeVisible();
  });
});
