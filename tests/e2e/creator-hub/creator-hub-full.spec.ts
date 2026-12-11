import { test, expect, type APIRequestContext } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const BASE_URL = "http://localhost:3000";
const DEMO_PASS = "DemoPass123!";
const RUN_ID = Date.now().toString().slice(-6);

const EMAIL_A = `ch.member.a.${RUN_ID}@fightdfear.test`;
const EMAIL_B = `ch.member.b.${RUN_ID}@fightdfear.test`;
const EMAIL_C = `ch.member.c.${RUN_ID}@fightdfear.test`;
const EMAIL_ADMIN = `ch.admin.${RUN_ID}@fightdfear.test`;

const prisma = new PrismaClient();

async function newApiCtx(playwright: { request: { newContext: (opts?: { extraHTTPHeaders?: Record<string, string> }) => Promise<APIRequestContext> } }) {
  return playwright.request.newContext({
    extraHTTPHeaders: { Origin: BASE_URL },
  });
}

async function apiLogin(request: APIRequestContext, email: string, password = DEMO_PASS) {
  const res = await request.post(`${BASE_URL}/api/auth/login`, {
    data: { email, password },
  });
  if (!res.ok()) {
    throw new Error(`Login failed for ${email}: ${res.status()} ${await res.text()}`);
  }
}

