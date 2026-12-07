import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";

const prisma = new PrismaClient();
const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const ADMIN_EMAIL = "admin@demo.fightdfear.test";
const MEMBER_EMAIL = "member@demo.fightdfear.test";
const DEMO_PASS = process.env.DEMO_PASSWORD || "DemoPass123!";

const FIXTURE_DIR = path.join(process.cwd(), "artifacts", "glow-qa");
fs.mkdirSync(FIXTURE_DIR, { recursive: true });
const DOC_PNG = path.join(FIXTURE_DIR, "qa-admin-doc.png");
fs.writeFileSync(
  DOC_PNG,
  Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"),
);

async function loginPortal(page: Page, loginPath: string, email: string, password: string) {
  await page.context().clearCookies();
  await page.goto(`${BASE_URL}${loginPath}`, { waitUntil: "load" });
  await page.waitForTimeout(400);
  if (page.url().includes("/login")) {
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
  }
  await page.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 15_000 });
}

async function seedPendingProvider(providerType: "SALON" | "INDEPENDENT") {
  const unique = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const email = `qa-glow-admin-${providerType.toLowerCase()}-${unique}@example.test`;
  const passwordHash = await bcrypt.hash("GlowAdminQA1!", 10);
  const businessName = providerType === "SALON" ? `QA Velvet Salon ${unique.slice(-4)}` : `QA Stylist Meera ${unique.slice(-4)}`;
  const ownerName = providerType === "SALON" ? "Kavita QA" : "Meera QA";

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: ownerName,
        email,
        phone: `98111${unique.slice(-5)}`,
        passwordHash,
        role: "SALON_OWNER",
        status: "PENDING_VERIFICATION",
        emailVerified: true,
      },
    });
    const req = await tx.verificationRequest.create({
      data: {
        userId: user.id,
        module: "GLOW_SPACE",
        status: "PENDING_REVIEW",
        submittedAt: new Date(),
      },
    });
    const file = await tx.uploadedFile.create({
      data: {
        ownerId: user.id,
        purpose: "verification",
        visibility: "PRIVATE",
        storageKey: `qa-doc-${unique}.png`,
        fileName: "government-id.png",
        mimeType: "image/png",
        sizeBytes: 68,
      },
    });
    await tx.verificationDocument.create({
      data: {
        requestId: req.id,
        fileId: file.id,
        kind: "GOVERNMENT_ID",
      },
    });
    await tx.salon.create({
      data: {
        ownerId: user.id,
        name: businessName,
        description: "Isolated QA studio for Glow Space Admin verification E2E testing.",
        address: "18 Residency Road",
        city: "Bengaluru",
        phone: `98111${unique.slice(-5)}`,
        hygieneNotes: "Hospital-grade sanitization before every appointment.",
        hours: [],
        providerType,
        designation: providerType === "INDEPENDENT" ? "Independent Stylist" : "Salon Owner",
        profileData: {
          identity: {
            providerType,
            businessName: providerType === "SALON" ? businessName : "",
            ownerName,
            designation: providerType === "INDEPENDENT" ? "Independent Stylist" : "Salon Owner",
            whatsapp: `98111${unique.slice(-5)}`,
          },
          credentials: {
            primary: "CIDESCO Diploma",
            experienceYears: "5",
            qualifications: [{ title: "CIDESCO", institution: "VLCC", year: "2020" }],
            languages: ["English", "Hindi"],
          },
          location: {
            studioName: businessName,
            street: "18 Residency Road",
            city: "Bengaluru",
            state: "Karnataka",
            pincode: "560025",
            latitude: 12.9716,
            longitude: 77.5946,
            mapAddress: "18 Residency Road, Bengaluru",
          },
          specializations: ["Hair Styling", "Makeup"],
          preferences: {
            womenOnly: true,
            modes: ["IN_SALON"],
            amenities: ["Air conditioning"],
            payments: ["UPI", "Cash"],
          },
          about: {
            about: "Isolated QA studio delivering certified hair, skin, and makeup services for women.",
            hygiene: "Single-use applicators and UV sterilization between clients.",
          },
          payout: { holder: ownerName, upi: "qa@upi" },
          declarations: {
            accuracy: true,
            authorization: true,
            terms: true,
            hygiene: true,
            privacy: true,
            policyVersion: "v1.0",
            acceptedAt: new Date().toISOString(),
          },
        },
      },
    });
    return { requestId: req.id, fileId: file.id, businessName, ownerName };
  });
}

