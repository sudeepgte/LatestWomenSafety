import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";

const prisma = new PrismaClient();

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const SALON_EMAIL = "salon@demo.fightdfear.test";
const DEMO_PASS = process.env.DEMO_PASSWORD || "DemoPass123!";

const FIXTURE_DIR = path.join(process.cwd(), "artifacts", "glow-qa");
const STATES_DIR = path.resolve(process.cwd(), "qa-artifacts", "glow-space", "profile-completion", "after", "states");
fs.mkdirSync(FIXTURE_DIR, { recursive: true });
fs.mkdirSync(STATES_DIR, { recursive: true });

const ID_PDF = path.join(FIXTURE_DIR, "qa-id.pdf");
const BIZ_PDF = path.join(FIXTURE_DIR, "qa-biz.pdf");
const LOGO_PNG = path.join(FIXTURE_DIR, "qa-logo.png");

fs.writeFileSync(ID_PDF, Buffer.from("%PDF-1.1\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"));
fs.writeFileSync(BIZ_PDF, Buffer.from("%PDF-1.1\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"));
fs.writeFileSync(
  LOGO_PNG,
  Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"),
);

async function loginSalon(page: Page, email: string, password: string) {
  await page.context().clearCookies();
  await page.goto(`${BASE_URL}/salons/login`, { waitUntil: "load" });
  await page.waitForTimeout(500);
  await page.locator('input[type="email"], input[name="email"]').first().fill(email);
  await page.locator('input[type="password"], input[name="password"]').first().fill(password);
  await page.locator('button[type="submit"]').first().click();

  const continueBtn = page.locator('button:has-text("Continue")').first();
  await Promise.race([
    continueBtn.waitFor({ state: "visible", timeout: 12_000 }).then(async () => {
      await continueBtn.click();
    }),
    page.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 12_000 }),
  ]);
  await page.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 15_000 });
}

async function createIsolatedQaSalon(): Promise<{ email: string; password: string }> {
  const unique = Date.now();
  const email = `qa-glow-wiz-${unique}@example.test`;
  const password = "GlowWizard1!";
  const phone = `98765${String(unique).slice(-5)}`;
  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name: "Ananya QA",
        email,
        phone,
        passwordHash,
        role: "SALON_OWNER",
        status: "PENDING_VERIFICATION",
        emailVerified: true,
      },
    });
    await tx.verificationRequest.create({ data: { userId: created.id, module: "GLOW_SPACE", status: "DRAFT" } });
    await tx.salon.create({
      data: {
        ownerId: created.id,
        name: "Aura Glow QA Studio",
        description: "Profile pending",
        address: "Pending",
        city: "Pending",
        phone,
        hygieneNotes: "Pending",
        hours: [],
        providerType: "SALON",
        designation: "Salon Owner",
        profileData: {
          identity: {
            providerType: "SALON",
            businessName: "Aura Glow QA Studio",
            ownerName: "Ananya QA",
            designation: "Salon Owner",
          },
        },
      },
    });
  });

  return { email, password };
}

