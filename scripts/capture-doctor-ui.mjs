import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const env = Object.fromEntries(
  fs.readFileSync(".env", "utf8")
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const index = line.indexOf("=");
      return [line.slice(0, index), line.slice(index + 1)];
    }),
);
const password = env.DEMO_PASSWORD || "DemoPass123!";
const base = "http://localhost:3000";
const out = path.resolve("artifacts/doctor-module-redesign/after");

async function shot(page, folder, name) {
  const dir = path.join(out, folder);
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true });
}

async function login(page, email, next) {
  await page.goto(`${base}/doctors/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(next, { timeout: 20000 });
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await desktop.newPage();

await page.goto(`${base}/`);
await page.waitForSelector("text=Explore Doctors");
await shot(page, "desktop", "01-homepage");

await page.goto(`${base}/partner`);
await page.waitForSelector("text=Women Doctors");
await shot(page, "desktop", "02-partner");

await page.goto(`${base}/doctors`);
await page.waitForSelector("text=Expert Care");
await shot(page, "desktop", "03-marketplace");

await page.getByRole("link", { name: "View profile" }).first().click();
await page.waitForSelector("text=Choose a time");
await shot(page, "desktop", "04-doctor-profile");

await page.goto(`${base}/doctors/login`);
await shot(page, "desktop", "05-doctor-login");
await page.goto(`${base}/doctors/register`);
await shot(page, "desktop", "06-doctor-register");
await page.goto(`${base}/verify-otp?email=doctor@demo.fightdfear.test`);
await shot(page, "desktop", "07-otp");

await login(page, "doctor@demo.fightdfear.test", /\/doctors\/(dashboard|verification-status)/);
await shot(page, "desktop", "08-doctor-dashboard");
for (const [route, name] of [
  ["/doctors/dashboard/appointments", "09-appointments"],
  ["/doctors/dashboard/availability", "10-availability"],
  ["/doctors/dashboard/calendar", "11-calendar"],
  ["/doctors/dashboard/patients", "12-patients"],
  ["/doctors/dashboard/prescriptions", "13-prescriptions"],
  ["/doctors/dashboard/earnings", "14-earnings"],
  ["/doctors/dashboard/transactions", "14b-transactions"],
  ["/doctors/dashboard/reviews", "15-reviews"],
  ["/doctors/dashboard/messages", "15b-messages"],
  ["/doctors/verification-status", "15c-verification"],
  ["/messages", "15d-member-messages"],
  ["/doctors/profile-completion", "16-onboarding"],
]) {
  await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded" }).catch(() => {});
  await page.waitForTimeout(700);
  await shot(page, "desktop", name);
}

await page.context().clearCookies();
await page.goto(`${base}/admin/login`, { waitUntil: "networkidle" });
await page.fill('input[name="email"]', "admin@demo.fightdfear.test");
await page.fill('input[name="password"]', password);
await page.getByRole("button", { name: "Sign in" }).click();
await page.waitForURL(/\/admin\/dashboard/, { timeout: 20000 });
await page.goto(`${base}/admin/pending-doctors`, { waitUntil: "networkidle" });
await page.getByRole("columnheader", { name: "Applicant" }).waitFor({ timeout: 15000 });
await shot(page, "desktop", "17-admin-queue");
const review = page.getByRole("link", { name: "Review application" }).first();
if (await review.count()) {
  await review.click();
  await page.waitForLoadState("networkidle");
  await shot(page, "desktop", "18-admin-review");
}

const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
const phone = await mobile.newPage();
await phone.goto(`${base}/doctors`);
await phone.waitForSelector("text=Expert Care");
await shot(phone, "mobile", "03-marketplace");
await phone.goto(`${base}/doctors/login`);
await shot(phone, "mobile", "05-doctor-login");
await phone.goto(`${base}/partner`);
await shot(phone, "mobile", "02-partner");
await phone.setViewportSize({ width: 768, height: 1024 });
await phone.goto(`${base}/doctors`);
await shot(phone, "mobile", "03b-marketplace-tablet");
await phone.setViewportSize({ width: 360, height: 800 });
await phone.goto(`${base}/doctors/login`);
await shot(phone, "mobile", "05b-login-360");

await browser.close();
console.log("screenshots-written");