test.describe("Creator Hub — Complete E2E, Security, Responsive & Regression Suite", () => {
  test.describe.configure({ mode: "serial" });

  let userAId = "";
  let userBId = "";
  let userCId = "";
  let adminId = "";

  let postId = "";
  let reelId = "";
  let storyId = "";
  let expiredStoryId = "";
  let groupId = "";
  let reportId = "";

  test.beforeAll(async () => {
    const passwordHash = await bcrypt.hash(DEMO_PASS, 10);
    const [a, b, c, adm] = await Promise.all([
      prisma.user.create({
        data: {
          email: EMAIL_A,
          name: `Creator A ${RUN_ID}`,
          passwordHash,
          role: "MEMBER",
          status: "ACTIVE",
          emailVerified: true,
        },
      }),
      prisma.user.create({
        data: {
          email: EMAIL_B,
          name: `Creator B ${RUN_ID}`,
          passwordHash,
          role: "MEMBER",
          status: "ACTIVE",
          emailVerified: true,
        },
      }),
      prisma.user.create({
        data: {
          email: EMAIL_C,
          name: `Creator C ${RUN_ID}`,
          passwordHash,
          role: "MEMBER",
          status: "ACTIVE",
          emailVerified: true,
        },
      }),
      prisma.user.create({
        data: {
          email: EMAIL_ADMIN,
          name: `Creator Admin ${RUN_ID}`,
          passwordHash,
          role: "ADMIN",
          status: "ACTIVE",
          emailVerified: true,
        },
      }),
    ]);
    userAId = a.id;
    userBId = b.id;
    userCId = c.id;
    adminId = adm.id;
  });

  test.afterAll(async () => {
    const ids = [userAId, userBId, userCId, adminId].filter(Boolean);
    if (ids.length > 0) {
      await prisma.message.deleteMany({ where: { senderId: { in: ids } } });
      await prisma.auditLog.deleteMany({ where: { actorId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.$disconnect();
  });

  test("Scenario 1 & 3: Post creation, persistence & private content security", async ({ playwright }) => {
    const ctxA = await newApiCtx(playwright);
    const ctxC = await newApiCtx(playwright);

    await apiLogin(ctxA, EMAIL_A);
    await apiLogin(ctxC, EMAIL_C);

    // Member A creates a FOLLOWERS-only post
    const createRes = await ctxA.post(`${BASE_URL}/api/creator-hub/posts`, {
      data: {
        kind: "TEXT",
        caption: `Empowerment tip #safety_${RUN_ID}`,
        category: "Safety Awareness",
        hashtags: [`safety_${RUN_ID}`],
        audience: "FOLLOWERS",
        status: "PUBLISHED",
      },
    });
    expect(createRes.ok()).toBeTruthy();
    const createdJson = await createRes.json();
    postId = createdJson.data.id;
    expect(postId).toBeTruthy();

    // Member C (not following A) must be denied access to follower-only post
    const denyRes = await ctxC.get(`${BASE_URL}/api/creator-hub/posts/${postId}`);
    expect(denyRes.status()).toBe(403);

    // Member C must not see A's follower-only post in feed
    const feedC = await ctxC.get(`${BASE_URL}/api/creator-hub/feed?filter=latest`);
    expect(feedC.ok()).toBeTruthy();
    const feedCJson = await feedC.json();
    expect(feedCJson.data.items.some((p: { id: string }) => p.id === postId)).toBeFalsy();

    await ctxA.dispose();
    await ctxC.dispose();
  });

  test("Scenario 2 & 5: Follow request flow, likes, comments & replies", async ({ playwright }) => {
    const ctxA = await newApiCtx(playwright);
    const ctxB = await newApiCtx(playwright);
    await apiLogin(ctxA, EMAIL_A);
    await apiLogin(ctxB, EMAIL_B);

    // Ensure profiles exist
    await ctxA.get(`${BASE_URL}/api/creator-hub/profiles/me`);
    await ctxB.get(`${BASE_URL}/api/creator-hub/profiles/me`);

    // B sends follow request to A
    const followRes = await ctxB.post(`${BASE_URL}/api/creator-hub/follow/${userAId}`);
    if (!followRes.ok()) {
      throw new Error(`Follow failed: ${followRes.status()} ${await followRes.text()}`);
    }
    const followJson = await followRes.json();
    expect(followJson.data.status).toBe("REQUESTED");

    // Duplicate follow request stays idempotent
    const dupFollowRes = await ctxB.post(`${BASE_URL}/api/creator-hub/follow/${userAId}`);
    expect(dupFollowRes.ok()).toBeTruthy();

    // Self-follow is rejected
    const selfFollowRes = await ctxB.post(`${BASE_URL}/api/creator-hub/follow/${userBId}`);
    expect(selfFollowRes.status()).toBe(400);

    // A lists incoming requests and accepts B
    const reqsRes = await ctxA.get(`${BASE_URL}/api/creator-hub/follow-requests`);
    const reqsJson = await reqsRes.json();
    const reqFromB = reqsJson.data.incoming.find((r: { user: { id: string } }) => r.user.id === userBId);
    expect(reqFromB).toBeTruthy();

    const acceptRes = await ctxA.post(`${BASE_URL}/api/creator-hub/follow-requests/${reqFromB.id}/respond`, {
      data: { decision: "ACCEPT" },
    });
    expect(acceptRes.ok()).toBeTruthy();

    // Now B can view A's follower-only post, like, comment, and reply
    const viewRes = await ctxB.get(`${BASE_URL}/api/creator-hub/posts/${postId}`);
    expect(viewRes.ok()).toBeTruthy();

    const likeRes = await ctxB.post(`${BASE_URL}/api/creator-hub/posts/${postId}/like`);
    expect(likeRes.ok()).toBeTruthy();
    const likeJson = await likeRes.json();
    expect(likeJson.data.liked).toBe(true);
    expect(likeJson.data.likeCount).toBe(1);

    const commentRes = await ctxB.post(`${BASE_URL}/api/creator-hub/posts/${postId}/comments`, {
      data: { body: "Very helpful safety advice!" },
    });
    expect(commentRes.ok()).toBeTruthy();
    const commentJson = await commentRes.json();
    const commentId = commentJson.data.id;

    const replyRes = await ctxA.post(`${BASE_URL}/api/creator-hub/posts/${postId}/comments`, {
      data: { body: "Glad it helped!", parentId: commentId },
    });
    expect(replyRes.ok()).toBeTruthy();

    // Empty comment rejected
    const emptyComment = await ctxB.post(`${BASE_URL}/api/creator-hub/posts/${postId}/comments`, {
      data: { body: "   " },
    });
    expect(emptyComment.status()).toBe(400);

    await ctxA.dispose();
    await ctxB.dispose();
  });

  test("Scenario 4 & 6: Reel upload/creation, saving & private collections", async ({ playwright }) => {
    const ctxA = await newApiCtx(playwright);
    const ctxB = await newApiCtx(playwright);
    const ctxC = await newApiCtx(playwright);
    await apiLogin(ctxA, EMAIL_A);
    await apiLogin(ctxB, EMAIL_B);
    await apiLogin(ctxC, EMAIL_C);

    // Upload minimal valid MP4 header bytes for reel test
    const fakeMp4 = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32, 0x00, 0x00, 0x00, 0x00]);
    const upRes = await ctxA.post(`${BASE_URL}/api/creator-hub/upload`, {
      multipart: {
        purpose: "creator_hub_video",
        file: { name: "reel-test.mp4", mimeType: "video/mp4", buffer: fakeMp4 },
      },
    });
    expect(upRes.ok()).toBeTruthy();
    const upJson = await upRes.json();
    const videoFileId = upJson.data.id;

    // Malicious file mismatch (text pretending to be PNG) must be rejected
    const badUpload = await ctxA.post(`${BASE_URL}/api/creator-hub/upload`, {
      multipart: {
        purpose: "creator_hub_image",
        file: { name: "bad.png", mimeType: "image/png", buffer: Buffer.from("not a png") },
      },
    });
    expect(badUpload.status()).toBe(400);

    // A publishes reel (FOLLOWERS only)
    const reelRes = await ctxA.post(`${BASE_URL}/api/creator-hub/posts`, {
      data: {
        kind: "REEL",
        caption: "Self-defense stance quick guide",
        category: "Safety Awareness",
        audience: "FOLLOWERS",
        status: "PUBLISHED",
        media: [{ fileId: videoFileId, mediaType: "VIDEO" }],
      },
    });
    expect(reelRes.ok()).toBeTruthy();
    const reelJson = await reelRes.json();
    reelId = reelJson.data.id;

    // C cannot access private reel media directly
    const mediaDeny = await ctxC.get(`${BASE_URL}/api/creator-hub/media/${videoFileId}`);
    expect(mediaDeny.status()).toBe(403);

    // B saves post and reel into a private collection
    const colRes = await ctxB.post(`${BASE_URL}/api/creator-hub/collections`, {
      data: { name: `Inspiration_${RUN_ID}` },
    });
    expect(colRes.ok()).toBeTruthy();
    const colId = (await colRes.json()).data.id;

    const saveRes = await ctxB.post(`${BASE_URL}/api/creator-hub/posts/${reelId}/save`, {
      data: { collectionId: colId },
    });
    expect(saveRes.ok()).toBeTruthy();
    expect((await saveRes.json()).data.saved).toBe(true);

    const savedList = await ctxB.get(`${BASE_URL}/api/creator-hub/saved?collectionId=${colId}`);
    expect(savedList.ok()).toBeTruthy();
    expect((await savedList.json()).data.items.some((i: { post: { id: string } }) => i.post.id === reelId)).toBeTruthy();

    await ctxA.dispose();
    await ctxB.dispose();
    await ctxC.dispose();
  });

  test("Scenario 7: Stories creation, viewing, reacting, viewer privacy & expiration", async ({ playwright }) => {
    const ctxA = await newApiCtx(playwright);
    const ctxB = await newApiCtx(playwright);
    await apiLogin(ctxA, EMAIL_A);
    await apiLogin(ctxB, EMAIL_B);

    const storyRes = await ctxA.post(`${BASE_URL}/api/creator-hub/stories`, {
      data: {
        mediaType: "TEXT",
        textContent: "Stay safe and support each other!",
        bgTheme: "rose",
        audience: "FOLLOWERS",
      },
    });
    expect(storyRes.ok()).toBeTruthy();
    storyId = (await storyRes.json()).data.id;

    // B views and reacts to story
    const viewRes = await ctxB.post(`${BASE_URL}/api/creator-hub/stories/${storyId}/view`);
    expect(viewRes.ok()).toBeTruthy();

    const reactRes = await ctxB.post(`${BASE_URL}/api/creator-hub/stories/${storyId}/react`, {
      data: { emoji: "❤️" },
    });
    expect(reactRes.ok()).toBeTruthy();

    // B cannot inspect A's story viewer list
    const viewerDeny = await ctxB.get(`${BASE_URL}/api/creator-hub/stories/${storyId}/viewers`);
    expect(viewerDeny.status()).toBe(403);

    // A can inspect own story viewer list
    const viewerOk = await ctxA.get(`${BASE_URL}/api/creator-hub/stories/${storyId}/viewers`);
    expect(viewerOk.ok()).toBeTruthy();
    expect((await viewerOk.json()).data.totalViews).toBe(1);

    // Expired story cannot be accessed
    const exp = await prisma.socialStory.create({
      data: {
        authorId: userAId,
        mediaType: "TEXT",
        textContent: "Expired story",
        audience: "FOLLOWERS",
        status: "PUBLISHED",
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    expiredStoryId = exp.id;
    const expView = await ctxB.post(`${BASE_URL}/api/creator-hub/stories/${expiredStoryId}/view`);
    expect(expView.status()).toBe(404);

    await ctxA.dispose();
    await ctxB.dispose();
  });

  test("Scenario 8 & 9: Private messaging, content sharing, and Community Groups", async ({ playwright }) => {
    const ctxA = await newApiCtx(playwright);
    const ctxB = await newApiCtx(playwright);
    const ctxC = await newApiCtx(playwright);
    await apiLogin(ctxA, EMAIL_A);
    await apiLogin(ctxB, EMAIL_B);
    await apiLogin(ctxC, EMAIL_C);

    // Make A & B mutual followers so direct messaging is active
    await ctxA.post(`${BASE_URL}/api/creator-hub/follow/${userBId}`);
    const reqsB = await (await ctxB.get(`${BASE_URL}/api/creator-hub/follow-requests`)).json();
    const reqFromA = reqsB.data.incoming.find((r: { user: { id: string } }) => r.user.id === userAId);
    await ctxB.post(`${BASE_URL}/api/creator-hub/follow-requests/${reqFromA.id}/respond`, {
      data: { decision: "ACCEPT" },
    });

    // A creates a private group and invites B
    const grpRes = await ctxA.post(`${BASE_URL}/api/creator-hub/groups`, {
      data: {
        name: `Safety Circle ${RUN_ID}`,
        description: "Private circle for women safety discussions.",
        category: "Women Safety Awareness",
        privacy: "PRIVATE",
      },
    });
    expect(grpRes.ok()).toBeTruthy();
    groupId = (await grpRes.json()).data.id;

    // Update A's privacy to allow group invites from followers (default is FOLLOWERS)
    await ctxA.post(`${BASE_URL}/api/creator-hub/groups/${groupId}/invite`, {
      data: { inviteeId: userBId },
    });
    const grpListB = await (await ctxB.get(`${BASE_URL}/api/creator-hub/groups`)).json();
    const inv = grpListB.data.invitations.find((i: { group: { id: string } }) => i.group.id === groupId);
    expect(inv).toBeTruthy();
    await ctxB.post(`${BASE_URL}/api/creator-hub/group-invites/${inv.id}/respond`, {
      data: { decision: "ACCEPT" },
    });

    // A shares reel to B in direct chat
    const shareRes = await ctxA.post(`${BASE_URL}/api/creator-hub/share`, {
      data: {
        postId: reelId,
        recipientUserIds: [userBId],
        message: "Watch this quick safety reel!",
      },
    });
    expect(shareRes.ok()).toBeTruthy();
    const convId = (await shareRes.json()).data.conversationIds[0];

    // B reads the shared reel message; C (non-participant) is denied 403
    const msgsB = await ctxB.get(`${BASE_URL}/api/creator-hub/conversations/${convId}`);
    expect(msgsB.ok()).toBeTruthy();
    const denyC = await ctxC.get(`${BASE_URL}/api/creator-hub/conversations/${convId}`);
    expect(denyC.status()).toBe(403);

    await ctxA.dispose();
    await ctxB.dispose();
    await ctxC.dispose();
  });

  test("Scenario 10 & 11: Blocking, Reporting & Admin Moderation Audit Trail", async ({ playwright }) => {
    const ctxA = await newApiCtx(playwright);
    const ctxB = await newApiCtx(playwright);
    const ctxC = await newApiCtx(playwright);
    const ctxAdmin = await newApiCtx(playwright);

    await apiLogin(ctxA, EMAIL_A);
    await apiLogin(ctxB, EMAIL_B);
    await apiLogin(ctxC, EMAIL_C);
    await apiLogin(ctxAdmin, EMAIL_ADMIN);

    // B reports A's post
    const repRes = await ctxB.post(`${BASE_URL}/api/creator-hub/reports`, {
      data: {
        targetType: "POST",
        targetId: postId,
        category: "SPAM",
        explanation: "Automated moderation test report",
      },
    });
    expect(repRes.ok()).toBeTruthy();
    reportId = (await repRes.json()).data.id;

    // Non-admin member C cannot access admin moderation endpoints
    const nonAdminDeny = await ctxC.get(`${BASE_URL}/api/admin/creator-hub/reports`);
    expect([401, 403]).toContain(nonAdminDeny.status());

    // Admin reviews report and dismisses it, creating moderation audit trail
    const modRes = await ctxAdmin.post(`${BASE_URL}/api/admin/creator-hub/moderate`, {
      data: {
        reportId,
        targetType: "POST",
        targetId: postId,
        targetUserId: userAId,
        action: "DISMISS_REPORT",
        reason: "Verified safe community content",
      },
    });
    expect(modRes.ok()).toBeTruthy();

    const historyRes = await ctxAdmin.get(`${BASE_URL}/api/admin/creator-hub/history`);
    expect(historyRes.ok()).toBeTruthy();
    const historyJson = await historyRes.json();
    expect(historyJson.data.some((h: { reportId: string }) => h.reportId === reportId)).toBeTruthy();

    // A blocks C -> C cannot follow A
    const blockRes = await ctxA.post(`${BASE_URL}/api/creator-hub/safety/block/${userCId}`);
    expect(blockRes.ok()).toBeTruthy();
    const blockedFollow = await ctxC.post(`${BASE_URL}/api/creator-hub/follow/${userAId}`);
    expect(blockedFollow.status()).toBe(403);

    await ctxA.dispose();
    await ctxB.dispose();
    await ctxC.dispose();
    await ctxAdmin.dispose();
  });

  test("Scenario 12a: Creator Hub Core Routes & Console Check", async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400 && (r.url().includes("creator-hub") || r.url().includes("/dashboard"))) {
        errors.push(`HTTP ${r.status()} ${r.url()}`);
      }
    });

    await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
    const loginRes = await page.request.post(`${BASE_URL}/api/auth/login`, {
      headers: { Origin: BASE_URL },
      data: { email: EMAIL_A, password: DEMO_PASS },
    });
    expect(loginRes.ok()).toBeTruthy();

    for (const route of [
      "/dashboard/creator-hub",
      "/dashboard/creator-hub/explore",
      "/dashboard/creator-hub/reels",
      "/dashboard/creator-hub/stories",
      "/dashboard/creator-hub/groups",
      "/dashboard/creator-hub/messages",
    ]) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: "domcontentloaded", timeout: 90_000 });
      await expect(page.locator("main h1 >> visible=true").first()).toBeVisible({ timeout: 45_000 });
    }

    expect(errors).toEqual([]);
  });

  test("Scenario 12b: Creator Hub Secondary Routes & Responsive Viewports (360px-1920px)", async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400 && (r.url().includes("creator-hub") || r.url().includes("/dashboard"))) {
        errors.push(`HTTP ${r.status()} ${r.url()}`);
      }
    });

    await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
    const loginRes = await page.request.post(`${BASE_URL}/api/auth/login`, {
      headers: { Origin: BASE_URL },
      data: { email: EMAIL_A, password: DEMO_PASS },
    });
    expect(loginRes.ok()).toBeTruthy();

    for (const route of [
      "/dashboard/creator-hub/requests",
      "/dashboard/creator-hub/saved",
      "/dashboard/creator-hub/my-content",
      "/dashboard/creator-hub/profile/me",
      "/dashboard/creator-hub/settings",
    ]) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: "domcontentloaded", timeout: 90_000 });
      await expect(page.locator("main h1 >> visible=true").first()).toBeVisible({ timeout: 45_000 });
    }

    const viewports = [
      { width: 360, height: 800 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ];
    await page.goto(`${BASE_URL}/dashboard/creator-hub`, { waitUntil: "domcontentloaded" });
    await expect(page.locator("main h1").first()).toContainText("Creator Hub", { timeout: 30_000 });
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `Horizontal overflow at ${vp.width}px`).toBe(false);
    }

    expect(errors).toEqual([]);
  });

  test("Scenario 13: Existing Member Portal Regression Checks", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
    const loginRes = await page.request.post(`${BASE_URL}/api/auth/login`, {
      headers: { Origin: BASE_URL },
      data: { email: EMAIL_A, password: DEMO_PASS },
    });
    expect(loginRes.ok()).toBeTruthy();

    await page.setViewportSize({ width: 1440, height: 900 });
    for (const regRoute of ["/dashboard", "/doctors/myAppointments", "/women-events/my-registrations"]) {
      await page.goto(`${BASE_URL}${regRoute}`, { waitUntil: "domcontentloaded", timeout: 60_000 });
      await expect(page.locator("main").first()).toBeVisible({ timeout: 30_000 });
      expect(page.url()).toContain(regRoute);
    }
  });
});