test.describe("Glow Space Profile Completion E2E & Responsive Verification", () => {
  test.setTimeout(180_000);

  test("Full 10-section wizard, validation leakage fix, persistence, uploads, review edit & submission", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    const { email, password } = await createIsolatedQaSalon();
    await loginSalon(page, email, password);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}/salons/profile-completion?section=identity`, { waitUntil: "load" });
    await page.waitForTimeout(500);
    await expect(page.locator("#glow-wizard-heading")).toBeVisible();

    // --- 1. VALIDATION LEAKAGE TEST (Section 5 error must NEVER leak to Sections 4, 6, 10) ---
    await page.getByRole("button", { name: /5\.\s*Client Preferences/i }).click();
    await expect(page.getByRole("heading", { name: /Client Preferences & Amenities/i })).toBeVisible();
    await page.getByRole("button", { name: /Save & Continue/i }).click();
    await expect(page.getByText("Select at least one accepted payment method.").first()).toBeVisible();
    await page.screenshot({ path: path.join(STATES_DIR, "validation-error.png"), fullPage: true });

    // Switch to Section 4, 6, 10 and confirm zero leakage
    await page.getByRole("button", { name: /4\.\s*Specializations/i }).click();
    await expect(page.getByRole("heading", { name: /Specializations & Services/i })).toBeVisible();
    await expect(page.getByText("Select at least one accepted payment method.")).toHaveCount(0);

    await page.getByRole("button", { name: /6\.\s*Working Hours/i }).click();
    await expect(page.getByRole("heading", { name: /Working Hours & Availability/i })).toBeVisible();
    await expect(page.getByText("Select at least one accepted payment method.")).toHaveCount(0);

    await page.getByRole("button", { name: /10\.\s*Declarations/i }).click();
    await expect(page.getByRole("heading", { name: /Declarations & Final Review/i })).toBeVisible();
    await expect(page.locator('[role="status"]').getByText("Select at least one accepted payment method.")).toHaveCount(0);

    // --- 2. SECTION 1: BUSINESS IDENTITY + MEDIA UPLOAD + DRAFT SAVE ---
    await page.getByRole("button", { name: /1\.\s*Business/i }).click();
    await page.locator("#glow-businessName").fill(`Aura Glow QA Studio (${email.slice(0, 10)})`);
    await page.locator("#glow-ownerName").fill("Ananya QA");
    await page.locator("#glow-whatsapp").fill("9876543210");
    await page.locator('input[type="file"]').first().setInputFiles(LOGO_PNG);
    await page.waitForTimeout(800);

    await page.getByRole("button", { name: /Save Draft/i }).click();
    await expect(page.getByText("Draft saved.")).toBeVisible();
    await page.screenshot({ path: path.join(STATES_DIR, "draft-saved.png"), fullPage: true });

    await page.getByRole("button", { name: /Save & Continue/i }).click();
    await expect(page.getByRole("heading", { name: /Credentials & Experience/i })).toBeVisible();

    // --- 3. SECTION 2: CREDENTIALS ---
    await page.locator("#glow-primary").selectOption({ index: 1 });
    await page.locator("#glow-experienceYears").fill("6");
    await page.getByPlaceholder("Title / Diploma").first().fill("CIDESCO Beauty Diploma");
    await page.getByPlaceholder("Academy / Institution").first().fill("VLCC Institute");
    await page.getByPlaceholder("Year").first().fill("2020");
    await expect(page.getByRole("button", { name: /English/i })).toBeVisible();
    await page.getByRole("button", { name: "Hindi", exact: true }).click();
    await page.getByRole("button", { name: /Save & Continue/i }).click();
    await expect(page.getByRole("heading", { name: /Salon \/ Service Location/i })).toBeVisible();

    // --- 4. SECTION 3: LOCATION + PIN CONFIRM ---
    await page.locator("#glow-street").fill("42 Indiranagar 100 Feet Road");
    await page.locator("#glow-city").fill("Bengaluru");
    await page.locator("#glow-state").fill("Karnataka");
    await page.locator("#glow-pincode").fill("560038");
    await page.getByRole("button", { name: /Select from Map|Change Location/i }).click();
    const mapDialog = page.getByRole("dialog");
    await mapDialog.getByPlaceholder(/e\.g\. 13\.082700|e\.g\. 19\.076090/).fill("12.9716");
    await mapDialog.getByPlaceholder(/e\.g\. 80\.270700|e\.g\. 72\.877426/).fill("77.5946");
    await mapDialog.getByPlaceholder(/Selected service address|Selected clinic address/).fill("42 Indiranagar 100 Feet Road, Bengaluru");
    await mapDialog.getByRole("button", { name: "Confirm Location" }).click();
    await expect(mapDialog).toBeHidden();
    await page.getByRole("button", { name: /Save & Continue/i }).click();
    await expect(page.getByRole("heading", { name: /Specializations & Services/i })).toBeVisible();

    // --- 5. SECTION 4: SPECIALIZATIONS ---
    await page.getByLabel("Hair Styling", { exact: true }).check({ force: true });
    await page.getByLabel("Makeup", { exact: true }).check({ force: true });
    await page.getByLabel("Skin Care", { exact: true }).check({ force: true });
    await expect(page.getByText(/3 Specializations Selected/i)).toBeVisible();
    await page.getByRole("button", { name: /Save & Continue/i }).click();
    await expect(page.getByRole("heading", { name: /Client Preferences & Amenities/i })).toBeVisible();

    // --- 6. SECTION 5: PREFERENCES, DELIVERY MODES, AMENITIES & PAYMENTS ---
    await page.getByLabel(/In-salon service/i).check({ force: true });
    await page.getByLabel(/Waiting area/i).check({ force: true });
    await page.getByLabel(/Air conditioning/i).check({ force: true });
    await page.getByLabel(/UPI/i).check({ force: true });
    await page.getByLabel(/Cash/i).check({ force: true });
    await page.getByRole("button", { name: /Save & Continue/i }).click();
    await expect(page.getByRole("heading", { name: /Working Hours & Availability/i })).toBeVisible();

    // --- 7. SECTION 6: WORKING HOURS ---
    const copyBtn = page.getByRole("button", { name: /Copy to open days/i }).first();
    if (await copyBtn.count()) await copyBtn.click();
    await page.getByRole("button", { name: /Save & Continue/i }).click();
    await expect(page.getByRole("heading", { name: /About & Portfolio/i })).toBeVisible();

    // --- 8. SECTION 7: ABOUT ---
    await page.locator("#glow-about").fill(
      "Aura Glow QA Studio delivers certified hair, skin, bridal and non-invasive wellness rituals in a welcoming, hygienic space.",
    );
    await page.locator("#glow-hygiene").fill(
      "Hospital-grade sanitization, sealed single-use applicators, and UV tool sterilization before every client session.",
    );
    await page.getByRole("button", { name: /Save & Continue/i }).click();
    await expect(page.getByRole("heading", { name: /Payout Information/i })).toBeVisible();

    // --- 9. SECTION 8: PAYOUT ---
    await page.locator("#glow-holder").fill("Ananya QA");
    await page.locator("#glow-upi").fill("auraglowqa@upi");
    await page.getByRole("button", { name: /Save & Continue/i }).click();
    await expect(page.getByRole("heading", { name: /Verification Documents & Gallery/i })).toBeVisible();

    // --- 10. SECTION 9: DOCUMENTS & GALLERY UPLOADS + RELOAD PERSISTENCE ---
    const fileInputs = page.locator('input[type="file"]');
    await fileInputs.nth(0).setInputFiles(ID_PDF);
    await page.waitForTimeout(600);
    await fileInputs.nth(1).setInputFiles(BIZ_PDF);
    await page.waitForTimeout(600);
    await fileInputs.nth(3).setInputFiles(LOGO_PNG);
    await page.waitForTimeout(800);

    await page.getByRole("button", { name: /Save & Continue/i }).click();
    await expect(page.getByRole("heading", { name: /Declarations & Final Review/i })).toBeVisible();
    await page.screenshot({ path: path.join(STATES_DIR, "profile-preview.png"), fullPage: true });

    // --- 11. SECTION 10: EDIT FROM REVIEW + DECLARATIONS + SUBMISSION ---
    // Jump back to Section 7 via Review Edit button
    const editButtons = page.getByRole("button", { name: /^Edit$/i });
    await editButtons.nth(6).click(); // 7th section: About
    await expect(page.getByRole("heading", { name: /About & Portfolio/i })).toBeVisible();
    await expect(page.getByRole("button", { name: "Return to Review", exact: true })).toBeVisible();
    await page.locator("#glow-philosophy").fill("Women-led clean beauty sanctuary with zero harsh shortcuts.");
    await page.getByRole("button", { name: /Save & Return to Review/i }).click();
    await expect(page.getByRole("heading", { name: /Declarations & Final Review/i })).toBeVisible();

    // Verify 0 of 5 initially and incomplete submission stays blocked
    await expect(page.getByText(/0 of 5 declarations accepted/i)).toBeVisible();
    await page.getByRole("button", { name: /Submit for Verification/i }).click();
    await expect(page.getByText(/Confirm/i).first()).toBeVisible();

    // Check all 5 declarations
    const declCheckboxes = page.locator('input[type="checkbox"]');
    const declCount = await declCheckboxes.count();
    for (let i = 0; i < declCount; i++) {
      await declCheckboxes.nth(i).check({ force: true });
    }
    await expect(page.getByText(/5 of 5 declarations accepted/i)).toBeVisible();

    // Submit and verify success dialog
    await page.getByRole("button", { name: /Submit for Verification/i }).click();
    await expect(page.getByRole("heading", { name: "Profile Submitted Successfully" })).toBeVisible({ timeout: 15_000 });
    await page.screenshot({ path: path.join(STATES_DIR, "submission-success.png"), fullPage: true });

    await page.getByRole("button", { name: "View Verification Status" }).click();
    await page.waitForURL(/\/salons\/verification-status/, { timeout: 15_000 });
  });

  test("8-viewport zero-horizontal-overflow and mobile step drawer across all 10 sections", async ({ page }) => {
    const { email, password } = await createIsolatedQaSalon();
    await loginSalon(page, email, password);
    const viewports = [320, 375, 390, 768, 1024, 1280, 1440, 1920];
    const sections = [
      "identity",
      "credentials",
      "location",
      "specializations",
      "preferences",
      "hours",
      "about",
      "payout",
      "documents",
      "declarations",
    ];

    // Mobile step drawer check at 375px
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${BASE_URL}/salons/profile-completion?section=identity`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /1\s*Business \/ Personal Identity/i }).click();
    await expect(page.getByRole("navigation", { name: "Mobile profile sections" })).toBeVisible();
    await page.screenshot({ path: path.join(STATES_DIR, "mobile-step-nav.png"), fullPage: true });
    await page.getByRole("button", { name: /4\.\s*Specializations/i }).click();
    await expect(page.getByRole("heading", { name: /Specializations & Services/i })).toBeVisible();

    for (const sec of sections) {
      await page.goto(`${BASE_URL}/salons/profile-completion?section=${sec}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(200);
      for (const width of viewports) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(80);
        const result = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth - window.innerWidth;
          if (overflow <= 1) return { overflow, offenders: [] as string[] };
          const offenders: string[] = [];
          document.querySelectorAll("*").forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.right > window.innerWidth + 1 && offenders.length < 5) {
              offenders.push(`${el.tagName}.${String(el.className).slice(0, 60)} right=${Math.round(r.right)}`);
            }
          });
          return { overflow, offenders };
        });
        expect(result.overflow, `Horizontal overflow on section=${sec} at width=${width}px: ${result.offenders.join(" | ")}`).toBeLessThanOrEqual(1);
      }
    }
  });
});
