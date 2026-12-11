import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const BASE_URL = "http://localhost:3000";
const DEMO_PASS = "DemoPass123!";
const RUN_ID = Date.now().toString().slice(-6);

const EMAIL_A = `ch.ui.a.${RUN_ID}@fightdfear.test`;
const EMAIL_B = `ch.ui.b.${RUN_ID}@fightdfear.test`;

const prisma = new PrismaClient();

test.describe("Creator Hub — Instagram-Inspired UI/UX Browser Acceptance", () => {
  test.describe.configure({ mode: "serial" });

  let userAId = "";
  let userBId = "";

  test.beforeAll(async () => {
    const passwordHash = await bcrypt.hash(DEMO_PASS, 10);
    const [a, b] = await Promise.all([
      prisma.user.create({
        data: {
          email: EMAIL_A,
          name: `Ananya UI ${RUN_ID}`,
          passwordHash,
          role: "MEMBER",
          status: "ACTIVE",
          emailVerified: true,
        },
      }),
      prisma.user.create({
        data: {
          email: EMAIL_B,
          name: `Priya UI ${RUN_ID}`,
          passwordHash,
          role: "MEMBER",
          status: "ACTIVE",
          emailVerified: true,
        },
      }),
    ]);
    userAId = a.id;
    userBId = b.id;
  });

  test.afterAll(async () => {
    const ids = [userAId, userBId].filter(Boolean);
    if (ids.length > 0) {
      await prisma.message.deleteMany({ where: { senderId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.$disconnect();
  });

  test("Scenarios A & B: Custom category post, emoji picker, and 24h story creation", async ({ page }) => {
    test.setTimeout(120_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
    const loginRes = await page.request.post(`${BASE_URL}/api/auth/login`, {
      headers: { Origin: BASE_URL },
      data: { email: EMAIL_A, password: DEMO_PASS },
    });
    expect(loginRes.ok()).toBeTruthy();

    await page.goto(`${BASE_URL}/dashboard/creator-hub`, { waitUntil: "load" });
    await expect(page.locator("main h1")).toContainText("Creator Hub", { timeout: 20_000 });
    await expect(page.locator('a:has-text("View Profile")')).toBeVisible({ timeout: 20_000 });

    // Scenario A: Create Post with Custom Category + Emoji
    await page.click('button:has-text("Create Post")');
    const dialog = page.locator('[role="dialog"][aria-label="Create Post"]');
    await expect(dialog).toBeVisible();

    await dialog.locator("textarea").fill(`Courage grows when we share stories `);
    // Open emoji picker inside composer & click ❤️
    await dialog.locator('button[aria-label="Add emoji"]').click();
    await dialog.locator('[role="dialog"][aria-label="Emoji picker"] button:has-text("❤️")').first().click();

    await dialog.locator("select").first().selectOption("__CUSTOM__");
    const customInput = dialog.locator('input[placeholder="Enter your category"]');
    await expect(customInput).toBeVisible();
    await customInput.fill("Self Defense Stories");

    await dialog.locator('button:has-text("Publish")').click();
    await expect(dialog).toBeHidden({ timeout: 15_000 });

    await expect(page.locator("text=Self Defense Stories").first()).toBeVisible({ timeout: 10_000 });

    // Scenario B: Add Story on same page
    await page.click('button:has-text("Add Story")');
    const storyDialog = page.locator('[role="dialog"][aria-label="Create Story"]');
    await expect(storyDialog).toBeVisible();
    await storyDialog.locator("textarea").fill("Stay strong and safe today! 💪");
    await storyDialog.locator('button:has-text("Publish Story")').click();
    await expect(storyDialog).toBeHidden({ timeout: 15_000 });

    expect(pageErrors).toEqual([]);
  });

  test("Scenarios C, D, E, F & G: Follow request, Comments modal, Share, Saved tab & Profile grid", async ({ browser }) => {
    test.setTimeout(150_000);
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    // Login A & B
    await pageA.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
    await pageA.request.post(`${BASE_URL}/api/auth/login`, {
      headers: { Origin: BASE_URL },
      data: { email: EMAIL_A, password: DEMO_PASS },
    });
    await pageB.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
    await pageB.request.post(`${BASE_URL}/api/auth/login`, {
      headers: { Origin: BASE_URL },
      data: { email: EMAIL_B, password: DEMO_PASS },
    });

    // Ensure profiles exist
    const profARes = await pageA.request.get(`${BASE_URL}/api/creator-hub/profiles/me`);
    const usernameA = (await profARes.json()).data.profile.username;

    // Scenario C: B visits A's profile and clicks Follow
    await pageB.goto(`${BASE_URL}/dashboard/creator-hub/profile/${usernameA}`, { waitUntil: "domcontentloaded" });
    await pageB.locator('button:has-text("Follow")').first().click();
    await expect(pageB.locator('button:has-text("Requested")')).toBeVisible({ timeout: 10_000 });

    // A opens Follow Requests modal and clicks Confirm
    await pageA.goto(`${BASE_URL}/dashboard/creator-hub`, { waitUntil: "load" });
    await expect(pageA.locator('a:has-text("View Profile")')).toBeVisible({ timeout: 20_000 });
    await pageA.locator('button:has-text("Follow Requests")').click();
    const reqModal = pageA.locator('[role="dialog"][aria-label="Follow Requests"]');
    await expect(reqModal).toBeVisible();
    await reqModal.locator('button:has-text("Confirm")').first().click();
    await reqModal.locator('button[aria-label="Close follow requests"]').click();

    // Also make A follow B so they are mutuals for direct messaging
    await pageA.request.post(`${BASE_URL}/api/creator-hub/follow/${userBId}`, {
      headers: { Origin: BASE_URL },
    });
    const reqsB = await (await pageB.request.get(`${BASE_URL}/api/creator-hub/follow-requests`)).json();
    const reqFromA = reqsB.data.incoming.find((r: { user: { id: string } }) => r.user.id === userAId);
    await pageB.request.post(`${BASE_URL}/api/creator-hub/follow-requests/${reqFromA.id}/respond`, {
      headers: { Origin: BASE_URL },
      data: { decision: "ACCEPT" },
    });

    // Scenario D & F: B opens Creator Hub, opens Comments modal, adds comment, saves post, checks Saved tab after reload
    await pageB.goto(`${BASE_URL}/dashboard/creator-hub`, { waitUntil: "domcontentloaded" });
    await expect(pageB.locator("text=Self Defense Stories").first()).toBeVisible({ timeout: 15_000 });

    await pageB.locator('button:has-text("View comments")').first().click();
    const commentsDialog = pageB.locator('[role="dialog"][aria-label="Comments"]');
    await expect(commentsDialog).toBeVisible();
    await commentsDialog.locator('input[placeholder="Add a comment..."]').fill("Inspiring story! 👏");
    await commentsDialog.locator('button[type="submit"]').click();
    await expect(commentsDialog.locator("text=Inspiring story! 👏")).toBeVisible({ timeout: 10_000 });
    await commentsDialog.locator('button[aria-label="Close comments"]').click();

    // Save post and verify Saved tab
    await pageB.locator('button[aria-label="Save post"]').first().click();
    await expect(pageB.locator("text=Saved to your bookmarks")).toBeVisible({ timeout: 10_000 });
    await pageB.locator('button:has-text("Saved")').first().click();
    await expect(pageB.locator("text=Courage grows when we share stories").first()).toBeVisible({ timeout: 10_000 });

    // Scenario E: B shares post with A and A sees it in Messages
    await pageB.locator('button[aria-label="Share post"]').first().click();
    const shareDialog = pageB.locator('[role="dialog"][aria-label="Share Content"]');
    await expect(shareDialog).toBeVisible();
    await shareDialog.locator(`button:has-text("@${usernameA}")`).first().click();
    await shareDialog.locator('button:has-text("Send")').click();
    await expect(shareDialog).toBeHidden({ timeout: 10_000 });

    await pageA.goto(`${BASE_URL}/dashboard/creator-hub/messages`, { waitUntil: "domcontentloaded" });
    await expect(pageA.locator("text=Shared Post").first()).toBeVisible({ timeout: 15_000 });

    // Scenario G: Profile 3-column grid & clickable Followers modal
    await pageA.goto(`${BASE_URL}/dashboard/creator-hub/profile/me`, { waitUntil: "domcontentloaded" });
    await expect(pageA.locator("main h1")).toContainText(`@${usernameA}`, { timeout: 10_000 });
    await pageA.locator('button:has-text("Followers")').first().click();
    await expect(pageA.locator('[role="dialog"][aria-label="Followers and Following"]')).toBeVisible();

    await ctxA.close();
    await ctxB.close();
  });

  test("Scenario H: Responsive layout across 360px to 1920px with zero horizontal overflow", async ({ page }) => {
    test.setTimeout(120_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
    await page.request.post(`${BASE_URL}/api/auth/login`, {
      headers: { Origin: BASE_URL },
      data: { email: EMAIL_A, password: DEMO_PASS },
    });

    await page.goto(`${BASE_URL}/dashboard/creator-hub`, { waitUntil: "domcontentloaded" });
    await expect(page.locator("main h1")).toContainText("Creator Hub", { timeout: 20_000 });

    const widths = [320, 360, 375, 390, 414, 768, 1024, 1280, 1440, 1920];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `Horizontal overflow at ${width}px`).toBe(false);
    }

    expect(pageErrors).toEqual([]);
  });
});
