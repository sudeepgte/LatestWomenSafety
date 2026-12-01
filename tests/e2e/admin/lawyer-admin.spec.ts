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
    if (res.status() >= 500 && !res.url().includes("mode=ONLINE")) {
      serverErrors.push(`${res.status()} ${res.url()}`);
    }
  });
  return { pageErrors, serverErrors };
}

test.describe("Women Lawyers Admin Console E2E Suite", () => {
  test("1. Lawyer Overview Command Centre: stats, donut, range filters & Commission link", async ({ page }) => {
    const { pageErrors, serverErrors } = attachRuntimeMonitors(page);
    await loginAs(page, "superadmin@demo.fightdfear.test");

    await page.goto(`${BASE}/admin/lawyer-overview`);
    await expect(page.getByRole("heading", { name: /Women Lawyers Command Centre/i })).toBeVisible();
    await expect(page.getByText(/Something went wrong/i)).not.toBeVisible();

    await expect(page.getByText("Verification Distribution")).toBeVisible();
    await expect(page.getByText("Pending Advocate Applications")).toBeVisible();
    await expect(page.getByText("Confidential Legal Matter Oversight")).toBeVisible();

    for (const label of ["Today", "7 Days", "30 Days", "This Month", "All Time"]) {
      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/admin/lawyers/overview?")),
        page.getByRole("button", { name: label, exact: true }).click(),
      ]);
      expect(res.status()).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
    }

    // Commission link preserves centralized governance (?module=LAWYERS)
    await expect(page.getByRole("link", { name: /Commission Settings/i })).toHaveAttribute(
      "href",
      "/admin/commission-management?module=LAWYERS",
    );

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });

  test("2. Verification Queues (all 5 states): filters, sort, Inspect drawer & empty states", async ({ page }) => {
    const { pageErrors, serverErrors } = attachRuntimeMonitors(page);
    await loginAs(page, "superadmin@demo.fightdfear.test");

    await page.goto(`${BASE}/admin/pending-lawyers`);
    await expect(page.getByRole("heading", { name: /Pending Advocate Verifications/i })).toBeVisible();
    await expect(page.getByText("Adv. Kavita Deshmukh")).toBeVisible();

    // Verify no repetitive inline textareas exist on queue rows
    await expect(page.locator("textarea")).toHaveCount(0);

    // Open Inspect drawer on Kavita Deshmukh
    await page.getByRole("button", { name: /^Inspect$/i }).first().click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText(/Credential & Statutory Checklist/i)).toBeVisible();
    await page.getByRole("button", { name: /Close detail panel/i }).click();

    // Check Verified, Changes Requested, Rejected (empty state), Suspended (empty state)
    await page.goto(`${BASE}/admin/verified-lawyers`);
    await expect(page.getByRole("heading", { name: /Verified Women Advocates Directory/i })).toBeVisible();
    await expect(page.getByText("Adv. Ananya Roy")).toBeVisible();

    // Test Name sort + rows per page selector
    const [sortRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/admin/lawyers/queues?")),
      page.getByLabel("Sort advocates").selectOption("name_asc"),
    ]);
    expect(sortRes.status()).toBe(200);

    await page.goto(`${BASE}/admin/changes-requested-lawyers`);
    await expect(page.getByText("Adv. Shalini Verma")).toBeVisible();

    await page.goto(`${BASE}/admin/rejected-lawyers`);
    await expect(page.getByText(/No Rejected Advocate Applications/i)).toBeVisible();

    await page.goto(`${BASE}/admin/suspended-lawyers`);
    await expect(page.getByText(/No Suspended Advocates/i)).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });

  test("3. Advocate Application Review Workspace: honest checklist, tabs & modal validation", async ({ page }) => {
    const { pageErrors, serverErrors } = attachRuntimeMonitors(page);
    await loginAs(page, "superadmin@demo.fightdfear.test");

    await page.goto(`${BASE}/admin/lawyer-application/cmx064fpl0053us3o7tydcsch`);
    await expect(page.getByRole("heading", { name: /Adv\. Kavita Deshmukh/i })).toBeVisible();

    // Phone must reflect stored personal phone (not "Not provided")
    await expect(page.getByText("919800000020", { exact: true })).toBeVisible();

    // Honest declaration score (3/5 on seeded row) — NOT hardcoded 5/5!
    await expect(page.getByText("3/5")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Approve Advocate Profile$/i })).toBeDisabled();

    for (const tabLabel of [
      "2. Practice & Experience",
      "3. Chambers & Availability",
      "4. Document Verification",
      "5. Payout & Declarations",
      "6. Verification History",
      "1. Personal & Bar Council",
    ]) {
      await page.getByRole("button", { name: new RegExp(tabLabel.replace(".", "\\."), "i") }).click();
    }

    // Request Changes modal whitespace check + clean close
    await page.getByRole("button", { name: /^Request Changes$/i }).click();
    const dlg = page.getByRole("dialog", { name: /Request Bar Council \/ Profile Corrections/i });
    await expect(dlg).toBeVisible();
    await dlg.getByRole("button", { name: /Send Change Request/i }).click();
    await expect(dlg.getByRole("alert")).toContainText(/at least 5 non-whitespace/i);
    await dlg.getByRole("button", { name: /^Cancel$/i }).click();

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });

  test("4. Consultations & Legal Matters Oversight: empty state, populated drawer, privilege & error recovery", async ({
    page,
  }) => {
    const { pageErrors, serverErrors } = attachRuntimeMonitors(page);
    await loginAs(page, "superadmin@demo.fightdfear.test");

    await page.goto(`${BASE}/admin/lawyer-consultations`);
    await expect(page.getByRole("heading", { name: /Legal Consultations & Sessions/i })).toBeVisible();
    await expect(page.getByText(/No consultations recorded yet/i)).toBeVisible();

    // Simulate transient API failure on mode filter and confirm graceful StaleDataAlert (not "Something went wrong")
    await page.route("**/api/admin/lawyers/consultations?*", (route) => {
      if (route.request().url().includes("mode=ONLINE")) {
        return route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ success: false, error: "Simulated DB error", code: "TIMEOUT" }),
        });
      }
      return route.continue();
    });
    await page.getByLabel("Filter by consultation mode").selectOption("ONLINE");
    await expect(page.getByText(/Simulated DB error/i)).toBeVisible();
    await expect(page.getByText(/Something went wrong/i)).not.toBeVisible();
    await page.unroute("**/api/admin/lawyers/consultations?*");

    await page.goto(`${BASE}/admin/lawyer-matters`);
    await expect(page.getByRole("heading", { name: /Legal Matters & Conflict Oversight/i })).toBeVisible();
    await expect(page.getByText(/Zero-Access Advocate-Client Confidentiality Isolation/i)).toBeVisible();
    await expect(page.getByText(/No legal matters recorded/i)).toBeVisible();

    // Verify populated consultations & legal matters rows + privacy-safe drawers via intercepted API payload
    await page.route("**/api/admin/lawyers/consultations?*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            summary: {
              total: 1,
              upcomingConfirmed: 1,
              completed: 0,
              cancelled: 0,
              paidCount: 1,
              sandboxCount: 1,
              liveCount: 0,
              grossPaidMinor: 150000,
              platformCommissionMinor: 15000,
            },
            items: [
              {
                id: "bk_mock_law_1",
                bookingReference: "LAW-MOCK0001",
                lawyerUserId: "cmx064f9g0049us3o6of9r02f",
                lawyerName: "Adv. Ananya Roy",
                lawyerEmail: "lawyer.02@demo.fightdfear.test",
                barCouncilId: "D/1092/2014",
                city: "Delhi",
                clientUserId: "member_mock_1",
                clientName: "Riya Sharma",
                clientEmail: "riya@example.com",
                mode: "ONLINE",
                status: "CONFIRMED",
                startsAt: new Date(Date.now() + 86_400_000).toISOString(),
                endsAt: new Date(Date.now() + 89_100_000).toISOString(),
                amountMinor: 150000,
                paymentStatus: "PAID",
                paymentProvider: "SANDBOX",
                isSandbox: true,
                commissionRateBps: 1000,
                platformCommissionMinor: 15000,
                advocateShareMinor: 135000,
                matterSummary: {
                  id: "lm_mock_1",
                  matterNumber: "LM-2026-001",
                  title: "Domestic Protection Petition",
                  category: "Family Law",
                  status: "CONFLICT_REVIEW",
                  conflictStatus: "FLAGGED",
                },
                createdAt: new Date().toISOString(),
              },
            ],
            meta: { page: 1, pageSize: 10, total: 1, pageCount: 1 },
            lastSyncedAt: new Date().toISOString(),
          },
        }),
      }),
    );

    await page.goto(`${BASE}/admin/lawyer-consultations`);
    await page.getByLabel("Filter by consultation status").selectOption("CONFIRMED");
    await expect(page.getByText("LAW-MOCK0001")).toBeVisible();
    await page.getByRole("button", { name: /^Inspect$/i }).first().click();
    await expect(page.getByRole("dialog")).toContainText(/Advocate-Client Privilege Active/i);
    await page.getByRole("button", { name: /Close detail panel/i }).click();
    await page.unroute("**/api/admin/lawyers/consultations?*");

    await page.route("**/api/admin/lawyers/matters?*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            summary: { total: 1, active: 1, conflictFlagged: 1, potentialConflict: 0, cleared: 0, concluded: 0 },
            filterOptions: { categories: ["Family Law"], jurisdictions: ["Delhi"] },
            items: [
              {
                id: "lm_mock_1",
                matterNumber: "LM-2026-001",
                title: "Domestic Protection Petition",
                category: "Family Law",
                status: "CONFLICT_REVIEW",
                urgency: "HIGH",
                jurisdiction: "Delhi",
                conflictStatus: "FLAGGED",
                hasConflictFlag: true,
                lawyerUserId: "cmx064f9g0049us3o6of9r02f",
                lawyerName: "Adv. Ananya Roy",
                barCouncilId: "D/1092/2014",
                clientUserId: "member_mock_1",
                clientName: "Riya Sharma",
                bookingId: "bk_mock_law_1",
                bookingStatus: "CONFIRMED",
                bookingMode: "ONLINE",
                documentCount: 2,
                privacyNotice: "Privileged legal records restricted.",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
            meta: { page: 1, pageSize: 10, total: 1, pageCount: 1 },
            lastSyncedAt: new Date().toISOString(),
          },
        }),
      }),
    );

    await page.goto(`${BASE}/admin/lawyer-matters`);
    await page.getByLabel("Filter by conflict status").selectOption("FLAGGED");
    await expect(page.getByText("LM-2026-001")).toBeVisible();
    await expect(page.getByRole("button", { name: /Override Conflict/i })).toHaveCount(0);
    await page.getByRole("button", { name: /^Metadata$/i }).first().click();
    await expect(page.getByRole("dialog")).toContainText(/2 encrypted file\(s\) sealed/i);
    await page.getByRole("button", { name: /Close detail panel/i }).click();
    await page.unroute("**/api/admin/lawyers/matters?*");

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });

  test("5. Mobile responsiveness (390x844) across Women Lawyers Admin views", async ({ page }) => {
    const { pageErrors, serverErrors } = attachRuntimeMonitors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAs(page, "superadmin@demo.fightdfear.test");

    for (const route of [
      "/admin/lawyer-overview",
      "/admin/pending-lawyers",
      "/admin/lawyer-consultations",
      "/admin/lawyer-matters",
      "/admin/lawyer-application/cmx064fpl0053us3o7tydcsch",
    ]) {
      await page.goto(`${BASE}${route}`);
      await expect(page.getByText(/Something went wrong/i)).not.toBeVisible();
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(hasOverflow, `Horizontal overflow on ${route}`).toBe(false);
    }

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });
});
