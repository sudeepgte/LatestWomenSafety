import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { test, expect, type BrowserContext, type Page } from "@playwright/test";

const BASE_URL = "http://localhost:3000";
const ARTIFACT_DIR = "C:\\Users\\user\\.gemini\\antigravity\\brain\\62a1efa0-a969-4068-bef5-9a44693b463d";
const SCRATCH_DIR = path.join(ARTIFACT_DIR, "scratch");
const PASSWORD = "QaMartialPass!2026";
const ADMIN_EMAIL = "admin@demo.fightdfear.test";
const ADMIN_PASS = "DemoPass123!";

const RUN_ID = Date.now().toString();
const TODAY_IST = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
const TODAY_WEEKDAY = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  weekday: "long",
}).format(new Date());
const TOMORROW_IST = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date(Date.now() + 86_400_000));
const TOMORROW_WEEKDAY = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  weekday: "long",
}).format(new Date(Date.now() + 86_400_000));
const DAY_NOT_IN_TWO_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].find(
  (d) => d !== TODAY_WEEKDAY && d !== TOMORROW_WEEKDAY,
) || "Sunday";
const WRONG_WEEKDAY_DATE_IST = (() => {
  for (let offset = 1; offset <= 7; offset += 1) {
    const dt = new Date(Date.now() - offset * 86_400_000);
    const wd = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", weekday: "long" }).format(dt);
    if (wd === DAY_NOT_IN_TWO_DAYS) {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(dt);
    }
  }
  return TODAY_IST;
})();
const BLOCKED_HOLIDAY_IST = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date(Date.now() + 14 * 86_400_000));

function makePngBuffer(r = 244, g = 63, b = 94): Buffer {
  const width = 16;
  const height = 16;
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x += 1) {
      const px = rowStart + 1 + x * 4;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = 255;
    }
  }
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf: Buffer) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i += 1) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const out = Buffer.alloc(4 + 4 + data.length + 4);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 4, "ascii");
    data.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function makePdfBuffer(label: string): Buffer {
  return Buffer.from(
    `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] >> endobj\n% ${label}\n%%EOF\n`,
    "utf8",
  );
}

async function waitForPageSettled(page: Page) {
  await page.waitForLoadState("domcontentloaded");
  await expect(page.locator("[data-cursor-ref]")).toHaveCount(0);
}

async function apiPost(page: Page, pathOrUrl: string, data?: unknown) {
  const url = pathOrUrl.startsWith("http") ? pathOrUrl : `${BASE_URL}${pathOrUrl}`;
  return page.request.post(url, {
    headers: { origin: BASE_URL, "x-fdf-requested-with": "fdf" },
    ...(data !== undefined ? { data } : {}),
  });
}

async function apiPut(page: Page, pathOrUrl: string, data?: unknown) {
  const url = pathOrUrl.startsWith("http") ? pathOrUrl : `${BASE_URL}${pathOrUrl}`;
  return page.request.put(url, {
    headers: { origin: BASE_URL, "x-fdf-requested-with": "fdf" },
    ...(data !== undefined ? { data } : {}),
  });
}

type Telemetry = {
  errors: string[];
  server500s: string[];
  assertClean: (label: string) => void;
};

function attachTelemetry(page: Page): Telemetry {
  const errors: string[] = [];
  const server500s: string[] = [];
  page.on("pageerror", (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const txt = msg.text();
      if (/hydrat|did not match|Minified React error/i.test(txt)) {
        errors.push(`hydration/react: ${txt}`);
      }
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 500) {
      server500s.push(`${res.status()} ${res.url()}`);
    }
  });
  return {
    errors,
    server500s,
    assertClean(label: string) {
      expect(errors, `${label} console/page errors`).toEqual([]);
      expect(server500s, `${label} HTTP 500+ responses`).toEqual([]);
    },
  };
}

async function fillCentreCompleteProfile(
  page: Page,
  opts: {
    centreName: string;
    city: string;
    state: string;
    methodology: string;
    withMedia: boolean;
  },
) {
  await page.fill("#name", opts.centreName);
  await page.selectOption("#centreType", "Self-Defence Centre");
  await page.fill("#designation", "Founder & Chief Sensei");
  await page.fill("#yearStarted", "2018");
  await page.fill("#affiliation", "All India Women Martial Arts Guild");
  await page.fill("#address", "42 Indiranagar 100ft Road, Floor 2");
  await page.selectOption("#country", "India").catch(() => undefined);
  await expect(page.locator(`#state option[value="${opts.state}"]`)).toBeAttached({ timeout: 10000 });
  await page.selectOption("#state", opts.state);
  await page.fill("#city", opts.city);
  await page.fill("#pincode", "560038");

  // Map picker pin
  await page.getByRole("button", { name: /Select from Map|Change Location/i }).click();
  const modal = page.getByRole("dialog", { name: /Training venue location/i });
  await expect(modal).toBeVisible();
  await modal.locator('input[placeholder*="19."]').fill("12.9716");
  await modal.locator('input[placeholder*="72."]').fill("77.5946");
  await modal.locator('input[placeholder*="Selected clinic address"]').fill(`Indiranagar Hall, ${opts.city}`);
  await modal.getByRole("button", { name: /Confirm Location/i }).click();
  await expect(page.getByRole("link", { name: /Open in Google Maps/i })).toBeVisible();

  // Disciplines (include Karate & Krav Maga + leave Other unselected cleanly)
  for (const disc of ["Karate", "Krav Maga"]) {
    const btn = page.locator("#disciplines").getByRole("button", { name: disc, exact: true });
    const cls = (await btn.getAttribute("class")) || "";
    if (!cls.includes("bg-[#f43f5e]")) await btn.click();
  }

  // Age Groups
  const adultBtn = page.locator("#ageGroups").getByRole("button", { name: /Adult Women/i });
  if (!((await adultBtn.getAttribute("class")) || "").includes("bg-[#f43f5e]")) await adultBtn.click();

  // Flags
  const womenOnly = page.locator('label:has-text("Women-only batches") input[type="checkbox"]');
  if (!(await womenOnly.isChecked())) await womenOnly.check();
  const femaleCoach = page.locator('label:has-text("female instructor is available") input[type="checkbox"]');
  if (!(await femaleCoach.isChecked())) await femaleCoach.check();

  // Facilities
  const matBtn = page.locator("#amenities").getByRole("button", { name: "Training Mats", exact: true });
  if (!((await matBtn.getAttribute("class")) || "").includes("bg-[#f43f5e]")) await matBtn.click();

  // Operating Days: make sure today/tomorrow + MWF are active so any today/tomorrow session test works reliably
  for (const wd of Array.from(new Set([TODAY_WEEKDAY, TOMORROW_WEEKDAY, "Monday", "Wednesday", "Friday"]))) {
    const dayBtn = page.locator("#openDays").getByRole("button", { name: wd, exact: true });
    if (!((await dayBtn.getAttribute("class")) || "").includes("bg-[#f43f5e]")) await dayBtn.click();
  }
  await page.fill("#openTime", "06:00");
  await page.fill("#closeTime", "21:00");
  await page.fill("#blockedDate", BLOCKED_HOLIDAY_IST);

  // About & Methodology (min 50 / 30 chars)
  await page.fill(
    "#philosophy",
    "Dedicated women-first martial arts dojo focused on practical situational awareness, trauma-informed physical confidence, and structured belt progression.",
  );
  await page.fill("#methodology", opts.methodology);

  // Offerings
  const selfDefBtn = page.locator("#offerings").getByRole("button", { name: "Women-Only Self-Defence", exact: true });
  if (!((await selfDefBtn.getAttribute("class")) || "").includes("bg-[#f43f5e]")) await selfDefBtn.click();

  // Private Verification PDF + Public Logo + Gallery cover
  if (opts.withMedia) {
    await page
      .locator('#identity input[type="file"]')
      .setInputFiles({ name: "qa-logo.png", mimeType: "image/png", buffer: makePngBuffer(225, 29, 72) });
    await expect(page.locator('#identity img[src^="/api/media/"]')).toBeVisible({ timeout: 10000 });

    await page
      .locator('#gallery input[type="file"]')
      .setInputFiles({ name: "qa-hall.png", mimeType: "image/png", buffer: makePngBuffer(15, 23, 42) });
    await expect(page.locator('#gallery img[src^="/api/media/"]')).toBeVisible({ timeout: 10000 });
  }

  await page.locator('#documents input[type="file"]').setInputFiles({
    name: `qa-reg-${RUN_ID}.pdf`,
    mimeType: "application/pdf",
    buffer: makePdfBuffer(opts.centreName),
  });
  await expect(page.locator("#documents").getByText("Document uploaded.")).toBeVisible({ timeout: 10000 });

  // Declarations
  const declChecks = page.locator('#review input[type="checkbox"]');
  const dCount = await declChecks.count();
  for (let i = 0; i < dCount; i += 1) {
    if (!(await declChecks.nth(i).isChecked())) await declChecks.nth(i).check();
  }
}

