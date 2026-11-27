import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const BASE_URL = "http://localhost:3000";
const AUDIT_BASE = "artifacts/doctor-module-final-visual-audit";

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 375, height: 667 },
};

async function loginUser(page, email, password) {
  await page.goto(`${BASE_URL}/login`);
  await page.fill("input[name='email']", email);
  await page.fill("input[name='password']", password);
  await page.click("button[type='submit']");
  await page.waitForNavigation({ waitUntil: "networkidle" }).catch(() => {});
}

async function captureAll() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });

  // 1. Capture Desktop "After"
  console.log("Capturing Desktop 'After' Refinements...");
  const afterDir = path.join(AUDIT_BASE, "after");
  if (!fs.existsSync(afterDir)) fs.mkdirSync(afterDir, { recursive: true });

  const ctxDesk = await browser.newContext({ viewport: VIEWPORTS.desktop });
  const pDesk = await ctxDesk.newPage();

  await pDesk.goto(BASE_URL, { waitUntil: "networkidle" });
  await pDesk.screenshot({ path: path.join(afterDir, "01_homepage.png"), fullPage: true });

  await pDesk.goto(`${BASE_URL}/doctors`, { waitUntil: "networkidle" });
  await pDesk.screenshot({ path: path.join(afterDir, "02_doctor_listing.png"), fullPage: true });

  await pDesk.goto(`${BASE_URL}/doctors/view/cmwy96vto0000usccnrdqtnsc`, { waitUntil: "networkidle" });
  await pDesk.screenshot({ path: path.join(afterDir, "03_doctor_profile.png"), fullPage: true });

  await loginUser(pDesk, "ananya.sharma.test@fightdfear.test", "TestPassword123!");
  await pDesk.goto(`${BASE_URL}/doctors/dashboard`, { waitUntil: "networkidle" });
  await pDesk.screenshot({ path: path.join(afterDir, "06_doctor_dashboard.png"), fullPage: true });

  // Copy all desktop "after" images into "desktop" directory as well
  const deskDir = path.join(AUDIT_BASE, "desktop");
  if (!fs.existsSync(deskDir)) fs.mkdirSync(deskDir, { recursive: true });
  fs.copyFileSync(path.join(afterDir, "01_homepage.png"), path.join(deskDir, "01_homepage_desktop.png"));
  fs.copyFileSync(path.join(afterDir, "02_doctor_listing.png"), path.join(deskDir, "02_doctor_listing_desktop.png"));
  fs.copyFileSync(path.join(afterDir, "03_doctor_profile.png"), path.join(deskDir, "03_doctor_profile_desktop.png"));
  fs.copyFileSync(path.join(afterDir, "06_doctor_dashboard.png"), path.join(deskDir, "06_doctor_dashboard_desktop.png"));

  // 2. Capture Tablet Viewport
  console.log("Capturing Tablet Viewport...");
  const tabDir = path.join(AUDIT_BASE, "tablet");
  if (!fs.existsSync(tabDir)) fs.mkdirSync(tabDir, { recursive: true });

  const ctxTab = await browser.newContext({ viewport: VIEWPORTS.tablet });
  const pTab = await ctxTab.newPage();

  await pTab.goto(BASE_URL, { waitUntil: "networkidle" });
  await pTab.screenshot({ path: path.join(tabDir, "01_homepage_tablet.png"), fullPage: true });

  await pTab.goto(`${BASE_URL}/doctors`, { waitUntil: "networkidle" });
  await pTab.screenshot({ path: path.join(tabDir, "02_doctor_listing_tablet.png"), fullPage: true });

  await pTab.goto(`${BASE_URL}/doctors/view/cmwy96vto0000usccnrdqtnsc`, { waitUntil: "networkidle" });
  await pTab.screenshot({ path: path.join(tabDir, "03_doctor_profile_tablet.png"), fullPage: true });

  await loginUser(pTab, "ananya.sharma.test@fightdfear.test", "TestPassword123!");
  await pTab.goto(`${BASE_URL}/doctors/dashboard`, { waitUntil: "networkidle" });
  await pTab.screenshot({ path: path.join(tabDir, "06_doctor_dashboard_tablet.png"), fullPage: true });

  // 3. Capture Mobile Viewport
  console.log("Capturing Mobile Viewport...");
  const mobDir = path.join(AUDIT_BASE, "mobile");
  if (!fs.existsSync(mobDir)) fs.mkdirSync(mobDir, { recursive: true });

  const ctxMob = await browser.newContext({ viewport: VIEWPORTS.mobile });
  const pMob = await ctxMob.newPage();

  await pMob.goto(BASE_URL, { waitUntil: "networkidle" });
  await pMob.screenshot({ path: path.join(mobDir, "01_homepage_mobile.png"), fullPage: true });

  await pMob.goto(`${BASE_URL}/doctors`, { waitUntil: "networkidle" });
  await pMob.screenshot({ path: path.join(mobDir, "02_doctor_listing_mobile.png"), fullPage: true });

  await pMob.goto(`${BASE_URL}/doctors/view/cmwy96vto0000usccnrdqtnsc`, { waitUntil: "networkidle" });
  await pMob.screenshot({ path: path.join(mobDir, "03_doctor_profile_mobile.png"), fullPage: true });

  await loginUser(pMob, "ananya.sharma.test@fightdfear.test", "TestPassword123!");
  await pMob.goto(`${BASE_URL}/doctors/dashboard`, { waitUntil: "networkidle" });
  await pMob.screenshot({ path: path.join(mobDir, "06_doctor_dashboard_mobile.png"), fullPage: true });

  await browser.close();
  console.log("All viewport screenshots successfully captured!");
}

captureAll().catch(err => {
  console.error(err);
  process.exit(1);
});
