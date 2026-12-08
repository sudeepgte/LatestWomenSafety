import fs from "node:fs";
import path from "node:path";
import { test, type Page } from "@playwright/test";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const PHASE = process.env.CAPTURE_PHASE === "after" ? "after" : "before";
const ROOT = path.resolve(process.cwd(), "qa-artifacts", "glow-space", "profile-completion", PHASE);

const SALON_EMAIL = "salon@demo.fightdfear.test";
const DEMO_PASS = process.env.DEMO_PASSWORD || "DemoPass123!";

for (const sub of ["desktop", "tablet", "mobile"]) {
  fs.mkdirSync(path.join(ROOT, sub), { recursive: true });
}

const SECTIONS: Array<{ id: string; file: string }> = [
  { id: "identity", file: "01-business-identity.png" },
  { id: "credentials", file: "02-credentials-experience.png" },
  { id: "location", file: "03-service-location.png" },
  { id: "specializations", file: "04-specializations-services.png" },
  { id: "preferences", file: "05-client-preferences-amenities.png" },
  { id: "hours", file: "06-working-hours-availability.png" },
  { id: "about", file: "07-about-portfolio.png" },
  { id: "payout", file: "08-payout-information.png" },
  { id: "documents", file: "09-verification-documents-gallery.png" },
  { id: "declarations", file: "10-declarations-final-review.png" },
];

async function loginSalon(page: Page) {
  await page.context().clearCookies();
  await page.goto(`${BASE_URL}/salons/login`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  const emailInput = page.locator('input[type="email"], input[name="email"]').first();
  if (await emailInput.count()) await emailInput.fill(SALON_EMAIL);
  else await page.locator("form input").first().fill(SALON_EMAIL);
  await page.locator('input[type="password"], input[name="password"]').first().fill(DEMO_PASS);
  await page.locator('button[type="submit"]').first().click();

  const continueBtn = page.locator('button:has-text("Continue")').first();
  await Promise.race([
    continueBtn.waitFor({ state: "visible", timeout: 10000 }).then(async () => {
      await continueBtn.click();
    }),
    page.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 12000 }),
  ]);
  await page.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 15000 });
}

test.describe(`Profile Completion ${PHASE.toUpperCase()} Capture`, () => {
  test.setTimeout(180_000);

  test("Capture all 10 profile completion sections across desktop, tablet, and mobile", async ({ page }) => {
    await loginSalon(page);

    for (const s of SECTIONS) {
      const url = `${BASE_URL}/salons/profile-completion?section=${s.id}`;
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(url, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(550);
      await page.screenshot({ path: path.join(ROOT, "desktop", s.file), fullPage: true });

      await page.setViewportSize({ width: 768, height: 1024 });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(ROOT, "tablet", s.file), fullPage: true });

      await page.setViewportSize({ width: 375, height: 812 });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(ROOT, "mobile", s.file), fullPage: true });
    }
  });
});