async function loginMemberUi(page: Page, email: string, password: string) {
  await page.goto(`${BASE_URL}/login`);
  await page.fill('#user-login-email', email);
  await page.fill('#user-login-password', password);
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.getByRole("button", { name: "Continue to Dashboard" }).click();
  await page.waitForURL(/\/dashboard/);
}

async function loginAdminUi(page: Page) {
  await page.goto(`${BASE_URL}/admin/login`);
  await page.fill('input[name="email"]', ADMIN_EMAIL);
  await page.fill('input[name="password"]', ADMIN_PASS);
  await page.getByRole("button", { name: "Sign In to Workspace" }).click();
  await page.waitForURL(/\/admin\/dashboard/);
}

async function loginCentreUi(page: Page, email: string, password: string) {
  await page.goto(`${BASE_URL}/centres/login`);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.getByRole("button", { name: /^Sign In$/i }).click();
  await page
    .getByRole("button", {
      name: /Go to Centre Dashboard|Complete Centre Profile|View Verification Status|Review Requested Changes|View Application Status/i,
    })
    .click();
  await page.waitForURL(/\/centres\/(dashboard|profile-completion|verification-status)/);
}

test.describe.serial("Martial Arts Complete Real-DB End-to-End Suite", () => {
  const centre1Email = `qa.centre1.${RUN_ID}@test.fightdfear.local`;
  const centre1Phone = `98${RUN_ID.slice(-8)}`;
  const centre1Name = `QA Sakura Dojo ${RUN_ID.slice(-8)}`;

  const centre2Email = `qa.centre2.${RUN_ID}@test.fightdfear.local`;
  const centre2Phone = `97${RUN_ID.slice(-8)}`;
  const centre2Name = `QA Lotus Academy ${RUN_ID.slice(-8)}`;

  const ALPHA_TAG = RUN_ID.slice(-5).split("").map((d) => String.fromCharCode(97 + Number(d))).join("");
  const member1Email = `qa.member1.${RUN_ID}@test.fightdfear.local`;
  const member1Phone = `96${RUN_ID.slice(-8)}`;
  const member1Name = `QA Aaradhya ${ALPHA_TAG}`;

  const member2Email = `qa.member2.${RUN_ID}@test.fightdfear.local`;
  const member2Phone = `95${RUN_ID.slice(-8)}`;
  const member2Name = `QA Niharika ${ALPHA_TAG}`;

  const otpProbeEmail = `qa.otpprobe.${RUN_ID}@test.fightdfear.local`;
  const otpProbePhone = `94${RUN_ID.slice(-8)}`;
  const minorMemberEmail = `qa.minor.${RUN_ID}@test.fightdfear.local`;
  const minorMemberPhone = `93${RUN_ID.slice(-8)}`;

  let centre1UserId = "";
  let centre1Id = "";
  let centre1PrivateDocId = "";
  let centre2UserId = "";

  let regularBatchId = "";
  let singleSeatBatchId = "";

  let member1PaidOrderId = "";
  let member1InvoiceFileId = "";
  let qrToken = "";
  let qrPngPath = "";
  let promotedCertFileId = "";

  test.beforeAll(() => {
    fs.mkdirSync(SCRATCH_DIR, { recursive: true });
    fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  });

  test("T01: Public Marketing, Auth Pages & Zero Hydration Errors", async ({ page }) => {
    const tel = attachTelemetry(page);

    for (const route of ["/centres", "/centres/login", "/centres/registerCentre", "/admin/login", "/users/register"]) {
      await page.goto(`${BASE_URL}${route}`);
      await waitForPageSettled(page);
      await expect(page.locator("h1").first()).toBeVisible();
    }

    await page.goto(`${BASE_URL}/centres/allcentres`);
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fcentres%2Fallcentres/);
    tel.assertClean("T01");
  });

  test("T02: Centre Registration, Negative Auth, OTP Attempt Lock & Verification Redirect", async ({ browser }) => {
    const ctx1 = await browser.newContext();
    const page = await ctx1.newPage();
    const tel = attachTelemetry(page);

    // 1. Negative validation on registerCentre
    await page.goto(`${BASE_URL}/centres/registerCentre`);
    await page.fill('input[name="centreName"]', "A");
    await page.fill('input[name="name"]', "Kavya Test");
    await page.fill('input[name="email"]', "bad-email");
    await page.fill('input[name="phone"]', "123");
    await page.fill('input[name="password"]', "short");
    await page.fill('input[name="confirmPassword"]', "mismatch");
    await page.getByRole("button", { name: "Create centre account" }).click();
    await expect(page.locator('[role="alert"]', { hasText: /at least 2 characters/i })).toBeVisible();

    // 2. Register probe account to test OTP rate/attempt limit cleanly without locking Centre 1
    await page.fill('input[name="centreName"]', "Probe Dojo");
    await page.fill('input[name="name"]', "Probe Lead");
    await page.fill('input[name="email"]', otpProbeEmail);
    await page.fill('input[name="phone"]', otpProbePhone);
    await page.fill('input[name="password"]', PASSWORD);
    await page.fill('input[name="confirmPassword"]', PASSWORD);
    await page.locator('form input[type="checkbox"]').check();
    await page.getByRole("button", { name: "Create centre account" }).click();
    await page.waitForURL(/\/verify-otp/);

    // Test wrong OTP x5 -> 6th gives 429; plus immediate resend gives cooldown error
    const verifyRes1 = await apiPost(page, "/api/auth/otp/verify", {
      email: otpProbeEmail,
      code: "000000",
      purpose: "verify-email",
    });
    expect(verifyRes1.status()).toBe(400);
    for (let i = 0; i < 4; i += 1) {
      await apiPost(page, "/api/auth/otp/verify", {
        email: otpProbeEmail,
        code: "000000",
        purpose: "verify-email",
      });
    }
    const lockedRes = await apiPost(page, "/api/auth/otp/verify", {
      email: otpProbeEmail,
      code: "000000",
      purpose: "verify-email",
    });
    expect(lockedRes.status()).toBe(429);

    // Resend immediately -> 429 cooldown
    const resendFast = await apiPost(page, "/api/auth/otp/request", {
      email: otpProbeEmail,
      purpose: "verify-email",
    });
    expect(resendFast.status()).toBe(429);

    // 3. Register Centre 2 first via API/UI and verify OTP
    await ctx1.clearCookies();
    await page.goto(`${BASE_URL}/centres/registerCentre`);
    await page.fill('input[name="centreName"]', centre2Name);
    await page.fill('input[name="name"]', "Lotus Owner");
    await page.fill('input[name="email"]', centre2Email);
    await page.fill('input[name="phone"]', centre2Phone);
    await page.fill('input[name="password"]', PASSWORD);
    await page.fill('input[name="confirmPassword"]', PASSWORD);
    await page.locator('form input[type="checkbox"]').check();
    await page.getByRole("button", { name: "Create centre account" }).click();
    await page.waitForURL(/\/verify-otp/);
    const otp2 = new URL(page.url()).searchParams.get("devOtp");
    expect(otp2).toMatch(/^\d{6}$/);
    await page.fill('input[name="code"]', otp2!);
    await page.getByRole("button", { name: /Confirm & Proceed/i }).click();
    await page.waitForURL(/\/centres\/profile-completion/);
    const me2 = await (await page.request.get(`${BASE_URL}/api/auth/me`)).json();
    centre2UserId = me2.data.user.id;

    // 4. Register Centre 1 via UI
    await ctx1.clearCookies();
    await page.goto(`${BASE_URL}/centres/registerCentre`);
    await page.fill('input[name="centreName"]', centre1Name);
    await page.fill('input[name="name"]', "Sakura Owner");
    await page.fill('input[name="email"]', centre1Email);
    await page.fill('input[name="phone"]', centre1Phone);
    await page.fill('input[name="password"]', PASSWORD);
    await page.fill('input[name="confirmPassword"]', PASSWORD);
    await page.locator('form input[type="checkbox"]').check();
    await page.getByRole("button", { name: "Create centre account" }).click();
    await page.waitForURL(/\/verify-otp/);
    const otp1 = new URL(page.url()).searchParams.get("devOtp");
    expect(otp1).toMatch(/^\d{6}$/);

    // Duplicate email rejected
    const dupRes = await apiPost(page, "/api/auth/register", {
      centreName: "Dup",
      name: "Dup Owner",
      email: centre1Email,
      phone: "9123456780",
      password: PASSWORD,
      role: "MARTIAL_ARTS_CENTRE",
      acceptTerms: true,
    });
    expect(dupRes.status()).toBe(409);

    // Wrong password login rejected
    const badLogin = await apiPost(page, "/api/auth/login", {
      email: centre1Email,
      password: "WrongPassword1!",
    });
    expect(badLogin.status()).toBe(401);

    // Verify Centre 1 OTP cleanly -> redirects to /centres/profile-completion
    await page.fill('input[name="code"]', otp1!);
    await page.getByRole("button", { name: /Confirm & Proceed/i }).click();
    await page.waitForURL(/\/centres\/profile-completion/);
    const me1 = await (await page.request.get(`${BASE_URL}/api/auth/me`)).json();
    centre1UserId = me1.data.user.id;
    expect(me1.data.user.role).toBe("MARTIAL_ARTS_CENTRE");

    tel.assertClean("T02");
    await ctx1.close();
  });

  test("T03: Onboarding Drafts, Operational Locks, Admin Queues, Request Changes, Rejection/Reopen & Suspension", async ({
    browser,
  }) => {
    const centre1Ctx = await browser.newContext();
    const centre2Ctx = await browser.newContext();
    const adminCtx = await browser.newContext();

    const c1 = await centre1Ctx.newPage();
    const c2 = await centre2Ctx.newPage();
    const adm = await adminCtx.newPage();

    const telC1 = attachTelemetry(c1);
    const telC2 = attachTelemetry(c2);
    const telAdm = attachTelemetry(adm);

    // Login Centre 1 & verify draft + reload persistence + operational lock
    await loginCentreUi(c1, centre1Email, PASSWORD);
    await c1.goto(`${BASE_URL}/centres/profile-completion`);
    await c1.fill("#name", centre1Name);
    await c1.fill("#city", "Bengaluru");
    await c1.locator("#disciplines").getByRole("button", { name: "Karate", exact: true }).click();
    await c1.getByRole("button", { name: "Save draft" }).click();
    await expect(c1.getByText("Draft saved.")).toBeVisible();
    await c1.reload();
    await expect(c1.locator("#name")).toHaveValue(centre1Name);
    await expect(c1.locator("#city")).toHaveValue("Bengaluru");

    // Operational API lock before approval
    const lockedBatchRes = await apiPost(c1, "/api/martial-arts/centre/batches", {
      name: "Blocked Draft Batch",
      discipline: "Karate",
    });
    expect(lockedBatchRes.status()).toBe(403);

    // Complete Centre 1 profile with media + private PDF + submit
    await fillCentreCompleteProfile(c1, {
      centreName: centre1Name,
      city: "Bengaluru",
      state: "Karnataka",
      methodology: "Progressive belt syllabus focused on situational safety drills and conditioning.",
      withMedia: true,
    });
    await c1.getByRole("button", { name: "Submit for verification" }).click();
    await c1.waitForURL(/\/centres\/verification-status/);
    await expect(c1.locator("h1")).toContainText("PENDING REVIEW");

    // Operational lock still holds while PENDING_REVIEW
    const lockedSidebarBtn = c1.locator("aside").getByRole("button", { name: "Programs & Batches" });
    await expect(lockedSidebarBtn).toBeVisible();
    await lockedSidebarBtn.click();
    await expect(c1.getByRole("dialog", { name: /Verification required/i })).toBeVisible();
    await c1.getByRole("button", { name: "Close" }).click();

    // Complete & submit Centre 2 cleanly
    await loginCentreUi(c2, centre2Email, PASSWORD);
    await c2.goto(`${BASE_URL}/centres/profile-completion`);
    await fillCentreCompleteProfile(c2, {
      centreName: centre2Name,
      city: "Pune",
      state: "Maharashtra",
      methodology: "Structured self-defense foundation classes for working women and college students.",
      withMedia: false,
    });
    await c2.getByRole("button", { name: "Submit for verification" }).click();
    await c2.waitForURL(/\/centres\/verification-status/);

    // Admin login & Martial Arts Admin Console
    await loginAdminUi(adm);
    await adm.goto(`${BASE_URL}/admin/martial-overview`);
    await waitForPageSettled(adm);
    await expect(adm.locator("h1")).toContainText("Martial Arts Command Overview");
    await adm.screenshot({ path: path.join(ARTIFACT_DIR, "martial-admin-overview.png"), fullPage: true });

    // Pending Queue search + Inspect Drawer
    await adm.goto(`${BASE_URL}/admin/martial-pending`);
    await waitForPageSettled(adm);
    await adm.fill('input[placeholder*="Search centre name"]', centre1Name);
    await adm.getByRole("button", { name: "Apply" }).click();
    await expect(adm.locator("table tbody tr", { hasText: centre1Name })).toBeVisible();
    await adm.screenshot({ path: path.join(ARTIFACT_DIR, "martial-admin-pending.png"), fullPage: true });

    await adm.locator("table tbody tr", { hasText: centre1Name }).getByRole("button", { name: "Inspect" }).click();
    await expect(adm.getByRole("dialog")).toContainText(centre1Email);
    await adm.getByRole("link", { name: "Open Full Review Dossier" }).click();
    await adm.waitForURL(new RegExp(`/admin/martial-centre/${centre1UserId}`));
    await waitForPageSettled(adm);

    // Check private doc download link returns 200 for Admin
    const docLink = adm.locator('a[href^="/api/files/"]').first();
    await expect(docLink).toBeVisible();
    const docHref = await docLink.getAttribute("href");
    expect(docHref).toBeTruthy();
    centre1PrivateDocId = docHref!.replace("/api/files/", "");
    const admDocResp = await adm.request.get(`${BASE_URL}${docHref}`);
    expect(admDocResp.status()).toBe(200);
    await adm.screenshot({ path: path.join(ARTIFACT_DIR, "martial-admin-dossier.png"), fullPage: true });

    // Request Changes on Centre 1
    await adm.fill('textarea[placeholder*="verification note"]', "Please add mat hygiene standards in your methodology.");
    await adm.getByRole("button", { name: "Request Changes" }).click();
    await adm.getByRole("button", { name: "Confirm Decision" }).click();
    await expect(adm.getByRole("dialog")).toHaveCount(0, { timeout: 15000 });
    await expect(adm.getByText(/Waiting for the centre to update/i)).toBeVisible();

    // Direct API approval blocked while CHANGES_REQUESTED
    const c1DetailJson = await (await adm.request.get(`${BASE_URL}/api/martial-arts/admin/centres/${centre1UserId}`)).json();
    const req1Id = c1DetailJson.data.verification.id;
    const directApproveBlocked = await apiPost(adm, `/api/admin/verifications/${req1Id}`, {
      decision: "APPROVED",
      note: "Skip",
    });
    expect(directApproveBlocked.status()).toBe(409);

    // Centre 1 sees admin feedback, updates, resubmits
    await c1.goto(`${BASE_URL}/centres/profile-completion`);
    await expect(c1.getByText(/Please add mat hygiene standards/i)).toBeVisible();
    await c1.fill(
      "#methodology",
      "Progressive belt syllabus focused on situational safety drills, certified shock-absorbent mats sanitized daily, and safe sparring.",
    );
    await c1.getByRole("button", { name: "Submit for verification" }).click();
    await c1.waitForURL(/\/centres\/verification-status/);

    // Admin reloads Centre 1 dossier and approves
    await adm.reload();
    await adm.fill('textarea[placeholder*="verification note"]', "Documents and sanitized mat details verified.");
    await adm.getByRole("button", { name: /Approve & Verify Centre/i }).click();
    await adm.getByRole("button", { name: "Confirm Decision" }).click();
    await expect(adm.getByRole("dialog")).toHaveCount(0, { timeout: 15000 });
    await expect(adm.locator("h2", { hasText: centre1Name })).toBeVisible();
    await expect(adm.getByRole("button", { name: "Suspend", exact: true })).toBeEnabled();

    const c1ApprovedJson = await (await adm.request.get(`${BASE_URL}/api/martial-arts/admin/centres/${centre1UserId}`)).json();
    centre1Id = c1ApprovedJson.data.centre.id;

    // Centre 2: Reject -> Confirm approve blocked 409 -> Reopen -> Resubmit -> Approve -> Suspend -> Reactivate
    await adm.goto(`${BASE_URL}/admin/martial-centre/${centre2UserId}`);
    await waitForPageSettled(adm);
    await adm.fill('textarea[placeholder*="verification note"]', "Incomplete municipal registration copy.");
    await adm.getByRole("button", { name: "Reject", exact: true }).click();
    await adm.getByRole("button", { name: "Confirm Decision" }).click();
    await expect(adm.getByRole("dialog")).toHaveCount(0, { timeout: 15000 });
    await expect(adm.getByText(/cannot be approved directly/i)).toBeVisible();

    await expect(adm.getByRole("button", { name: /Approve & Verify Centre/i })).toBeDisabled();
    await adm.fill('textarea[placeholder*="verification note"]', "Reopening so academy can upload clearer certificate.");
    await adm.getByRole("button", { name: "Reopen for Resubmission" }).click();
    await adm.getByRole("button", { name: "Confirm Decision" }).click();
    await expect(adm.getByRole("dialog")).toHaveCount(0, { timeout: 15000 });
    await expect(adm.getByText(/Waiting for the centre to update/i)).toBeVisible();

    // Centre 2 resubmits
    await c2.goto(`${BASE_URL}/centres/profile-completion`);
    await c2.getByRole("button", { name: "Submit for verification" }).click();
    await c2.waitForURL(/\/centres\/verification-status/);

    // Admin approves -> suspends -> reactivates Centre 2
    await adm.reload();
    await adm.fill('textarea[placeholder*="verification note"]', "Approved after re-upload.");
    await adm.getByRole("button", { name: /Approve & Verify Centre/i }).click();
    await adm.getByRole("button", { name: "Confirm Decision" }).click();
    await expect(adm.getByRole("dialog")).toHaveCount(0, { timeout: 15000 });
    await expect(adm.getByRole("button", { name: "Suspend", exact: true })).toBeEnabled();

    await adm.fill('textarea[placeholder*="verification note"]', "Temporary annual audit hold.");
    await adm.getByRole("button", { name: "Suspend", exact: true }).click();
    await adm.getByRole("button", { name: "Confirm Decision" }).click();
    await expect(adm.getByRole("dialog")).toHaveCount(0, { timeout: 15000 });
    await expect(adm.getByRole("button", { name: "Reactivate Centre" })).toBeVisible();

    await adm.fill('textarea[placeholder*="verification note"]', "Audit hold cleared; centre reactivated.");
    await adm.getByRole("button", { name: "Reactivate Centre" }).click();
    await adm.getByRole("button", { name: "Confirm Decision" }).click();
    await expect(adm.getByRole("dialog")).toHaveCount(0, { timeout: 15000 });
    await expect(adm.getByRole("button", { name: "Reactivate Centre" })).toHaveCount(0);
    await expect(adm.getByRole("button", { name: "Suspend", exact: true })).toBeEnabled();

    telC1.assertClean("T03 Centre 1");
    telC2.assertClean("T03 Centre 2");
    telAdm.assertClean("T03 Admin");
    await Promise.all([centre1Ctx.close(), centre2Ctx.close(), adminCtx.close()]);
  });

  test("T04: Instructors, Batches, Overlap/Validation Guards, Past Sessions 4-Tab & Cross-Centre Isolation", async ({
    browser,
  }) => {
    const centre1Ctx = await browser.newContext();
    const centre2Ctx = await browser.newContext();
    const c1 = await centre1Ctx.newPage();
    const c2 = await centre2Ctx.newPage();
    const telC1 = attachTelemetry(c1);
    const telC2 = attachTelemetry(c2);

    await loginCentreUi(c1, centre1Email, PASSWORD);
    await loginCentreUi(c2, centre2Email, PASSWORD);

    // 1. Cross-check verified dashboard
    await expect(c1.locator("h1")).toContainText(centre1Name);
    await expect(c1.getByText("APPROVED")).toBeVisible();

    // 2. Instructors CRUD + Edit Cancel + Validation
    await c1.goto(`${BASE_URL}/centres/instructors`);
    await waitForPageSettled(c1);
    await c1.fill('input[placeholder="Priya Nair"]', "Coach Meera Nair");
    await c1.fill('input[placeholder="Head Instructor"]', "Senior Sensei");
    await c1.fill('input[placeholder="8 years coaching women self-defense"]', "10 years Karate & Krav Maga");
    await c1.fill('input[placeholder="Karate & Krav Maga"]', "Karate & Krav Maga");
    await c1.fill('input[placeholder="9876543210"]', "9888811101");
    await c1.fill('input[placeholder="coach@example.com"]', `meera.${RUN_ID}@dojo.test`);
    await c1.getByRole("button", { name: "Add instructor" }).click();
    await expect(c1.getByText("Instructor added to centre roster.")).toBeVisible();

    // Add second instructor
    await c1.fill('input[placeholder="Priya Nair"]', "Coach Kavitha Rao");
    await c1.fill('input[placeholder="9876543210"]', "9888811102");
    await c1.fill('input[placeholder="coach@example.com"]', `kavitha.${RUN_ID}@dojo.test`);
    await c1.getByRole("button", { name: "Add instructor" }).click();
    await expect(c1.getByText("Coach Kavitha Rao")).toBeVisible();

    // Edit & cancel edit test, then save updated specialization
    await c1.locator("article", { hasText: "Coach Meera Nair" }).getByRole("button", { name: "Edit" }).click();
    await expect(c1.getByRole("button", { name: "Cancel edit" })).toBeVisible();
    await c1.fill('input[placeholder="Karate & Krav Maga"]', "Shotokan Karate 3rd Dan");
    await c1.getByRole("button", { name: "Update instructor" }).click();
    await expect(c1.getByText("Shotokan Karate 3rd Dan")).toBeVisible();

    const instList = await (await c1.request.get(`${BASE_URL}/api/martial-arts/centre/instructors`)).json();
    const meeraId = instList.data.find((i: { name: string }) => i.name.includes("Meera")).id;
    const kavithaId = instList.data.find((i: { name: string }) => i.name.includes("Kavitha")).id;

    // 3. Batch creation validation negative checks via API & UI
    // Outside centre hours (05:00 < 06:00 openTime)
    const outsideHoursRes = await apiPost(c1, "/api/martial-arts/centre/batches", {
      name: "Early Bad Batch",
      discipline: "Karate",
      days: [TODAY_WEEKDAY],
      startTime: "05:00",
      endTime: "06:00",
      monthlyFee: "1500",
      admissionFee: "500",
      capacity: 10,
    });
    expect(outsideHoursRes.status()).toBe(400);

    // Past start date
    const pastDateRes = await apiPost(c1, "/api/martial-arts/centre/batches", {
      name: "Past Start Batch",
      discipline: "Karate",
      days: [TODAY_WEEKDAY],
      startTime: "07:00",
      endTime: "08:00",
      monthlyFee: "1500",
      admissionFee: "500",
      capacity: 10,
      startDate: "2020-01-01",
    });
    expect(pastDateRes.status()).toBe(400);

    // Too short (<20 min)
    const shortBatchRes = await apiPost(c1, "/api/martial-arts/centre/batches", {
      name: "Too Short Batch",
      discipline: "Karate",
      days: [TODAY_WEEKDAY],
      startTime: "07:00",
      endTime: "07:10",
      monthlyFee: "1500",
      admissionFee: "500",
      capacity: 10,
    });
    expect(shortBatchRes.status()).toBe(400);

    // 4. Create QA Regular Karate Batch via UI (schedule includes TODAY_WEEKDAY + TOMORROW_WEEKDAY)
    await c1.goto(`${BASE_URL}/centres/batches`);
    await waitForPageSettled(c1);
    await c1.getByRole("button", { name: "Add program / batch" }).click();
    const modal = c1.locator("form.fixed");
    await modal.getByLabel("Discipline").selectOption("Karate");
    await modal.getByLabel("Batch name").fill("QA Regular Karate Batch");
    await modal.getByLabel("Head instructor").selectOption(meeraId);
    await modal.getByLabel("Start time").fill("07:00");
    await modal.getByLabel("End time").fill("08:00");
    await modal.getByLabel("Monthly fee (INR)").fill("1500");
    await modal.getByLabel("Admission fee (INR)").fill("500");
    await modal.getByLabel("Capacity").fill("2");
    await modal.getByLabel("Age group").selectOption("ADULT_WOMEN");
    await modal.getByLabel("Hall / room").fill("Main Tatami Hall");
    for (const day of Array.from(new Set([TODAY_WEEKDAY, TOMORROW_WEEKDAY]))) {
      const btn = modal.getByRole("button", { name: day, exact: true });
      if (!((await btn.getAttribute("class")) || "").includes("bg-[#f43f5e]")) await btn.click();
    }
    await modal.locator('input[type="checkbox"]').check(); // freeTrial enabled
    await modal.getByRole("button", { name: "Save batch" }).click();
    await expect(c1.getByText("QA Regular Karate Batch")).toBeVisible();

    // Verify Instructor Schedule Overlap via UI modal!
    await c1.getByRole("button", { name: "Add program / batch" }).click();
    const modal2 = c1.locator("form.fixed");
    await modal2.getByLabel("Discipline").selectOption("Krav Maga");
    await modal2.getByLabel("Batch name").fill("Overlapping Conflict Batch");
    await modal2.getByLabel("Head instructor").selectOption(meeraId); // same Coach Meera!
    await modal2.getByLabel("Start time").fill("07:30"); // overlaps 07:00-08:00!
    await modal2.getByLabel("End time").fill("08:30");
    await modal2.getByLabel("Hall / room").fill("Mat Studio B");
    const dayBtn = modal2.getByRole("button", { name: TODAY_WEEKDAY, exact: true });
    if (!((await dayBtn.getAttribute("class")) || "").includes("bg-[#f43f5e]")) await dayBtn.click();
    await modal2.getByRole("button", { name: "Save batch" }).click();
    await expect(modal2.locator('[role="alert"]')).toContainText(/already teaches/i);
    await modal2.getByRole("button", { name: "Cancel" }).click();

    // Archiving active batch's instructor must fail 409
    const archiveBlocked = await apiPost(c1, `/api/martial-arts/centre/instructors/${meeraId}`);
    expect(archiveBlocked.status()).toBe(409);

    // Create Single Seat Batch (capacity: 1) & verify Under-18 batch creation is safeguarded (400 MINOR_ENROLLMENT_UNAVAILABLE)
    const singleRes = await apiPost(c1, "/api/martial-arts/centre/batches", {
      name: "QA Single Seat Batch",
      discipline: "Krav Maga",
      instructorId: kavithaId,
      days: Array.from(new Set([TODAY_WEEKDAY, TOMORROW_WEEKDAY])),
      startTime: "18:00",
      endTime: "19:00",
      monthlyFee: "1200",
      admissionFee: "300",
      capacity: 1,
      location: "Mat Studio B",
      skillLevel: "BEGINNER",
      ageGroup: "ADULT_WOMEN",
      trainingMode: "OFFLINE",
      freeTrial: false,
      status: "ACTIVE",
    });
    expect(singleRes.status()).toBe(200);
    singleSeatBatchId = (await singleRes.json()).data.id;

    const minorRes = await apiPost(c1, "/api/martial-arts/centre/batches", {
      name: "QA Girls Under-18 Guard Batch",
      discipline: "Karate",
      instructorId: kavithaId,
      days: Array.from(new Set([TODAY_WEEKDAY, TOMORROW_WEEKDAY])),
      startTime: "10:00",
      endTime: "11:00",
      monthlyFee: "1000",
      admissionFee: "200",
      capacity: 12,
      location: "Mat Studio B",
      skillLevel: "BEGINNER",
      ageGroup: "GIRLS_5_12",
      trainingMode: "OFFLINE",
      freeTrial: false,
      status: "ACTIVE",
    });
    expect(minorRes.status()).toBe(400);
    expect((await minorRes.json()).code).toBe("MINOR_ENROLLMENT_UNAVAILABLE");

    const batchesJson = await (await c1.request.get(`${BASE_URL}/api/martial-arts/centre/batches`)).json();
    regularBatchId = batchesJson.data.find((b: { name: string }) => b.name === "QA Regular Karate Batch").id;

    // Test Edit Batch, Set Upcoming -> Publish Active, Close -> Reopen
    const regCard = c1.locator("article", { hasText: "QA Regular Karate Batch" });
    await regCard.getByRole("button", { name: "Set Upcoming" }).click();
    await expect(regCard.getByText("Upcoming")).toBeVisible();
    await regCard.getByRole("button", { name: "Publish Active" }).click();
    await expect(regCard.getByText("Published / Active")).toBeVisible();

    await regCard.getByRole("button", { name: "Edit" }).click();
    const editModal = c1.locator("form.fixed");
    await editModal.getByRole("button", { name: "Update batch" }).click();
    await expect(c1.getByText("Batch schedule updated successfully.")).toBeVisible();
    await c1.screenshot({ path: path.join(ARTIFACT_DIR, "martial-centre-batches.png"), fullPage: true });

    // Verify Past Sessions 4-Tab Board before any attendance is recorded
    await c1.goto(`${BASE_URL}/centres/past-sessions`);
    await waitForPageSettled(c1);
    await expect(c1.getByText(/Completed sessions reflect actual recorded attendance rosters/i)).toBeVisible();
    await c1.getByRole("button", { name: "Today's Sessions" }).click();
    await expect(c1.getByText("QA Regular Karate Batch")).toBeVisible();
    await c1.getByRole("button", { name: "Upcoming (7 Days)" }).click();
    await expect(c1.getByText("QA Regular Karate Batch").first()).toBeVisible();
    await c1.getByRole("button", { name: "Blocked Dates & Closed" }).click();
    await expect(c1.getByText(BLOCKED_HOLIDAY_IST)).toBeVisible();

    // Cross-centre isolation: Centre 2 cannot access Centre 1 batches or roster
    const crossEdit = await apiPost(c2, `/api/martial-arts/centre/batches/${regularBatchId}`, {
      status: "CLOSED",
    });
    expect([403, 404]).toContain(crossEdit.status());
    const crossRoster = await c2.request.get(
      `${BASE_URL}/api/martial-arts/centre/attendance?batchId=${regularBatchId}&date=${TODAY_IST}`,
    );
    expect([403, 404]).toContain(crossRoster.status());

    telC1.assertClean("T04 Centre 1");
    telC2.assertClean("T04 Centre 2");
    await Promise.all([centre1Ctx.close(), centre2Ctx.close()]);
  });

  test("T05: Member Discovery, Auth Redirect, Under-18 Block, Applications, Concurrent Capacity, Checkout & Snapshot Invariance", async ({
    browser,
  }) => {
    const m1Ctx = await browser.newContext();
    const m2Ctx = await browser.newContext();
    const c1Ctx = await browser.newContext();

    const m1 = await m1Ctx.newPage();
    const m2 = await m2Ctx.newPage();
    const c1 = await c1Ctx.newPage();

    const telM1 = attachTelemetry(m1);
    const telM2 = attachTelemetry(m2);
    const telC1 = attachTelemetry(c1);

    // 1. Register Member 1 & Member 2 via /register + /verify-otp
    for (const [mPage, email, name, phone] of [
      [m1, member1Email, member1Name, member1Phone],
      [m2, member2Email, member2Name, member2Phone],
    ] as const) {
      await mPage.goto(`${BASE_URL}/register`);
      await mPage.fill('input[name="name"]', name);
      await mPage.fill('input[name="email"]', email);
      await mPage.fill('input[name="phone"]', phone);
      await mPage.fill('input[name="password"]', PASSWORD);
      await mPage.click('button[type="submit"]');
      await mPage.waitForURL(/\/verify-otp/);
      const otp = new URL(mPage.url()).searchParams.get("devOtp");
      expect(otp).toMatch(/^\d{6}$/);
      await mPage.fill('input[name="code"]', otp!);
      await mPage.getByRole("button", { name: /Confirm & Proceed/i }).click();
      await mPage.waitForURL(/\/dashboard/);
    }

    // Verify private verification doc is blocked for Member 1 (403)
    const docDeniedRes = await m1.request.get(`${BASE_URL}/api/files/${centre1PrivateDocId}`);
    expect(docDeniedRes.status()).toBe(403);

    // 2. Test unauthenticated deep-link returnTo -> login -> modal -> /centres/apply/[batchId]
    await m1Ctx.clearCookies();
    await m1.goto(`${BASE_URL}/centres/apply/${regularBatchId}`);
    await expect(m1).toHaveURL(new RegExp(`/login\\?returnTo=%2Fcentres%2Fapply%2F${regularBatchId}`));
    await m1.fill('#user-login-email', member1Email);
    await m1.fill('#user-login-password', PASSWORD);
    await m1.getByRole("button", { name: "Sign In" }).click();
    await m1.getByRole("button", { name: "Continue to Dashboard" }).click();
    await m1.waitForURL(new RegExp(`/centres/apply/${regularBatchId}`));

    // 3. Discovery filters + Centre Detail + Under-18 Minor DOB Safeguard Block
    await m1.goto(`${BASE_URL}/centres/allcentres?city=Bengaluru&discipline=Karate&womenOnly=1&femaleInstructor=1`);
    await waitForPageSettled(m1);
    await expect(m1.locator(`a[href="/centres/details/${centre1Id}"]`).first()).toBeVisible();
    await m1.locator(`a[href="/centres/details/${centre1Id}"]`).first().click();
    await m1.waitForURL(new RegExp(`/centres/details/${centre1Id}`));
    await expect(m1.getByRole("link", { name: "Open Location in Google Maps" })).toBeVisible();
    await m1.screenshot({ path: path.join(ARTIFACT_DIR, "martial-public-centre-detail.png"), fullPage: true });

    // Minor DOB safeguard UI + API block using isolated Under-18 member context
    const minorCtx = await browser.newContext();
    const minorPage = await minorCtx.newPage();
    await minorPage.goto(`${BASE_URL}/register`);
    await minorPage.fill('input[name="name"]', "QA Minor Probe");
    await minorPage.fill('input[name="email"]', minorMemberEmail);
    await minorPage.fill('input[name="phone"]', minorMemberPhone);
    await minorPage.fill('input[name="password"]', PASSWORD);
    await minorPage.click('button[type="submit"]');
    await minorPage.waitForURL(/\/verify-otp/);
    const minorOtp = new URL(minorPage.url()).searchParams.get("devOtp");
    await minorPage.fill('input[name="code"]', minorOtp!);
    await minorPage.getByRole("button", { name: /Confirm & Proceed/i }).click();
    await minorPage.waitForURL(/\/dashboard/);

    const dobUpdate = await apiPut(minorPage, "/api/auth/me", {
      name: "QA Minor Probe",
      phone: minorMemberPhone,
      dateOfBirth: "2012-05-15",
    });
    expect(dobUpdate.status()).toBe(200);
    await minorPage.goto(`${BASE_URL}/centres/apply/${regularBatchId}`);
    await expect(minorPage.getByText(/Under-18 enrollment is unavailable until guardian consent is approved/i)).toBeVisible();
    const minorApplyRes = await apiPost(minorPage, "/api/martial-arts/applications", {
      batchId: regularBatchId,
      proposedStart: TODAY_IST,
      declarations: true,
    });
    expect(minorApplyRes.status()).toBe(400);
    expect((await minorApplyRes.json()).code).toBe("MINOR_ENROLLMENT_UNAVAILABLE");
    await minorCtx.close();

    // 4. Member 1 applies to Single Seat Batch then Withdraws, then applies Paid to Regular Batch
    await m1.goto(`${BASE_URL}/centres/apply/${singleSeatBatchId}`);
    await m1.fill('input[name="proposedStart"]', TODAY_IST);
    await m1.locator('textarea[name="goal"]').fill("Build self-defense awareness");
    await m1.locator('input[type="checkbox"]').last().check();
    await m1.getByRole("button", { name: "Submit application" }).click();
    await m1.waitForURL(/\/centres\/my-enrollments/);
    await expect(m1.getByText("QA Single Seat Batch").first()).toBeVisible();

    m1.once("dialog", (d) => d.accept());
    await m1.locator("article", { hasText: "QA Single Seat Batch" }).getByRole("button", { name: "Withdraw application" }).click();
    await expect(m1.locator("article", { hasText: "QA Single Seat Batch" }).getByText("Withdrawn")).toBeVisible();

    // Apply PAID to Regular Karate Batch (via UI!)
    await m1.goto(`${BASE_URL}/centres/apply/${regularBatchId}`);
    await m1.fill('input[name="proposedStart"]', TODAY_IST);
    await m1.locator('textarea[name="experience"]').fill("Beginner stretching");
    await m1.locator('textarea[name="goal"]').fill("Earn Yellow Belt within 6 months");
    await m1.locator('textarea[name="motivation"]').fill("Women safety empowerment");
    await m1.fill('input[name="emergencyName"]', "Sunita Devi");
    await m1.fill('input[name="emergencyPhone"]', "9880011223");
    await m1.locator('input[type="checkbox"]').last().check(); // declaration (NOT trial!)
    await m1.getByRole("button", { name: "Submit application" }).click();
    await m1.waitForURL(/\/centres\/my-enrollments/);
    await expect(m1.locator("article", { hasText: "QA Regular Karate Batch" }).getByText("Pending Review")).toBeVisible();

    // Apply Member 1 & Member 2 concurrently to QA Single Seat Batch (capacity: 1) via API for capacity enforcement test
    // Note: Member 1 withdrew above; verify Member 1 can re-apply or test capacity with Member 2 + Member 1 on Single Seat!
    const m2SingleApply = await apiPost(m2, "/api/martial-arts/applications", {
      batchId: singleSeatBatchId,
      proposedStart: TODAY_IST,
      declarations: true,
      goal: "Seat 1",
    });
    expect(m2SingleApply.status()).toBe(200);
    const m2SingleId = (await m2SingleApply.json()).data.id;

    // Member 2 also requests FREE TRIAL on Regular Karate Batch (capacity: 2)
    await m2.goto(`${BASE_URL}/centres/apply/${regularBatchId}`);
    await m2.fill('input[name="proposedStart"]', TODAY_IST);
    await m2.locator('input[name="trial"]').check();
    await m2.locator('input[type="checkbox"]').last().check();
    await m2.getByRole("button", { name: "Submit application" }).click();
    await m2.waitForURL(/\/centres\/my-enrollments/);

    // 5. Centre 1 reviews & approves applications
    await loginCentreUi(c1, centre1Email, PASSWORD);
    await c1.goto(`${BASE_URL}/centres/students`);
    await waitForPageSettled(c1);

    // Reject validation note mandatory check & Approve Member 1 Regular Paid Application via Drawer
    const m1Row = c1.locator("table tbody tr", { hasText: member1Name }).filter({ hasText: "QA Regular Karate Batch" });
    await m1Row.getByRole("button", { name: "Review" }).click();
    await c1.getByRole("button", { name: "Reject", exact: true }).click();
    await expect(c1.getByText(/Please enter a rejection reason/i)).toBeVisible();
    await c1.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(c1.locator("table tbody tr", { hasText: member1Name })).toHaveCount(0); // moved to awaiting payment tab

    // Approve Member 2 Free Trial -> immediately CONFIRMED active without payment!
    const m2TrialRow = c1.locator("table tbody tr", { hasText: member2Name }).filter({ hasText: "QA Regular Karate Batch" });
    await m2TrialRow.getByRole("button", { name: "Review" }).click();
    await c1.getByRole("button", { name: "Approve", exact: true }).click();

    // Approve Member 2 on Single Seat Batch -> holds 1/1 seat!
    const singleRow = c1.locator("table tbody tr", { hasText: member2Name }).filter({ hasText: "QA Single Seat Batch" });
    await singleRow.getByRole("button", { name: "Review" }).click();
    await c1.getByRole("button", { name: "Approve", exact: true }).click();

    // Now test Capacity Enforcement on Single Seat Batch: Member 1 re-applying (or a fresh application) hits 409 SOLD_OUT!
    const capacityCheck = await apiPost(m1, "/api/martial-arts/applications", {
      batchId: singleSeatBatchId,
      proposedStart: TODAY_IST,
      declarations: true,
    });
    expect(capacityCheck.status()).toBe(409);

    // Confirm Member 2 trial is Confirmed without payment
    await m2.reload();
    const m2RegularCard = m2.locator("article", { hasText: "QA Regular Karate Batch" });
    await expect(m2RegularCard.getByText("Confirmed Active")).toBeVisible();
    await expect(m2RegularCard.getByText("Free Trial")).toBeVisible();

    // 6. Member 1 Sandbox Checkout, Commission & Receipt PDF Verification
    await m1.reload();
    const m1RegularCard = m1.locator("article", { hasText: "QA Regular Karate Batch" });
    await expect(m1RegularCard.getByText("Payment Required")).toBeVisible();
    await m1RegularCard.getByRole("button", { name: "Complete payment" }).click();
    await m1.waitForURL(/\/payments\/checkout\?orderId=/);
    member1PaidOrderId = new URL(m1.url()).searchParams.get("orderId") || "";
    expect(member1PaidOrderId).toBeTruthy();

    // Verify Martial Arts checkout summary renders accurately
    await expect(m1.getByText(centre1Name)).toBeVisible();
    await expect(m1.getByText(/Monthly ₹1500\.00 \+ One-time Admission ₹500\.00/i)).toBeVisible();
    await expect(m1.getByText("₹2000.00")).toBeVisible();

    // Tampered sandbox proof rejected 403
    const badProof = await apiPost(m1, "/api/payments/sandbox/confirm", {
      orderId: member1PaidOrderId,
      proof: "0".repeat(64),
    });
    expect(badProof.status()).toBe(403);

    // Confirm sandbox payment in UI
    await m1.getByRole("button", { name: "Confirm Sandbox Payment" }).click();
    await expect(m1.getByRole("dialog")).toContainText("Enrollment Confirmed Successfully!");
    await m1.screenshot({ path: path.join(ARTIFACT_DIR, "martial-member-checkout-paid.png"), fullPage: true });

    // Download receipt PDF from checkout + verify 200 OK PDF bytes
    const invoiceRes = await m1.request.get(`${BASE_URL}/api/payments/orders/${member1PaidOrderId}/invoice`);
    expect(invoiceRes.status()).toBe(200);
    expect(invoiceRes.headers()["content-type"]).toContain("application/pdf");

    await m1.getByRole("link", { name: "View My Enrollments" }).click();
    await m1.waitForURL(/\/centres\/my-enrollments/);
    const paidCard = m1.locator("article", { hasText: "QA Regular Karate Batch" });
    await expect(paidCard.getByText("Confirmed Active")).toBeVisible();
    const receiptLink = paidCard.getByRole("link", { name: "Download receipt" });
    await expect(receiptLink).toBeVisible();
    member1InvoiceFileId = ((await receiptLink.getAttribute("href")) || "").replace("/api/files/", "");
    expect(member1InvoiceFileId).toBeTruthy();

    // Private receipt isolation: Member 2 cannot download Member 1's receipt
    const crossReceipt = await m2.request.get(`${BASE_URL}/api/files/${member1InvoiceFileId}`);
    expect(crossReceipt.status()).toBe(403);

    // 7. Fee & Commission Snapshot Invariance:
    // Centre updates batch monthlyFee from 1500 -> 2500; paid order must remain Rs 2000, commission Rs 200 (10%), centre share Rs 1800!
    await c1.goto(`${BASE_URL}/centres/finance`);
    await waitForPageSettled(c1);
    const financeRowBefore = c1.locator("table tbody tr", { hasText: member1Name });
    await expect(financeRowBefore).toContainText("2,000");
    await expect(financeRowBefore).toContainText("10%");
    await expect(financeRowBefore).toContainText("200");
    await expect(financeRowBefore).toContainText("1,800");

    // Edit batch fee upward (keep existing location/schedule valid)
    const editFeeRes = await apiPost(c1, "/api/martial-arts/centre/batches", {
      id: regularBatchId,
      name: "QA Regular Karate Batch",
      discipline: "Karate",
      days: Array.from(new Set([TODAY_WEEKDAY, TOMORROW_WEEKDAY])),
      startTime: "07:00",
      endTime: "08:00",
      monthlyFee: "2500",
      admissionFee: "500",
      capacity: 2,
      location: "Main Tatami Hall",
      skillLevel: "BEGINNER",
      ageGroup: "ADULT_WOMEN",
      trainingMode: "OFFLINE",
      freeTrial: true,
      status: "ACTIVE",
    });
    expect(editFeeRes.status()).toBe(200);

    await c1.reload();
    const financeRowAfter = c1.locator("table tbody tr", { hasText: member1Name });
    await expect(financeRowAfter).toContainText("2,000");
    await expect(financeRowAfter).toContainText("200");
    await expect(financeRowAfter).toContainText("1,800");
    await c1.screenshot({ path: path.join(ARTIFACT_DIR, "martial-centre-finance.png"), fullPage: true });

    // Confirm Single Seat unpaid order hasn't been touched (just cleanup note: keep isolated record)
    void m2SingleId;

    telM1.assertClean("T05 Member 1");
    telM2.assertClean("T05 Member 2");
    telC1.assertClean("T05 Centre 1");
    await Promise.all([m1Ctx.close(), m2Ctx.close(), c1Ctx.close()]);
  });

  test("T06: Attendance, Live QR PNG Check-In, Past Sessions, Grading <60% & >=60% + Certs, Reviews, Complaints & Admin Oversight", async ({
    browser,
  }) => {
    const c1Ctx = await browser.newContext();
    const m1Ctx = await browser.newContext();
    const m2Ctx = await browser.newContext();
    const admCtx = await browser.newContext();

    const c1 = await c1Ctx.newPage();
    const m1 = await m1Ctx.newPage();
    const m2 = await m2Ctx.newPage();
    const adm = await admCtx.newPage();

    const telC1 = attachTelemetry(c1);
    const telM1 = attachTelemetry(m1);
    const telM2 = attachTelemetry(m2);
    const telAdm = attachTelemetry(adm);

    await loginCentreUi(c1, centre1Email, PASSWORD);
    await loginMemberUi(m1, member1Email, PASSWORD);
    await loginMemberUi(m2, member2Email, PASSWORD);
    await loginAdminUi(adm);

    // 1. Attendance Wrong Weekday / Future Date Rejection
    await c1.goto(`${BASE_URL}/centres/attendance`);
    await waitForPageSettled(c1);
    const futureRes = await c1.request.get(
      `${BASE_URL}/api/martial-arts/centre/attendance?batchId=${regularBatchId}&date=2099-01-01`,
    );
    expect(futureRes.status()).toBe(400);
    if (WRONG_WEEKDAY_DATE_IST !== TODAY_IST) {
      const wrongDayRes = await c1.request.get(
        `${BASE_URL}/api/martial-arts/centre/attendance?batchId=${regularBatchId}&date=${WRONG_WEEKDAY_DATE_IST}`,
      );
      expect(wrongDayRes.status()).toBe(400);
    }

    // 2. Generate Live QR PNG on /centres/attendance -> save to scratch PNG -> Member 1 checks in via Upload QR Image!
    await c1.locator("select").first().selectOption(regularBatchId);
    await c1.getByRole("button", { name: "Generate active session QR" }).click();
    const qrImg = c1.locator('img[alt="Session QR"]');
    await expect(qrImg).toBeVisible();
    const qrSrc = await qrImg.getAttribute("src");
    expect(qrSrc).toContain("data:image/png;base64,");
    const qrBase64 = qrSrc!.split("base64,")[1];
    qrPngPath = path.join(SCRATCH_DIR, `session-qr-${RUN_ID}.png`);
    fs.writeFileSync(qrPngPath, Buffer.from(qrBase64, "base64"));
    qrToken = (await c1.locator("p.select-all").innerText()).trim();
    expect(qrToken.length).toBeGreaterThan(10);
    await c1.screenshot({ path: path.join(ARTIFACT_DIR, "martial-centre-qr-attendance.png"), fullPage: true });

    // Member 1 opens /centres/my-enrollments -> switches to Upload QR Image -> uploads session-qr.png!
    await m1.goto(`${BASE_URL}/centres/my-enrollments`);
    await waitForPageSettled(m1);
    await m1.getByRole("button", { name: "Upload QR Image" }).click();
    await m1.locator('input[type="file"][accept*="image/png"]').setInputFiles(qrPngPath);
    await expect(m1.locator('[role="status"]', { hasText: /Attendance recorded for QA Regular Karate Batch/i })).toBeVisible({ timeout: 15000 });

    // Duplicate QR check-in by Member 1 must fail 409!
    await m1.getByRole("button", { name: "Enter Code" }).click();
    await m1.locator('textarea[placeholder*="session code"]').fill(`fdf-ma:${qrToken}`);
    await m1.getByRole("button", { name: "Check in now" }).click();
    await expect(m1.locator('[role="alert"]', { hasText: /already been recorded/i })).toBeVisible();

    // Unrelated batch check-in for Member 2 rejected (even if Member 2 has a trial in Regular? Wait: Member 2 DOES have a trial in Regular! Let's test Member 1 against Single Seat QR token -> 403 NOT_ENROLLED!)
    const qrSingleRes = await apiPost(c1, "/api/martial-arts/centre/qr", {
      batchId: singleSeatBatchId,
      minutes: 15,
    });
    expect(qrSingleRes.status()).toBe(200);
    const qrSingle = (await qrSingleRes.json()).data;
    const m1WrongBatchQr = await apiPost(m1, "/api/martial-arts/check-in", {
      token: qrSingle.token,
    });
    expect(m1WrongBatchQr.status()).toBe(403);

    // End QR session -> verify revoked token rejected 400
    await c1.getByRole("button", { name: "End session" }).click();
    await expect(c1.getByText("Session QR code closed.")).toBeVisible();
    const revokedQrCheck = await apiPost(m2, "/api/martial-arts/check-in", {
      token: qrToken,
    });
    expect(revokedQrCheck.status()).toBe(400);

    // Load manual roster on Regular Batch -> modify Member 1 (PRESENT -> LATE -> PRESENT) to test MartialAttendanceAudit!
    await c1.locator("select").first().selectOption(regularBatchId);
    await c1.getByRole("button", { name: "Load Roster" }).click();
    const rosterRow = c1.locator("table tbody tr", { hasText: member1Name });
    await expect(rosterRow).toBeVisible();
    await rosterRow.locator("select").selectOption("LATE");
    await rosterRow.locator("input").fill("Updated via roster audit test");
    await c1.getByRole("button", { name: "Save attendance" }).click();
    await expect(c1.getByText("Attendance saved successfully.")).toBeVisible();
    await rosterRow.locator("select").selectOption("PRESENT");
    await c1.getByRole("button", { name: "Save attendance" }).click();
    await expect(c1.getByText("Attendance saved successfully.")).toBeVisible();

    // Past Sessions 4-tab Completed tab now reflects TODAY's real session!
    await c1.goto(`${BASE_URL}/centres/past-sessions`);
    await waitForPageSettled(c1);
    const completedRow = c1.locator("table tbody tr", { hasText: "QA Regular Karate Batch" }).first();
    await expect(completedRow).toContainText(TODAY_IST);
    await expect(completedRow).toContainText("1 Present");

    // 3. Belt Grading: First Attempt < 60% (FAILED, no cert), Second Attempt >= 60% (PROMOTED + PDF Cert!)
    await c1.goto(`${BASE_URL}/centres/grading`);
    await waitForPageSettled(c1);
    const scheduleForm = c1.locator("form").first();
    const m1OptValue = await scheduleForm
      .locator("select")
      .first()
      .locator("option", { hasText: member1Name })
      .first()
      .getAttribute("value");
    expect(m1OptValue).toBeTruthy();
    await scheduleForm.locator("select").first().selectOption(m1OptValue!);
    await scheduleForm.locator('input[placeholder="Examiner Name"]').fill("Master Sensei Ritu");
    await scheduleForm.getByRole("button", { name: "Schedule exam" }).click();
    await expect(c1.getByText("Belt examination scheduled.")).toBeVisible();

    // Score 50% (5/10 across criteria) + verify clicking "Score & promote if 60%+" fails below threshold!
    const exam1Card = c1.locator("article", { hasText: `${member1Name} · White → Yellow` }).first();
    await expect(exam1Card).toBeVisible();
    const critInputs1 = exam1Card.locator('input[type="number"]');
    await expect(critInputs1.first()).toBeVisible();
    expect(await critInputs1.count()).toBe(9);
    for (let i = 0; i < 9; i += 1) await critInputs1.nth(i).fill("5");
    await exam1Card.getByRole("button", { name: "Score & promote if 60%+" }).click();
    await expect(c1.locator('[role="alert"]', { hasText: /at least 60 percent/i })).toBeVisible();

    // Save failing scores (50% -> FAILED, rank stays White)
    await exam1Card.getByRole("button", { name: "Save scores" }).click();
    await expect(c1.getByText(/Status: FAILED · Score: 50%/i)).toBeVisible();

    // Schedule Attempt 2 for same Yellow targetRank -> score 80% -> PROMOTED + PDF certificate!
    await scheduleForm.locator("select").first().selectOption(m1OptValue!);
    await scheduleForm.locator('input[placeholder="Examiner Name"]').fill("Master Sensei Ritu");
    await scheduleForm.getByRole("button", { name: "Schedule exam" }).click();
    await expect(c1.getByText(/Status: SCHEDULED/i).first()).toBeVisible();

    const exam2Card = c1.locator("article", { hasText: "Status: SCHEDULED" }).first();
    await expect(exam2Card).toBeVisible();
    const critInputs2 = exam2Card.locator('input[type="number"]');
    await expect(critInputs2.first()).toBeVisible();
    expect(await critInputs2.count()).toBe(9);
    for (let i = 0; i < 9; i += 1) await critInputs2.nth(i).fill("8");
    await exam2Card.getByRole("button", { name: "Score & promote if 60%+" }).click();
    await expect(c1.getByText("Exam scored and belt promotion + PDF certificate recorded.")).toBeVisible();
    await c1.screenshot({ path: path.join(ARTIFACT_DIR, "martial-centre-grading-promoted.png"), fullPage: true });

    const certLinkCentre = c1.locator('a[href^="/api/files/"]', { hasText: /Download Certificate/i }).first();
    await expect(certLinkCentre).toBeVisible();
    promotedCertFileId = ((await certLinkCentre.getAttribute("href")) || "").replace("/api/files/", "");
    expect(promotedCertFileId).toBeTruthy();

    // Certificate access matrix: Centre 1 (200), Member 1 (200), Admin (200), Member 2 (403)!
    expect((await c1.request.get(`${BASE_URL}/api/files/${promotedCertFileId}`)).status()).toBe(200);
    expect((await m1.request.get(`${BASE_URL}/api/files/${promotedCertFileId}`)).status()).toBe(200);
    expect((await adm.request.get(`${BASE_URL}/api/files/${promotedCertFileId}`)).status()).toBe(200);
    expect((await m2.request.get(`${BASE_URL}/api/files/${promotedCertFileId}`)).status()).toBe(403);

    // 4. Reviews eligibility & duplicate block
    // Member 2 did NOT attend a session -> 403
    await m2.goto(`${BASE_URL}/centres/details/${centre1Id}`);
    await m2.locator('textarea[placeholder*="instruction quality"]').fill("Attempting review before attending any class.");
    await m2.getByRole("button", { name: "Submit review" }).click();
    await expect(m2.locator('[role="alert"]', { hasText: /after you attend a session/i })).toBeVisible();

    // Member 1 attended -> succeeds; second review -> 409 duplicate
    await m1.goto(`${BASE_URL}/centres/details/${centre1Id}`);
    await m1.locator('textarea[placeholder*="instruction quality"]').fill("Clear safety briefings, clean mats, and disciplined sparring drills.");
    await m1.getByRole("button", { name: "Submit review" }).click();
    await expect(m1.locator('[role="status"]', { hasText: /Review submitted/i })).toBeVisible();
    await expect(m1.getByText("Clear safety briefings, clean mats, and disciplined sparring drills.")).toBeVisible();
    await m1.locator('textarea[placeholder*="instruction quality"]').fill("Trying to leave a duplicate review today.");
    await m1.getByRole("button", { name: "Submit review" }).click();
    await expect(m1.locator('[role="alert"]', { hasText: /already reviewed/i })).toBeVisible();

    // 5. Member Complaint -> Admin Resolution -> Member sees response + Yellow belt + Certificate on /centres/my-enrollments
    await m1.goto(`${BASE_URL}/centres/my-enrollments`);
    await waitForPageSettled(m1);
    await expect(m1.getByText(/Current Belt\/Rank:\s*Yellow/i)).toBeVisible();
    await expect(m1.getByRole("link", { name: /Download Yellow Certificate/i })).toBeVisible();
    await m1.fill('input[placeholder*="Attendance discrepancy"]', `QA Mat Cushion Feedback ${RUN_ID.slice(-4)}`);
    await m1.fill(
      'textarea[placeholder*="Describe dates"]',
      "Requesting thicker edge padding near east sparring corner during evening practice.",
    );
    await m1.getByRole("button", { name: "Submit Complaint" }).click();
    await expect(m1.getByText("Your Martial Arts complaint was submitted to administrators.")).toBeVisible();
    await m1.screenshot({ path: path.join(ARTIFACT_DIR, "martial-member-enrollments.png"), fullPage: true });

    // Admin oversight verification across all Martial Admin routes
    await adm.goto(`${BASE_URL}/admin/martial-complaints`);
    await waitForPageSettled(adm);
    const complaintRow = adm.locator("table tbody tr", { hasText: `QA Mat Cushion Feedback ${RUN_ID.slice(-4)}` });
    await expect(complaintRow).toBeVisible();
    await complaintRow.getByRole("button", { name: "Resolve / Update" }).click();
    await adm.locator('textarea[placeholder*="Explain action taken"]').fill("Verified edge cushions replaced by centre lead.");
    await adm.getByRole("button", { name: "Save Resolution" }).click();
    await expect(adm.getByRole("dialog")).toHaveCount(0, { timeout: 15000 });
    await expect(complaintRow).toContainText("RESOLVED");
    await adm.screenshot({ path: path.join(ARTIFACT_DIR, "martial-admin-complaints.png"), fullPage: true });

    // Reload Member 1 page -> Admin response appears!
    await m1.reload();
    await expect(m1.getByText("Verified edge cushions replaced by centre lead.")).toBeVisible();

    // Visit remaining Admin Oversight routes & confirm clean rendering & filters
    for (const [adminRoute, shotName] of [
      ["/admin/martial-batches", "martial-admin-batches.png"],
      ["/admin/martial-attendance", "martial-admin-attendance.png"],
      ["/admin/martial-grading", "martial-admin-grading.png"],
      ["/admin/martial-enrollments", "martial-admin-enrollments.png"],
    ] as const) {
      await adm.goto(`${BASE_URL}${adminRoute}`);
      await waitForPageSettled(adm);
      await adm.screenshot({ path: path.join(ARTIFACT_DIR, shotName), fullPage: true });
    }
    // Verify Admin Attendance audit & Grading status filter
    await adm.goto(`${BASE_URL}/admin/martial-attendance`);
    await expect(adm.getByText(member1Name).first()).toBeVisible();
    await expect(adm.getByText("Attendance Modification Audit Trail")).toBeVisible();

    await adm.goto(`${BASE_URL}/admin/martial-grading`);
    await adm.selectOption('select[aria-label="Filter exam status"]', "PROMOTED");
    await expect(adm.locator("table tbody tr", { hasText: member1Name }).first()).toContainText("PROMOTED");

    // 6. Check /notifications + /admin/commission-management?module=MARTIAL_ARTS
    await m1.goto(`${BASE_URL}/notifications`);
    await expect(m1.getByText(/Payment confirmed|Belt examination|Rank updated/i).first()).toBeVisible();
    await adm.goto(`${BASE_URL}/admin/commission-management?module=MARTIAL_ARTS`);
    await waitForPageSettled(adm);
    await expect(adm.getByText(/Martial Arts|MARTIAL_ARTS|10%/i).first()).toBeVisible();

    // 7. 7-Viewport Responsive Overflow Audit across Centre, Member, and Admin pages
    const viewports = [
      { width: 1920, height: 1080 },
      { width: 1440, height: 900 },
      { width: 1280, height: 720 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 430, height: 932 },
      { width: 375, height: 667 },
    ];
    for (const vp of viewports) {
      await m1.setViewportSize(vp);
      await m1.goto(`${BASE_URL}/centres/my-enrollments`);
      await waitForPageSettled(m1);
      const ovM = await m1.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(ovM, `Member viewport ${vp.width}x${vp.height} overflow`).toBeLessThanOrEqual(2);

      await c1.setViewportSize(vp);
      await c1.goto(`${BASE_URL}/centres/dashboard`);
      await waitForPageSettled(c1);
      const ovC = await c1.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(ovC, `Centre viewport ${vp.width}x${vp.height} overflow`).toBeLessThanOrEqual(2);

      await adm.setViewportSize(vp);
      await adm.goto(`${BASE_URL}/admin/martial-overview`);
      await waitForPageSettled(adm);
      const ovA = await adm.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(ovA, `Admin viewport ${vp.width}x${vp.height} overflow`).toBeLessThanOrEqual(2);
    }

    telC1.assertClean("T06 Centre 1");
    telM1.assertClean("T06 Member 1");
    telM2.assertClean("T06 Member 2");
    telAdm.assertClean("T06 Admin");
    await Promise.all([c1Ctx.close(), m1Ctx.close(), m2Ctx.close(), admCtx.close()]);
  });
});
