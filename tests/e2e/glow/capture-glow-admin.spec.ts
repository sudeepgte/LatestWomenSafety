import fs from "node:fs";
import path from "node:path";
import { test, type Page } from "@playwright/test";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const PHASE = process.env.CAPTURE_PHASE === "after" ? "after" : "before";
const ROOT = path.resolve(process.cwd(), "qa-artifacts", "glow-space-admin", PHASE);

const ADMIN_EMAIL = "admin@demo.fightdfear.test";
const DEMO_PASS = process.env.DEMO_PASSWORD || "DemoPass123!";

for (const sub of ["desktop", "tablet", "mobile"]) {
  fs.mkdirSync(path.join(ROOT, sub), { recursive: true });
}

const ROUTES: Array<{ route: string; file: string }> = [
  { route: "/admin/glow-overview", file: "01-glow-overview.png" },
  { route: "/admin/pending-providers", file: "02-pending-providers.png" },
  { route: "/admin/verified-salons", file: "03-verified-salons.png" },
  { route: "/admin/changes-requested-salons", file: "04-changes-requested-salons.png" },
  { route: "/admin/rejected-salons", file: "05-rejected-salons.png" },
  { route: "/admin/suspended-salons", file: "06-suspended-salons.png" },
  { route: "/admin/glow-services", file: "07-glow-services.png" },
  { route: "/admin/glow-packages", file: "08-glow-packages.png" },
  { route: "/admin/glow-appointments", file: "09-glow-appointments.png" },
  { route: "/admin/transactions?module=GLOW_SPACE", file: "10-glow-transactions.png" },
  { route: "/admin/commission-management", file: "11-glow-commissions.png" },
  { route: "/admin/glow-reviews", file: "12-glow-reviews.png" },
];

async function loginAdmin(page: Page) {
  await page.context().clearCookies();
  await page.goto(`${BASE_URL}/admin/login`, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  if (page.url().includes("/login")) {
    await page.locator('input[type="email"], input[name="email"]').first().fill(ADMIN_EMAIL);
    await page.locator('input[type="password"], input[name="password"]').first().fill(DEMO_PASS);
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

test.describe(`Glow Space Admin ${PHASE.toUpperCase()} Capture`, () => {
  test.setTimeout(240_000);

  test("Capture all Glow Space Admin pages across desktop, tablet, and mobile", async ({ page }) => {
    await loginAdmin(page);

    for (const item of ROUTES) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`${BASE_URL}${item.route}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(ROOT, "desktop", item.file), fullPage: true });

      await page.setViewportSize({ width: 768, height: 1024 });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(ROOT, "tablet", item.file), fullPage: true });

      await page.setViewportSize({ width: 375, height: 812 });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(ROOT, "mobile", item.file), fullPage: true });
    }

    // Also capture an actual Application Details page if any provider exists
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}/admin/pending-providers`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(500);
    const appLink = page.locator('a[href*="/admin/glow-application/"]').first();
    if (await appLink.count()) {
      const href = await appLink.getAttribute("href");
      if (href) {
        await page.goto(`${BASE_URL}${href}`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(600);
        await page.screenshot({ path: path.join(ROOT, "desktop", "13-glow-application-detail.png"), fullPage: true });
        await page.setViewportSize({ width: 768, height: 1024 });
        await page.waitForTimeout(200);
        await page.screenshot({ path: path.join(ROOT, "tablet", "13-glow-application-detail.png"), fullPage: true });
        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(200);
        await page.screenshot({ path: path.join(ROOT, "mobile", "13-glow-application-detail.png"), fullPage: true });
      }
    }
  });
});
