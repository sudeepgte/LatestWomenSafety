import { test, expect } from "@playwright/test";

const BASE_URL = process.env.PLAYWRIGHT_TEST_BASE_URL || "http://localhost:3000";
const DEMO_PASS = "DemoPass123!";

test.describe("Women Lawyers Lifecycle & Alternative Workflows", () => {
  test.describe.configure({ mode: "serial" });

  test("1. Member books a consultation and initiates legal matter", async ({ page }) => {
    // Member login
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', "member@demo.fightdfear.test");
    await page.fill('input[name="password"]', DEMO_PASS);
    await page.click('button:has-text("Sign in")');
    await page.waitForURL(/\/dashboard/, { timeout: 15_000 });

    // Go to Lawyers directory
    await page.goto(`${BASE_URL}/lawyers`);
    await expect(page.locator("h1")).toContainText("Trusted Legal Guidance");

    // Click on View Profile & Book Consultation for first verified advocate
    const viewBtn = page.locator("a:has-text('View Profile & Book Consultation')").first();
    await expect(viewBtn).toBeVisible();
    await viewBtn.click();
    await page.waitForURL(/\/lawyers\/view\//, { timeout: 15_000 });

    // Select consultation mode if present
    const onlineModeBtn = page.getByRole("button", { name: "Online Consultation" });
    if (await onlineModeBtn.isVisible()) {
      await onlineModeBtn.click();
    }

    // Wait for open slots to load and book first slot
    const slotButton = page.locator('div[class*="flex-wrap"] button').first();
    await expect(slotButton).toBeVisible({ timeout: 15_000 });
    await slotButton.scrollIntoViewIfNeeded();
    await slotButton.click();
    await page.waitForTimeout(500);

    // Fill in required privileged legal intake fields
    const descField = page.locator('textarea[placeholder*="Briefly state your key legal question"]');
    if (await descField.isVisible()) {
      await descField.fill("Urgent matrimonial legal advice required regarding family property dispute.");
    }

    // Proceed to reserve & checkout
    const bookBtn = page.getByRole("button", { name: "Proceed to Secure Consultation" });
    await expect(bookBtn).toBeEnabled();
    await bookBtn.click();

    await page.waitForURL(/\/payments\/checkout/, { timeout: 20_000 });
    await expect(page.getByRole("heading", { name: "Checkout" })).toBeVisible();

    // Click Confirm sandbox payment
    const pay = page.getByRole("button", { name: "Confirm sandbox payment" });
    await expect(pay).toBeEnabled();
    await pay.click();
    await expect(page.locator("text=Booking confirmed!")).toBeVisible();

    // Verify member legal consultations portal
    await page.goto(`${BASE_URL}/lawyers/consultations`);
    await expect(page.locator("h1")).toContainText("My Legal Appointments");
  });

  test("2. Lawyer reviews Legal Matter file, documents, and updates status", async ({ page }) => {
    // Login as Adv. Sunita Patil
    await page.goto(`${BASE_URL}/lawyer/login`);
    await page.fill('input[name="email"]', "lawyer.04@demo.fightdfear.test");
    await page.fill('input[name="password"]', DEMO_PASS);
    await page.click('button:has-text("Sign in")');
    await page.waitForURL(/\/lawyer\/dashboard|\/partner/, { timeout: 15_000 });

    // Go to Legal Matters dashboard
    await page.goto(`${BASE_URL}/lawyer/dashboard/legal-matters`);
    await expect(page.locator("h1")).toContainText("Confidential Legal Matters");

    // Open the latest legal matter file
    const matterRow = page.locator('a[href*="/lawyer/dashboard/legal-matters/"]').first();
    await expect(matterRow).toBeVisible();
    await matterRow.click();
    await page.waitForURL(/\/lawyer\/dashboard\/legal-matters\//, { timeout: 15_000 });

    // Verify dossier elements
    await expect(page.locator("text=Matter Summary & Scope")).toBeVisible();
    await expect(page.locator("text=Conflict Cleared").or(page.locator("text=Potential Conflict Review")).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Matter Participants" })).toBeVisible();
    await expect(page.locator("text=Open Confidential Chat")).toBeVisible();

    // Test updating matter status to ACTIVE
    const statusSelect = page.locator("select").first();
    if (await statusSelect.isVisible()) {
      await statusSelect.selectOption("ACTIVE");
      const saveBtn = page.locator('button:has-text("Save Changes")');
      if (await saveBtn.isVisible()) {
        await saveBtn.click();
        await expect(page.locator("text=Legal matter dossier updated successfully.")).toBeVisible();
      }
    }
  });

  test("3. Lawyer manages consultations: schedule view and client actions", async ({ page }) => {
    await page.goto(`${BASE_URL}/lawyer/login`);
    await page.fill('input[name="email"]', "lawyer.04@demo.fightdfear.test");
    await page.fill('input[name="password"]', DEMO_PASS);
    await page.click('button:has-text("Sign in")');
    await page.waitForURL(/\/lawyer\/dashboard|\/partner/, { timeout: 15_000 });

    // Consultations list
    await page.goto(`${BASE_URL}/lawyer/dashboard/consultations`);
    await expect(page.locator("h1")).toContainText("Legal Consultations");
    await expect(page.locator("p:has-text('Client Management')").first()).toBeVisible();

    // Clients directory
    await page.goto(`${BASE_URL}/lawyer/dashboard/clients`);
    await expect(page.locator("h1")).toContainText("Authorized Clients");

    // Availability planner
    await page.goto(`${BASE_URL}/lawyer/dashboard/availability`);
    await expect(page.locator("h1")).toContainText("Consultation Availability");

    // Earnings and Financial ledger
    await page.goto(`${BASE_URL}/lawyer/dashboard/earnings`);
    await expect(page.locator("h1")).toContainText("Earnings & Settlement Bookkeeping");
  });

  test("4. Admin audits Lawyer consults, Matters queue, and ledger", async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[name="email"]', "admin@demo.fightdfear.test");
    await page.fill('input[name="password"]', DEMO_PASS);
    await page.click('button:has-text("Sign in")');
    await page.waitForURL(/\/dashboard|\/admin/, { timeout: 15_000 });

    // Lawyer Consultations audit
    await page.goto(`${BASE_URL}/admin/lawyer-consultations`);
    await expect(page.locator("h1")).toContainText("lawyer consultations");

    // Lawyer Matters audit
    await page.goto(`${BASE_URL}/admin/lawyer-matters`);
    await expect(page.locator("h1")).toContainText("lawyer matters");
  });
});
