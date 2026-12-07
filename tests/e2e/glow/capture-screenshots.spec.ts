import fs from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";
import { prisma } from "../../../src/server/database/prisma";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const PHASE = process.env.CAPTURE_PHASE === "after" ? "after" : "before";
const ROOT_OUT = path.resolve(process.cwd(), "qa-artifacts", "glow-space", PHASE);

const DEMO_PASS = process.env.DEMO_PASSWORD || "DemoPass123!";
const SALON_EMAIL = "salon@demo.fightdfear.test";
const MEMBER_EMAIL = "member@demo.fightdfear.test";
const ADMIN_EMAIL = "admin@demo.fightdfear.test";

for (const sub of ["desktop", "tablet", "mobile", "modals", "states"]) {
  fs.mkdirSync(path.join(ROOT_OUT, sub), { recursive: true });
}

async function login(page: Page, loginUrl: string, email: string, password: string) {
  await page.context().clearCookies();
  await page.goto(`${BASE_URL}${loginUrl}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  const emailInput = page.locator('input[type="email"], input[name="email"]').first();
  if (await emailInput.count()) {
    await emailInput.fill(email);
  } else {
    await page.locator("form input").first().fill(email);
  }
  await page.locator('input[type="password"], input[name="password"]').first().fill(password);
  await page.locator('button[type="submit"]').first().click();

  // Handle SuccessDialog ("Continue" / "Go to Dashboard") if shown
  const continueBtn = page.locator('button:has-text("Continue"), button:has-text("Go to Dashboard"), a:has-text("Go to Dashboard")').first();
  await Promise.race([
    continueBtn.waitFor({ state: "visible", timeout: 10000 }).then(async () => {
      await continueBtn.click();
    }),
    page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 12000 }),
  ]);
  await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 15000 });
  await page.waitForTimeout(600);
}

async function snapAllViewports(page: Page, url: string, filename: string, fullPage = true) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE_URL}${url}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(ROOT_OUT, "desktop", filename), fullPage });

  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(ROOT_OUT, "tablet", filename), fullPage });

  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(ROOT_OUT, "mobile", filename), fullPage });

  await page.setViewportSize({ width: 1440, height: 900 });
}

test.describe(`Glow Space ${PHASE.toUpperCase()} Screenshot Capture`, () => {
  test.setTimeout(180_000);

  test("01 Auth Pages", async ({ page }) => {
    await snapAllViewports(page, "/salons/register", "04-salon-register.png");
    await snapAllViewports(page, "/salons/login", "05-salon-login.png");
    await snapAllViewports(page, "/salons/forgot-password", "06-salon-forgot-password.png");
    await snapAllViewports(page, "/salons/reset-password", "07-salon-reset-password.png");

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}/salons/login`, { waitUntil: "domcontentloaded" });
    await page.locator('button[type="submit"]').first().click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(ROOT_OUT, "states", "login-validation.png"), fullPage: true });
  });

  test("02 Salon Owner Studio", async ({ page }) => {
    await login(page, "/salons/login", SALON_EMAIL, DEMO_PASS);
    await snapAllViewports(page, "/salons/dashboard", "08-salon-dashboard.png");
    await snapAllViewports(page, "/salons/profile-completion", "10-profile-completion.png");
    await snapAllViewports(page, "/salons/profile", "11-salon-profile.png");
    await snapAllViewports(page, "/salons/verification-status", "12-verification-status.png");
    await snapAllViewports(page, "/salons/services", "13-salon-services.png");
    await snapAllViewports(page, "/salons/packages", "14-salon-packages.png");
    await snapAllViewports(page, "/salons/staff", "15-salon-staff.png");
    await snapAllViewports(page, "/salons/availability", "16-salon-availability.png");
    await snapAllViewports(page, "/salons/calendar", "17-salon-calendar.png");
    await snapAllViewports(page, "/salons/appointments", "18-salon-appointments.png");
    await snapAllViewports(page, "/salons/customers", "19-salon-customers.png");
    await snapAllViewports(page, "/salons/messages", "20-salon-messages.png");
    await snapAllViewports(page, "/salons/earnings", "21-salon-earnings.png");
    await snapAllViewports(page, "/salons/transactions", "22-salon-transactions.png");
    await snapAllViewports(page, "/salons/reviews", "23-salon-reviews.png");
    await snapAllViewports(page, "/salons/notifications", "24-salon-notifications.png");
    await snapAllViewports(page, "/salons/help", "25-salon-help.png");

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}/salons/services`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(600);
    const addServiceBtn = page.getByRole("button", { name: /add service/i }).first();
    if (await addServiceBtn.isVisible().catch(() => false)) {
      await addServiceBtn.click();
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(ROOT_OUT, "modals", "add-service-modal.png"), fullPage: false });
    }
  });

  test("03 Member Marketplace, Profile, Bookings & Checkout", async ({ page }) => {
    const demoSalon = await prisma.salon.findFirst({
      where: { owner: { email: SALON_EMAIL } },
      select: { id: true },
    });
    expect(demoSalon?.id).toBeTruthy();

    await login(page, "/login", MEMBER_EMAIL, DEMO_PASS);
    await snapAllViewports(page, "/user/salons", "01-glow-salons-marketplace.png");
    await snapAllViewports(page, "/user/stylists", "02-glow-stylists-marketplace.png");
    await snapAllViewports(page, `/user/salon/view/${demoSalon!.id}`, "03-glow-public-profile.png");
    await snapAllViewports(page, "/user/bookings", "26-member-bookings.png");

    const pendingGlowOrder = await prisma.paymentOrder.findFirst({
      where: { module: "GLOW_SPACE", user: { email: MEMBER_EMAIL } },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (pendingGlowOrder?.id) {
      await snapAllViewports(page, `/payments/checkout?orderId=${pendingGlowOrder.id}`, "27-booking-checkout.png");
    }
  });

  test("04 Admin Glow Space Operations", async ({ page }) => {
    await login(page, "/admin/login", ADMIN_EMAIL, DEMO_PASS);
    await snapAllViewports(page, "/admin/glow-overview", "28-admin-glow-overview.png");
    await snapAllViewports(page, "/admin/pending-providers", "29-admin-pending-providers.png");
    await snapAllViewports(page, "/admin/verified-salons", "30-admin-verified-salons.png");
    await snapAllViewports(page, "/admin/suspended-salons", "31-admin-suspended-salons.png");
    await snapAllViewports(page, "/admin/glow-services", "32-admin-glow-services.png");
    await snapAllViewports(page, "/admin/glow-packages", "33-admin-glow-packages.png");
    await snapAllViewports(page, "/admin/glow-appointments", "34-admin-glow-appointments.png");
    await snapAllViewports(page, "/admin/glow-reviews", "35-admin-glow-reviews.png");
  });
});