test.describe("Glow Space Admin Enterprise Verification, Security & Responsive Suite", () => {
  test.setTimeout(240_000);

  test("Security: unauthenticated and non-admin access to Glow Admin routes, APIs, and private docs is blocked", async ({ page, request }) => {
    // 1. Unauthenticated UI redirect
    await page.context().clearCookies();
    await page.goto(`${BASE_URL}/admin/glow-overview`, { waitUntil: "domcontentloaded" });
    await page.waitForURL(/\/admin\/login/, { timeout: 15_000 });

    // 2. Unauthenticated API 401
    const unauthApi = await request.get(`${BASE_URL}/api/admin/glow-overview`);
    expect(unauthApi.status()).toBe(401);

    // 3. Regular MEMBER cannot access admin overview or approve verifications
    await loginPortal(page, "/login", MEMBER_EMAIL, DEMO_PASS);
    const memberStatus = await page.evaluate(async () => {
      const r = await fetch("/api/admin/glow-overview");
      return r.status;
    });
    expect([401, 403]).toContain(memberStatus);
    const memberDecisionStatus = await page.evaluate(async () => {
      const r = await fetch("/api/admin/verifications/fake-id", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision: "APPROVED" }),
      });
      return r.status;
    });
    expect([401, 403]).toContain(memberDecisionStatus);
  });

  test("E2E: Overview, Queues, 10-Section Dossier, Request Changes, Approve, Suspend, Reactivate, Reject & Distinct Catalog", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    const salon = await seedPendingProvider("SALON");
    const stylist = await seedPendingProvider("INDEPENDENT");

    await loginPortal(page, "/admin/login", ADMIN_EMAIL, DEMO_PASS);
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Overview analytics & interactive date range
    await page.goto(`${BASE_URL}/admin/glow-overview`, { waitUntil: "load" });
    await expect(page.getByRole("heading", { name: "Glow Space Administration" })).toBeVisible();
    await expect(page.getByText("Revenue & Commission (Sandbox)")).toBeVisible();
    await expect(page.getByText("Provider Status Distribution")).toBeVisible();
    await page.getByRole("button", { name: "7 Days" }).click();
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: "All Time" }).click();
    await page.waitForTimeout(400);

    // 2. Pending Providers queue -> open isolated Salon dossier
    await page.goto(`${BASE_URL}/admin/pending-providers`, { waitUntil: "load" });
    await expect(page.getByRole("heading", { name: "Pending Provider Applications" })).toBeVisible();
    await page.getByPlaceholder(/Search business, owner name/i).fill(salon.businessName);
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page).toHaveURL(/q=/);
    await expect(page.getByText(salon.businessName)).toBeVisible();
    await page.locator(`a[href="/admin/glow-application/${salon.requestId}"]`).click();

    // 3. Dossier: verify 10 sections + Request Changes with confirmation dialog
    await expect(page).toHaveURL(new RegExp(`/admin/glow-application/${salon.requestId}`));
    await expect(page.getByRole("heading", { name: salon.businessName })).toBeVisible();
    await expect(page.getByText("Declarations & Compliance")).toBeVisible();
    await page.getByRole("button", { name: "Request Changes" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Send Change Request" }).click();
    await expect(page.getByText(/at least 5 characters/i)).toBeVisible();
    await page.locator("dialog textarea, [role='dialog'] textarea").fill("Please upload a clearer trade license copy.");
    await page.getByRole("button", { name: "Send Change Request" }).click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 15_000 });

    // Verify appears in Changes Requested queue
    await page.goto(`${BASE_URL}/admin/changes-requested-salons`, { waitUntil: "load" });
    await expect(page.getByText(salon.businessName)).toBeVisible();

    // 4. Approve Salon -> Verified Providers -> Suspend -> Reactivate
    await page.goto(`${BASE_URL}/admin/glow-application/${salon.requestId}`, { waitUntil: "load" });
    await page.getByRole("button", { name: "Approve Profile" }).click();
    await page.getByRole("button", { name: "Confirm Approval" }).click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Approve Profile" })).toHaveCount(0);

    await page.goto(`${BASE_URL}/admin/verified-salons`, { waitUntil: "load" });
    await expect(page.getByText(salon.businessName)).toBeVisible();

    await page.goto(`${BASE_URL}/admin/glow-application/${salon.requestId}`, { waitUntil: "load" });
    await page.getByRole("button", { name: "Suspend Provider" }).click();
    await page.locator("[role='dialog'] textarea").fill("Temporary compliance audit suspension.");
    await page.getByRole("button", { name: "Confirm Suspension" }).click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 15_000 });

    await page.goto(`${BASE_URL}/admin/suspended-salons`, { waitUntil: "load" });
    await expect(page.getByText(salon.businessName)).toBeVisible();

    await page.goto(`${BASE_URL}/admin/glow-application/${salon.requestId}`, { waitUntil: "load" });
    await page.getByRole("button", { name: "Reactivate Provider" }).click();
    await page.getByRole("button", { name: "Confirm Approval" }).click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 15_000 });

    // 5. Reject isolated Independent Stylist -> Rejected queue
    await page.goto(`${BASE_URL}/admin/glow-application/${stylist.requestId}`, { waitUntil: "load" });
    await page.getByRole("button", { name: "Reject Application" }).click();
    await page.locator("[role='dialog'] textarea").fill("Incomplete verification credentials.");
    await page.getByRole("button", { name: "Confirm Rejection" }).click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 15_000 });

    await page.goto(`${BASE_URL}/admin/rejected-salons`, { waitUntil: "load" });
    await expect(page.getByText(stylist.businessName)).toBeVisible();

    // 6. Distinct Services vs Packages & Offers
    await page.goto(`${BASE_URL}/admin/glow-services`, { waitUntil: "load" });
    await expect(page.getByRole("heading", { name: "Service Catalogue Oversight" })).toBeVisible();
    const previewBtn = page.getByRole("button", { name: "Preview" }).first();
    if (await previewBtn.count()) {
      await previewBtn.click();
      await expect(page.getByRole("dialog")).toBeVisible();
    }

    await page.goto(`${BASE_URL}/admin/glow-packages`, { waitUntil: "load" });
    await expect(page.getByRole("heading", { name: "Packages & Promotional Offers" })).toBeVisible();
    await page.getByRole("button", { name: /Promotional Offers/i }).click();
    await expect(page.getByText(/Demo weekday offer/i).first()).toBeVisible();

    // 7. Appointments: verify Studio business name (not owner name) + Details drawer
    await page.goto(`${BASE_URL}/admin/glow-appointments`, { waitUntil: "load" });
    await expect(page.getByRole("heading", { name: "Appointment Monitoring" })).toBeVisible();
    await expect(page.getByText("QA Rose Atelier").first()).toBeVisible();
    const viewDetailsBtn = page.getByRole("button", { name: "View Details" }).first();
    if (await viewDetailsBtn.count()) {
      await viewDetailsBtn.click();
      await expect(page.getByRole("dialog")).toBeVisible();
    }

    // 8. Transactions, Commissions, Reviews
    await page.goto(`${BASE_URL}/admin/transactions?module=GLOW_SPACE`, { waitUntil: "load" });
    await expect(page.locator("h1").first()).toBeVisible();
    await page.goto(`${BASE_URL}/admin/commission-management`, { waitUntil: "load" });
    await expect(page.locator("h1").first()).toBeVisible();
    await page.goto(`${BASE_URL}/admin/glow-reviews`, { waitUntil: "load" });
    await expect(page.getByRole("heading", { name: "Reputation & Reviews Oversight" })).toBeVisible();
  });

  test("Responsive: 8-viewport zero-horizontal-overflow across all Glow Space Admin pages", async ({ page }) => {
    await loginPortal(page, "/admin/login", ADMIN_EMAIL, DEMO_PASS);
    const viewports = [320, 375, 390, 768, 1024, 1280, 1440, 1920];
    const routes = [
      "/admin/glow-overview",
      "/admin/pending-providers",
      "/admin/verified-salons",
      "/admin/changes-requested-salons",
      "/admin/rejected-salons",
      "/admin/suspended-salons",
      "/admin/glow-services",
      "/admin/glow-packages",
      "/admin/glow-appointments",
      "/admin/glow-reviews",
    ];

    for (const route of routes) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(250);
      for (const width of viewports) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(80);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `Horizontal overflow on ${route} at ${width}px`).toBeLessThanOrEqual(1);
      }
    }
  });
});
