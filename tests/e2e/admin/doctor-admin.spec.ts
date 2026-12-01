import { test, expect, type Page } from "@playwright/test";

const BASE = "http://localhost:3000";
const PASS = process.env.DEMO_PASSWORD || "DemoPass123!";

async function loginAs(page: Page, email: string) {
  await page.goto(`${BASE}/login`);
  await page.fill('input[type="email"], input[name="email"]', email);
  await page.fill('input[type="password"], input[name="password"]', PASS);
  await page.click('button[type="submit"]');
  const continueBtn = page.getByRole("button", { name: /Continue to Dashboard/i });
  await Promise.race([
    page.waitForURL((u) => !u.pathname.endsWith("/login"), { timeout: 20_000 }),
    continueBtn.waitFor({ state: "visible", timeout: 20_000 }),
  ]);
  if (await continueBtn.isVisible().catch(() => false)) {
    await Promise.all([
      page.waitForURL((u) => !u.pathname.endsWith("/login"), { timeout: 20_000 }),
      continueBtn.click(),
    ]);
  }
}

function attachRuntimeMonitors(page: Page) {
  const pageErrors: string[] = [];
  const serverErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("response", (res) => {
    if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
  });
  return { pageErrors, serverErrors };
}

test.describe("Women Doctors Admin Console E2E Suite", () => {
  test("1. Doctor Overview Command Centre: stats, donut, analytics, range filters & navigation", async ({ page }) => {
    const { pageErrors, serverErrors } = attachRuntimeMonitors(page);
    await loginAs(page, "superadmin@demo.fightdfear.test");

    await page.goto(`${BASE}/admin/doctor-overview`);
    await expect(page.getByRole("heading", { name: /Women Doctors Command Centre/i })).toBeVisible();
    await expect(page.getByText(/Something went wrong/i)).not.toBeVisible();

    await expect(page.getByText("Verification Distribution")).toBeVisible();
    await expect(page.getByText("Appointment Analytics & Delivery Modes")).toBeVisible();
    await expect(page.getByText("Pending Doctor Applications")).toBeVisible();
    await expect(page.getByText("Recent Verification Decisions")).toBeVisible();

    for (const label of ["Today", "7 Days", "30 Days", "This Month", "All Time"]) {
      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/admin/doctors/overview?")),
        page.getByRole("button", { name: label, exact: true }).click(),
      ]);
      expect(res.status()).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(typeof body.data.verificationCounts.verified).toBe("number");
    }

    const [syncRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/admin/doctors/overview?")),
      page.getByRole("button", { name: /^Sync$/i }).click(),
    ]);
    expect(syncRes.status()).toBe(200);

    await Promise.all([
      page.waitForURL(/\/admin\/pending-doctors/),
      page.getByRole("link", { name: /Review Pending Applications/i }).click(),
    ]);

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });

  test("2. Verification Queues (all 5 states): filters, sorting, pagination, Inspect drawer & empty states", async ({
    page,
  }) => {
    const { pageErrors, serverErrors } = attachRuntimeMonitors(page);
    await loginAs(page, "superadmin@demo.fightdfear.test");

    // Verified Doctors directory
    await page.goto(`${BASE}/admin/verified-doctors`);
    await expect(page.getByRole("heading", { name: /Verified Women Doctors Directory/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Approve Profile$/i })).toHaveCount(0);

    // Filter by sort Name Z -> A and Rows 10
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("sort=name_desc")),
      page.getByLabel("Queue Sort Order").selectOption("name_desc"),
    ]);
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("pageSize=10")),
      page.getByLabel("Rows per page").selectOption("10"),
    ]);

    // Click Inspect on a verified doctor row without occlusion
    await page.getByRole("button", { name: /Inspect/i }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByText(/Submitted Credentials Summary/i)).toBeVisible();
    await page.getByRole("button", { name: /Close detail panel/i }).click();

    // Unmatched search -> clean empty state -> Reset
    await page.getByPlaceholder(/Doctor name, email/i).fill("NON_EXISTENT_DR_99999");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("q=NON_EXISTENT_DR_99999")),
      page.getByRole("button", { name: /Apply Filters/i }).click(),
    ]);
    await expect(page.getByText(/No matching doctors found/i)).toBeVisible();
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/admin/doctors/queues?")),
      page.getByRole("button", { name: /Reset All Filters/i }).click(),
    ]);

    // Visit remaining 4 queues cleanly
    for (const [route, heading] of [
      ["/admin/pending-doctors", /Pending Doctor Verification Queue/i],
      ["/admin/changes-requested-doctors", /Doctor Applications Awaiting Corrections/i],
      ["/admin/rejected-doctors", /Rejected Doctor Applications Archive/i],
      ["/admin/suspended-doctors", /Suspended Doctor Accounts/i],
    ] as const) {
      await page.goto(`${BASE}${route}`);
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
      await expect(page.getByText(/Something went wrong/i)).not.toBeVisible();
    }

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });

  test("3. Doctor Application Review Workspace: 6 section tabs, zero-document credential block & decision modal", async ({
    page,
  }) => {
    const { pageErrors, serverErrors } = attachRuntimeMonitors(page);
    await loginAs(page, "superadmin@demo.fightdfear.test");

    await page.goto(`${BASE}/admin/doctor-application/cmwxjjeb40006usmoyepcv29y`);
    await expect(page.getByRole("heading", { name: /Dr\. Demo Pending/i })).toBeVisible();
    await expect(page.getByText(/Verification Readiness Warning/i)).toBeVisible();

    // Approve button must remain disabled when mandatory documents = 0
    await expect(page.getByRole("button", { name: /^Approve Profile$/i })).toBeDisabled();

    // Switch through all 6 structured sections tabs
    for (const label of [
      "2. Credentials & Reg.",
      "3. Clinic & Schedule",
      "4. Verification Docs",
      "5. Payout & Declarations",
      "6. Verification History",
      "1. Personal & Summary",
    ]) {
      await page.getByRole("button", { name: new RegExp(label.replace(".", "\\."), "i") }).click();
    }

    // Open Request Changes modal -> check section checkboxes + whitespace validation -> close cleanly
    await page.getByRole("button", { name: /^Request Changes$/i }).click();
    const changeDialog = page.getByRole("dialog", { name: /Request Profile Corrections/i });
    await expect(changeDialog).toBeVisible();
    await changeDialog.getByRole("button", { name: /Send Change Request/i }).click();
    await expect(changeDialog.getByRole("alert")).toContainText(/at least 5 non-whitespace/i);
    await changeDialog.getByRole("button", { name: /^Cancel$/i }).click();

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });

  test("4. Appointments, Commissions (Central Link + CSV + Sandbox/Live) & Reviews + API error recovery", async ({
    page,
  }) => {
    const { pageErrors, serverErrors } = attachRuntimeMonitors(page);
    await loginAs(page, "superadmin@demo.fightdfear.test");

    // A. Doctor Appointments
    await page.goto(`${BASE}/admin/doctor-appointments`);
    await expect(page.getByRole("heading", { name: /Doctor Consultation & Appointment Management/i })).toBeVisible();
    await page.getByRole("button", { name: /Inspect/i }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByText(/Patient clinical notes, written prescriptions/i)).toBeVisible();
    await page.getByRole("button", { name: /Close detail panel/i }).click();

    // Simulate transient 500 error without losing loaded UI or showing "Something went wrong"
    expect(serverErrors).toEqual([]);
    await page.route("**/api/admin/doctors/appointments?*", (route) => {
      if (route.request().url().includes("mode=IN_PERSON")) {
        return route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ success: false, error: "Simulated DB timeout", code: "TIMEOUT" }),
        });
      }
      return route.continue();
    });
    await page.getByLabel("Consultation Mode Filter").selectOption("IN_PERSON");
    await expect(page.getByRole("alert").filter({ hasText: /Latest sync failed/i })).toBeVisible();
    await expect(page.getByText(/Something went wrong/i)).not.toBeVisible();
    await page.unroute("**/api/admin/doctors/appointments?*");

    // B. Doctor Commissions -> CSV & Centralized Settings link
    await page.goto(`${BASE}/admin/doctor-commissions`);
    await expect(page.getByRole("heading", { name: /Doctor Financial & Commission Analytics/i })).toBeVisible();
    await expect(page.getByText(/Active Women Doctors Commission Rule: 10%/i)).toBeVisible();
    await expect(page.getByText(/Sandbox \(Non-Cash Test\)/i)).toBeVisible();

    await page.getByRole("button", { name: /Inspect/i }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByText(/Immutable Order Commission Snapshot/i)).toBeVisible();
    await page.getByRole("button", { name: /Close detail panel/i }).click();

    await Promise.all([
      page.waitForURL(/\/admin\/commission-management\?module=DOCTORS/),
      page.getByRole("link", { name: /Manage Commission Settings/i }).click(),
    ]);
    await expect(page.getByLabel("Simulator Module")).toHaveValue("DOCTORS");

    // C. Doctor Reviews
    await page.goto(`${BASE}/admin/doctor-reviews`);
    await expect(page.getByRole("heading", { name: /Patient Feedback & Quality Oversight/i })).toBeVisible();
    await expect(page.getByText("Star Rating Distribution")).toBeVisible();
    await page.getByRole("button", { name: /View Details/i }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByText(/Patient reviews are read-only verified records/i)).toBeVisible();
    await page.getByRole("button", { name: /Close detail panel/i }).click();

    expect(pageErrors).toEqual([]);
    expect(serverErrors.filter((e) => !e.includes("mode=IN_PERSON"))).toEqual([]);
  });

  test("5. Mobile responsiveness (390x844) across Doctor Admin views", async ({ page }) => {
    const { pageErrors, serverErrors } = attachRuntimeMonitors(page);
    await loginAs(page, "superadmin@demo.fightdfear.test");
    await page.setViewportSize({ width: 390, height: 844 });

    for (const route of [
      "/admin/doctor-overview",
      "/admin/pending-doctors",
      "/admin/doctor-appointments",
      "/admin/doctor-commissions",
      "/admin/doctor-reviews",
    ]) {
      await page.goto(`${BASE}${route}`);
      await expect(page.locator("main h1").first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 4,
      );
      expect(overflow, `Mobile horizontal overflow on ${route}`).toBe(false);
    }

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });
});
