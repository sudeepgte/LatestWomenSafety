import { test, expect, type Page } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const SALON_EMAIL = "qa-glow-salon-0701@example.test";
const SALON_PASS = "GlowTest1!";
const ADMIN_EMAIL = "admin@demo.fightdfear.test";
const DEMO_PASS = process.env.DEMO_PASSWORD || "DemoPass123!";
const MEMBER_EMAIL = "member@demo.fightdfear.test";

const fixtureDir = path.join(process.cwd(), "artifacts", "glow-qa");
mkdirSync(fixtureDir, { recursive: true });
writeFileSync(path.join(fixtureDir, "id.pdf"), Buffer.from("%PDF-1.1\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"));
writeFileSync(
  path.join(fixtureDir, "cover.png"),
  Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"),
);

async function saveAndContinue(page: Page, nextHeading: string) {
  await page.getByRole("button", { name: "Save & Continue" }).click();
  const heading = page.getByRole("heading", { name: nextHeading });
  try {
    await expect(heading).toBeVisible({ timeout: 12_000 });
  } catch (error) {
    const messages = await page.locator("p").filter({ hasText: /.+/ }).allTextContents();
    const useful = messages.filter((line) => /must|required|select|enter|upload|confirm|accept|valid|cannot/i.test(line));
    throw new Error(`Did not reach "${nextHeading}". ${useful.join(" | ") || String(error)}`);
  }
}

async function signInSalon(page: Page) {
  await page.context().clearCookies();
  await page.goto("/salons/login");
  await page.getByLabel("Registered email").fill(SALON_EMAIL);
  await page.locator('input[type="password"]').fill(SALON_PASS);
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page.getByRole("heading", { name: "Login Successful" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL(/\/salons\/(profile-completion|dashboard|verification-status)/);
  await expect(page.locator("h1").first()).toBeVisible();
}

async function loginPortal(page: Page, email: string, password: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.locator('input[type="email"], input[name="email"]').first().fill(email);
  await page.locator('input[type="password"]').first().fill(password);
  await page.locator('button[type="submit"]').click();
  const continueBtn = page.getByRole("button", { name: /Continue/i });
  await Promise.race([
    page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 20_000 }),
    continueBtn.waitFor({ state: "visible", timeout: 20_000 }),
  ]);
  if (await continueBtn.isVisible().catch(() => false)) await continueBtn.click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"));
}

