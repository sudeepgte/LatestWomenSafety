import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const outDir = path.join(process.cwd(), "artifacts", "doctor-module-final-branding-audit");
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

async function run() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log("1. Capturing Doctor Registration (no purple)...");
  await page.goto("http://localhost:3000/doctors/register");
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: path.join(outDir, "01_doctor_register_no_purple.png") });

  console.log("2. Capturing Doctor Login (no purple)...");
  await page.goto("http://localhost:3000/doctors/login");
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: path.join(outDir, "02_doctor_login_no_purple.png") });

  console.log("3. Capturing Member Registration (no purple)...");
  await page.goto("http://localhost:3000/register");
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: path.join(outDir, "03_member_register_no_purple.png") });

  console.log("4. Capturing Member Login (no purple)...");
  await page.goto("http://localhost:3000/login");
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: path.join(outDir, "04_member_login_no_purple.png") });

  console.log("5. Capturing OTP Verification (no purple)...");
  await page.goto("http://localhost:3000/verify-otp?email=doctor@example.com&devOtp=814182");
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: path.join(outDir, "05_otp_verification_no_purple.png") });

  console.log("Logging in as pending.doctor@demo.fightdfear.test for onboarding steps...");
  await page.goto("http://localhost:3000/doctors/login");
  await page.fill('input[name="email"]', "pending.doctor@demo.fightdfear.test");
  await page.fill('input[name="password"]', "DemoPass123!");
  await page.click('button[type="submit"]');
  await page.waitForTimeout(1000);

  // Navigate to profile completion
  await page.goto("http://localhost:3000/doctors/profile-completion");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1000);

  const stepList = [
    "Personal & Contact",
    "Medical Registration",
    "Education & Degrees",
    "Specialization & Scope",
    "Clinical Experience",
    "Clinic & Practice",
    "Consultation Modes & Fees",
    "Credential Documents",
    "Declarations & Submit",
  ];

  const shotNames = [
    "06_onboarding_personal_info.png",
    "07_onboarding_medical_registration.png",
    "08_onboarding_education_qualifications.png",
    "09_onboarding_specialization_scope.png",
    "10_onboarding_clinical_experience.png",
    "11_onboarding_clinic_practice.png",
    "12_onboarding_consultation_tariffs.png",
    "13_onboarding_credential_documents.png",
    "14_onboarding_declarations_final_review.png",
  ];

  for (let i = 0; i < stepList.length; i++) {
    const title = stepList[i];
    console.log(`Clicking step ${i + 1}: ${title}...`);
    const btn = page.locator(`button:has-text("${title}")`).first();
    await btn.click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(outDir, shotNames[i]) });
  }

  console.log("15. Capturing Admin Application Review...");
  await context.clearCookies();
  await page.goto("http://localhost:3000/admin/login");
  await page.fill('input[name="email"]', "admin@demo.fightdfear.test");
  await page.fill('input[name="password"]', "DemoPass123!");
  await page.click('button[type="submit"]');
  await page.waitForTimeout(1000);
  await page.goto("http://localhost:3000/admin/pending-doctors");
  await page.waitForLoadState("networkidle");
  const firstApp = page.locator('a[href*="/admin/doctor-application/"]').first();
  if (await firstApp.count() > 0) {
    await firstApp.click();
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: path.join(outDir, "15_admin_doctor_application_review.png") });
  }

  console.log("16. Capturing Approved Public Doctor Profile...");
  await page.goto("http://localhost:3000/doctors");
  await page.waitForLoadState("networkidle");
  const firstDoctor = page.locator('a[href*="/doctors/view/"]').first();
  if (await firstDoctor.count() > 0) {
    await firstDoctor.click();
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: path.join(outDir, "16_approved_public_doctor_profile.png") });
  }

  console.log("17. Capturing Mobile Onboarding Experience (390px)...");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://localhost:3000/doctors/register");
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: path.join(outDir, "17_mobile_onboarding_experience.png") });

  console.log("All 17 screenshots captured successfully!");
  await browser.close();
}

run().catch((err) => {
  console.error("Error capturing screenshots:", err);
  process.exit(1);
});
