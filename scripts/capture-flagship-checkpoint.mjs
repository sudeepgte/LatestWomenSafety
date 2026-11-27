import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const BASE_URL = "http://localhost:3000";
const CHECKPOINT_DIR = "artifacts/doctor-module-flagship-checkpoint";

async function loginUser(page, email, password) {
  await page.goto(`${BASE_URL}/login`);
  await page.fill("input[name='email']", email);
  await page.fill("input[name='password']", password);
  await page.click("button[type='submit']");
  await page.waitForNavigation({ waitUntil: "networkidle" }).catch(() => {});
}

async function captureFlagship() {
  if (!fs.existsSync(CHECKPOINT_DIR)) fs.mkdirSync(CHECKPOINT_DIR, { recursive: true });

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log("1. Flagship: Homepage");
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(CHECKPOINT_DIR, "01_flagship_homepage.png"), fullPage: true });

  console.log("2. Flagship: Doctor Marketplace");
  await page.goto(`${BASE_URL}/doctors`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(CHECKPOINT_DIR, "02_flagship_marketplace.png"), fullPage: true });

  console.log("3. Flagship: Doctor Profile");
  await page.goto(`${BASE_URL}/doctors/view/cmwy96vto0000usccnrdqtnsc`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(CHECKPOINT_DIR, "03_flagship_profile.png"), fullPage: true });

  console.log("4. Flagship: Doctor Dashboard");
  await loginUser(page, "ananya.sharma.test@fightdfear.test", "TestPassword123!");
  await page.goto(`${BASE_URL}/doctors/dashboard`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(CHECKPOINT_DIR, "04_flagship_dashboard.png"), fullPage: true });

  await browser.close();
  console.log("Flagship checkpoint screenshots captured successfully!");
}

captureFlagship().catch(err => {
  console.error(err);
  process.exit(1);
});