test("Glow Space salon lifecycle in the browser", async ({ page }) => {
  test.setTimeout(300_000);
  page.setDefaultTimeout(20_000);
  await signInSalon(page);
  if (!page.url().includes("verification-status") && !page.url().includes("/salons/dashboard")) {
  await page.goto("/salons/profile-completion?section=location");
  await expect(page).toHaveURL(/section=location/);
  await expect(page.getByRole("heading", { name: "Salon / Service Location" })).toBeVisible();
  await page.locator("#glow-street").fill("12 Rose Street, Anna Nagar");
  await page.locator("#glow-state").fill("Tamil Nadu");
  await page.locator("#glow-city").fill("Chennai");
  await page.locator("#glow-pincode").fill("600040");
  await page.getByRole("button", { name: /Select from Map|Change Location/ }).click();
  const mapDialog = page.getByRole("dialog");
  await mapDialog.getByPlaceholder(/e\.g\. 13\.082700|e\.g\. 19\.076090/).fill("13.0827");
  await mapDialog.getByPlaceholder(/e\.g\. 80\.270700|e\.g\. 72\.877426/).fill("80.2707");
  await mapDialog.getByPlaceholder(/Selected service address|Selected clinic address/).fill("12 Rose Street, Anna Nagar, Chennai");
  await mapDialog.getByRole("button", { name: "Confirm Location" }).click();
  await expect(mapDialog).toBeHidden();
  await saveAndContinue(page, "Specializations & Services");
  await page.getByLabel("Hair Styling").check();
  await saveAndContinue(page, "Client Preferences & Amenities");
  await page.getByLabel("In-salon service").check();
  await page.getByLabel("UPI").check();
  await saveAndContinue(page, "Working Hours & Availability");
  await saveAndContinue(page, "About & Portfolio");
  await page.locator("#glow-about").fill("QA Rose Atelier offers non-medical hair styling and grooming for women in a clean studio setting with trained stylists.");
  await page.locator("#glow-hygiene").fill("Tools are cleaned between appointments and stations are sanitised before each guest.");
  await saveAndContinue(page, "Payout Information");
  await page.locator("#glow-upi").fill("qa.rose@upi");
  await saveAndContinue(page, "Verification Documents & Gallery");
  await page.getByLabel("Government identity proof").setInputFiles(path.join(fixtureDir, "id.pdf"));
  await expect(page.getByText(/GOVERNMENT_ID/)).toBeVisible();
  await page.getByLabel("Business registration").setInputFiles(path.join(fixtureDir, "id.pdf"));
  await expect(page.getByText(/BUSINESS_REGISTRATION/)).toBeVisible();
  await page.getByLabel("Portfolio image").setInputFiles(path.join(fixtureDir, "cover.png"));
  await expect(page.getByRole("button", { name: "Set as Cover" })).toBeVisible();
  await page.getByRole("button", { name: "Set as Cover" }).click();
  await page.getByRole("button", { name: "Save & Continue" }).click();
  await expect(page.getByRole("heading", { name: "Declarations & Final Review" })).toBeVisible();
  for (const label of [
    "I confirm the professional and business information is accurate.",
    "I am authorized to provide the uploaded credentials and portfolio images.",
    "I accept the Fight D Fear Glow Space Partner Terms.",
    "I will follow applicable professional hygiene and safety requirements.",
    "I will protect customer privacy and confidentiality.",
  ]) {
    await page.getByLabel(label).check();
  }
  await page.getByRole("button", { name: "Submit for Verification" }).click();
  await expect(page.getByRole("heading", { name: "Profile Submitted Successfully" })).toBeVisible({ timeout: 20_000 });
  }

  await loginPortal(page, ADMIN_EMAIL, DEMO_PASS);
  await page.goto("/admin/pending-providers");
  await expect(page.getByRole("heading", { name: /PENDING REVIEW/i })).toBeVisible();
  const pendingRow = page.locator("tr", { hasText: "QA Rose Atelier" });
  if (await pendingRow.count()) {
    await pendingRow.getByRole("link", { name: "View Application" }).click();
    const approve = page.getByRole("button", { name: "Approve Profile" });
    if (await approve.isEnabled()) {
      await approve.click();
      await expect(page.getByText(/Decision saved: APPROVED/i)).toBeVisible({ timeout: 20_000 });
    }
  } else {
    await page.goto("/admin/verified-salons");
    await expect(page.getByRole("heading", { name: "APPROVED" })).toBeVisible();
    await expect(page.locator("tr", { hasText: "QA Rose Atelier" })).toBeVisible();
  }

  await signInSalon(page);
  await page.goto("/salons/services");
  await expect(page.getByRole("heading", { name: "Service catalogue" })).toBeVisible();
  if (!(await page.getByRole("heading", { name: "Hair Styling" }).count())) {
    await page.getByRole("button", { name: "Add Service" }).click();
    await page.locator('input[name="name"]').fill("Hair Styling");
    await page.locator('textarea[name="description"]').fill("Cut and style for everyday wear.");
    await page.locator('input[name="durationMin"]').fill("45");
    await page.locator('input[name="price"]').fill("1200");
    await page.getByRole("button", { name: "Save Service" }).click();
  }
  await expect(page.getByRole("heading", { name: "Hair Styling" }).first()).toBeVisible();

  await loginPortal(page, MEMBER_EMAIL, DEMO_PASS);
  await page.goto("/user/salons");
  await expect(page.locator("article", { hasText: "QA Rose Atelier" })).toBeVisible();
  await page.locator("article", { hasText: "QA Rose Atelier" }).getByRole("link", { name: "Book Appointment" }).click();
  await expect(page.locator("#book")).toBeVisible();
  await page.getByRole("button", { name: "Show available times" }).click();
  await page.getByRole("button", { name: /· Studio/ }).first().click();
  await page.getByRole("button", { name: "Reserve Appointment" }).click();
  await expect(page.getByRole("heading", { name: "Appointment Reserved Successfully" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Continue to Payment" }).click();
  await page.waitForURL(/\/payments\/checkout\?orderId=/);
  await page.getByRole("button", { name: /Confirm Sandbox Payment/i }).click();
  await expect(page.getByRole("heading", { name: "Payment Successful!" })).toBeVisible({ timeout: 20_000 });
});

test("future Glow Space appointment cannot be completed", async ({ page }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(20_000);
  await signInSalon(page);
  await page.goto("/salons/appointments");
  await expect(page.getByRole("heading", { name: "Appointments" })).toBeVisible();
  await page.getByRole("button", { name: /Hair Styling/ }).first().click();
  const accept = page.getByRole("button", { name: "Accept" });
  if (await accept.isVisible()) {
    await accept.click();
    await expect(page.getByText("Appointment updated.")).toBeVisible();
    await page.getByRole("button", { name: /Hair Styling/ }).first().click();
  }
  await page.getByRole("button", { name: "Mark as Completed" }).click();
  await expect(page.getByRole("heading", { name: "Confirm completion" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm Completion" }).click();
  await expect(page.getByText(/cannot be marked completed|after it starts/i)).toBeVisible();
});

test("member can see the paid Glow booking and download the invoice", async ({ page }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(20_000);
  await loginPortal(page, MEMBER_EMAIL, DEMO_PASS);
  await page.goto("/user/bookings");
  await expect(page.getByRole("heading", { name: "My Glow Space bookings" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hair Styling" }).first()).toBeVisible();
  await expect(page.getByText(/PAID/).first()).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download Invoice" }).first().click();
  const download = await downloadPromise;
  const saved = path.join(fixtureDir, "invoice-download");
  await download.saveAs(saved);
  expect(download.suggestedFilename().length).toBeGreaterThan(3);
});
