import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const BASE_URL = "http://localhost:3000";
const CHECKPOINT_DIR = "artifacts/doctor-module-final-branding-audit";

async function loginUser(page, email, password) {
  await page.goto(`${BASE_URL}/login`);
  await page.fill("input[name='email']", email);
  await page.fill("input[name='password']", password);
  await page.click("button[type='submit']");
  await page.waitForNavigation({ waitUntil: "networkidle" }).catch(() => {});
}

async function captureAllPages() {
  if (!fs.existsSync(CHECKPOINT_DIR)) fs.mkdirSync(CHECKPOINT_DIR, { recursive: true });

  const browser = await chromium.launch({ channel: "chrome", headless: true });

  // 1. Desktop 1440x900
  const deskCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const deskPage = await deskCtx.newPage();

  console.log("1. Desktop Homepage with Official Logo");
  await deskPage.goto(BASE_URL, { waitUntil: "networkidle" });
  await deskPage.screenshot({ path: path.join(CHECKPOINT_DIR, "01_homepage_official_logo.png"), fullPage: true });

  console.log("2. Desktop Doctor Marketplace with Official Logo");
  await deskPage.goto(`${BASE_URL}/doctors`, { waitUntil: "networkidle" });
  await deskPage.screenshot({ path: path.join(CHECKPOINT_DIR, "02_doctors_marketplace_official_logo.png"), fullPage: true });

  console.log("3. Desktop Doctor Registration");
  await deskPage.goto(`${BASE_URL}/doctors/register`, { waitUntil: "networkidle" });
  await deskPage.screenshot({ path: path.join(CHECKPOINT_DIR, "03_doctor_registration_split_screen.png"), fullPage: true });

  console.log("4. Desktop Doctor Login");
  await deskPage.goto(`${BASE_URL}/doctors/login`, { waitUntil: "networkidle" });
  await deskPage.screenshot({ path: path.join(CHECKPOINT_DIR, "04_doctor_login_split_screen.png"), fullPage: true });

  console.log("5. Desktop Member Registration");
  await deskPage.goto(`${BASE_URL}/register`, { waitUntil: "networkidle" });
  await deskPage.screenshot({ path: path.join(CHECKPOINT_DIR, "05_member_registration.png"), fullPage: true });

  console.log("6. Desktop Member Login");
  await deskPage.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await deskPage.screenshot({ path: path.join(CHECKPOINT_DIR, "06_member_login.png"), fullPage: true });

  console.log("7. Desktop OTP Verification");
  await deskPage.goto(`${BASE_URL}/verify-otp?email=dr.ananya.sharma%40fightdfear.test&devOtp=583921`, { waitUntil: "networkidle" });
  await deskPage.screenshot({ path: path.join(CHECKPOINT_DIR, "07_otp_verification.png"), fullPage: true });

  console.log("8. Desktop Doctor Dashboard with Official Logo");
  await loginUser(deskPage, "ananya.sharma.test@fightdfear.test", "TestPassword123!");
  await deskPage.goto(`${BASE_URL}/doctors/dashboard`, { waitUntil: "networkidle" });
  await deskPage.screenshot({ path: path.join(CHECKPOINT_DIR, "08_doctor_dashboard_official_logo.png"), fullPage: true });

  console.log("9. Desktop Admin Dashboard with Official Logo");
  const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const adminPage = await adminCtx.newPage();
  await loginUser(adminPage, "admin@demo.fightdfear.test", "DemoPass123!");
  await adminPage.goto(`${BASE_URL}/admin/pending-doctors`, { waitUntil: "networkidle" });
  await adminPage.screenshot({ path: path.join(CHECKPOINT_DIR, "09_admin_dashboard_official_logo.png"), fullPage: true });

  // 2. Mobile 375x667
  console.log("10. Mobile Authentication Experience");
  const mobCtx = await browser.newContext({ viewport: { width: 375, height: 667 } });
  const mobPage = await mobCtx.newPage();
  await mobPage.goto(`${BASE_URL}/doctors/register`, { waitUntil: "networkidle" });
  await mobPage.screenshot({ path: path.join(CHECKPOINT_DIR, "10_mobile_doctor_register.png"), fullPage: true });

  await mobPage.goto(`${BASE_URL}/doctors/login`, { waitUntil: "networkidle" });
  await mobPage.screenshot({ path: path.join(CHECKPOINT_DIR, "10_mobile_doctor_login.png"), fullPage: true });

  await mobPage.goto(`${BASE_URL}/verify-otp?email=member%40fightdfear.test&devOtp=948214`, { waitUntil: "networkidle" });
  await mobPage.screenshot({ path: path.join(CHECKPOINT_DIR, "10_mobile_otp_verify.png"), fullPage: true });

  await browser.close();
  console.log("All branding audit screenshots captured successfully!");
}

captureAllPages().catch(err => {
  console.error(err);
  process.exit(1);
});
