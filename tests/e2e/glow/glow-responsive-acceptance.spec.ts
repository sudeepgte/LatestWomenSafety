import { test, expect, type Page } from "@playwright/test";
import { prisma } from "../../../src/server/database/prisma";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const DEMO_PASS = process.env.DEMO_PASSWORD || "DemoPass123!";
const SALON_EMAIL = "salon@demo.fightdfear.test";
const MEMBER_EMAIL = "member@demo.fightdfear.test";
const ADMIN_EMAIL = "admin@demo.fightdfear.test";

const VIEWPORTS = [320, 375, 390, 768, 1024, 1280, 1440, 1920];

async function login(page: Page, loginUrl: string, email: string, password: string) {
  await page.context().clearCookies();
  await page.goto(`${BASE_URL}${loginUrl}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(400);
  const emailInput = page.locator('input[type="email"], input[name="email"]').first();
  if (await emailInput.count()) await emailInput.fill(email);
  else await page.locator("form input").first().fill(email);
  await page.locator('input[type="password"], input[name="password"]').first().fill(password);
  await page.locator('button[type="submit"]').first().click();

  const continueBtn = page.locator('button:has-text("Continue"), button:has-text("Go to Dashboard")').first();
  await Promise.race([
    continueBtn.waitFor({ state: "visible", timeout: 10000 }).then(async () => {
      await continueBtn.click();
    }),
    page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 12000 }),
  ]);
  await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 15000 });
}

test.describe("Glow Space 8-Viewport Responsive & Functional Acceptance", () => {
  test.setTimeout(180_000);

  test("R01: Zero horizontal overflow and zero console errors across all 8 viewports", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    // Auth routes
    for (const url of ["/salons/register", "/salons/login"]) {
      await page.goto(`${BASE_URL}${url}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(350);
      for (const width of VIEWPORTS) {
        await page.setViewportSize({ width, height: 850 });
        await page.waitForTimeout(100);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        expect(overflow, `Horizontal overflow on ${url} at ${width}px`).toBe(false);
      }
    }

    // Salon studio routes
    await login(page, "/salons/login", SALON_EMAIL, DEMO_PASS);
    for (const url of ["/salons/dashboard", "/salons/profile-completion", "/salons/services", "/salons/appointments"]) {
      await page.goto(`${BASE_URL}${url}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(450);
      for (const width of VIEWPORTS) {
        await page.setViewportSize({ width, height: 850 });
        await page.waitForTimeout(100);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        expect(overflow, `Horizontal overflow on ${url} at ${width}px`).toBe(false);
      }
    }

    // Member routes
    await login(page, "/login", MEMBER_EMAIL, DEMO_PASS);
    for (const url of ["/user/salons", "/user/bookings"]) {
      await page.goto(`${BASE_URL}${url}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(450);
      for (const width of VIEWPORTS) {
        await page.setViewportSize({ width, height: 850 });
        await page.waitForTimeout(100);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        expect(overflow, `Horizontal overflow on ${url} at ${width}px`).toBe(false);
      }
    }

    // Admin route
    await login(page, "/admin/login", ADMIN_EMAIL, DEMO_PASS);
    await page.goto(`${BASE_URL}/admin/glow-overview`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(450);
    for (const width of VIEWPORTS) {
      await page.setViewportSize({ width, height: 850 });
      await page.waitForTimeout(100);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `Horizontal overflow on /admin/glow-overview at ${width}px`).toBe(false);
    }

    expect(errors).toEqual([]);
  });

  test("F01: Cross-account RBAC & Future Appointment Completion Guard", async ({ page }) => {
    // Member cannot access provider workspace
    await login(page, "/login", MEMBER_EMAIL, DEMO_PASS);
    const memberProvRes = await page.request.get(`${BASE_URL}/api/glow/provider/workspace`);
    expect([401, 403]).toContain(memberProvRes.status());

    // Salon cannot access admin endpoint
    await login(page, "/salons/login", SALON_EMAIL, DEMO_PASS);
    const salonAdminRes = await page.request.get(`${BASE_URL}/api/admin/users`);
    expect([401, 403]).toContain(salonAdminRes.status());

    // Future appointment completion guard
    const futureConfirmed = await prisma.booking.findFirst({
      where: {
        module: "GLOW_SPACE",
        provider: { email: SALON_EMAIL },
        status: "CONFIRMED",
        startsAt: { gt: new Date() },
      },
      select: { id: true },
    });
    if (futureConfirmed) {
      const completeRes = await page.request.post(`${BASE_URL}/api/glow/provider/appointments/${futureConfirmed.id}`, {
        data: { status: "COMPLETED", reason: "" },
      });
      expect(completeRes.status()).toBe(400);
    }
  });
});
