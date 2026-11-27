import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const BASE_URL = "http://localhost:3000";
const OUT_DIR = "artifacts/doctor-module-final-visual-audit/before";

async function loginUser(page, email, password) {
  await page.goto(`${BASE_URL}/login`);
  await page.fill("input[name='email']", email);
  await page.fill("input[name='password']", password);
  await page.click("button[type='submit']");
  await page.waitForNavigation({ waitUntil: "networkidle" }).catch(() => {});
}

async function capture() {
  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  
  // Desktop Context
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();

  console.log("1. Homepage");
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "01_homepage.png"), fullPage: true });

  console.log("2. Doctor Listing");
  await page.goto(`${BASE_URL}/doctors`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "02_doctor_listing.png"), fullPage: true });

  console.log("3. Doctor Profile");
  await page.goto(`${BASE_URL}/doctors/view/cmwy96vto0000usccnrdqtnsc`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "03_doctor_profile.png"), fullPage: true });

  console.log("4. Register & Login");
  await page.goto(`${BASE_URL}/doctors/register`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "04_doctor_register.png"), fullPage: true });
  await page.goto(`${BASE_URL}/doctors/login`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "04_doctor_login.png"), fullPage: true });
  await page.goto(`${BASE_URL}/verify-otp?email=test%40fightdfear.test`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "04_verify_otp.png"), fullPage: true });

  console.log("5. Onboarding Profile Completion");
  // Login as doctor first
  await loginUser(page, "ananya.sharma.test@fightdfear.test", "TestPassword123!");
  await page.goto(`${BASE_URL}/doctors/profile-completion`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "05_onboarding.png"), fullPage: true });

  console.log("6. Doctor Dashboard");
  await page.goto(`${BASE_URL}/doctors/dashboard`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "06_doctor_dashboard.png"), fullPage: true });

  console.log("7. Appointments");
  await page.goto(`${BASE_URL}/doctors/dashboard/appointments`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "07_doctor_appointments.png"), fullPage: true });

  console.log("8. Calendar & Availability");
  await page.goto(`${BASE_URL}/doctors/dashboard/calendar`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "08_doctor_calendar.png"), fullPage: true });
  await page.goto(`${BASE_URL}/doctors/dashboard/availability`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "08_doctor_availability.png"), fullPage: true });

  console.log("9. Chat & Messages");
  await page.goto(`${BASE_URL}/messages`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "09_messages.png"), fullPage: true });

  console.log("10. Prescriptions");
  await page.goto(`${BASE_URL}/doctors/dashboard/prescriptions`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "10_prescriptions.png"), fullPage: true });

  console.log("11. Checkout");
  await page.goto(`${BASE_URL}/payments/checkout?orderId=cmwy9gbq7001quscchuecp4x8`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "11_checkout.png"), fullPage: true });

  console.log("12. Earnings & Transactions");
  await page.goto(`${BASE_URL}/doctors/dashboard/earnings`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "12_earnings.png"), fullPage: true });
  await page.goto(`${BASE_URL}/doctors/dashboard/transactions`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "12_transactions.png"), fullPage: true });

  console.log("13. Admin Doctor Management");
  const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const adminPage = await adminContext.newPage();
  await loginUser(adminPage, "admin@demo.fightdfear.test", "DemoPass123!");
  await adminPage.goto(`${BASE_URL}/admin/pending-doctors`, { waitUntil: "networkidle" });
  await adminPage.screenshot({ path: path.join(OUT_DIR, "13_admin_pending_doctors.png"), fullPage: true });

  console.log("14. Empty States");
  // Search doctors with impossible query
  await page.goto(`${BASE_URL}/doctors?q=nonexistentdoctorxyz123`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "14_empty_doctors.png"), fullPage: true });

  await browser.close();
  console.log("Baseline screenshots capture completed!");
}

capture().catch(err => {
  console.error(err);
  process.exit(1);
});
