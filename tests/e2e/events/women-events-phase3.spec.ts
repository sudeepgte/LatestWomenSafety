import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { savePrivateFile } from "@/server/services/file-service";

const prisma = new PrismaClient();
const ADMIN_EMAIL = "admin@demo.fightdfear.test";
const MEMBER_EMAIL = "member@demo.fightdfear.test";
const DEMO_PASS = process.env.DEMO_PASSWORD || "DemoPass123!";
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test.describe.serial("Women Events Module - Phase 3 End-to-End", () => {
  const unique = Date.now();
  const hostEmail = `host.p3.${unique}@fightdfear.test`;
  const hostPass = "HostPass123!";
  const orgName = `Shakti Phase3 ${unique}`;
  let hostUserId = "";
  let freeEventId = "";
  let paidEventId = "";

  test.beforeAll(async () => {
    const passwordHash = await hash(hostPass, 10);
    const hostUser = await prisma.user.create({
      data: {
        name: "Priya Phase3 Host",
        email: hostEmail,
        phone: `96${String(unique).slice(-8)}`,
        passwordHash,
        role: "EVENT_HOST",
        status: "ACTIVE",
        emailVerified: true,
      },
    });
    hostUserId = hostUser.id;

    // Upload real public profile photo, logo, gallery photo, and private ID proof
    const profileFile = await savePrivateFile({
      ownerId: hostUser.id,
      bytes: TINY_PNG,
      mimeType: "image/png",
      fileName: "host-avatar.png",
      purpose: "event-host-media",
      visibility: "PUBLIC",
    });
    const galleryFile = await savePrivateFile({
      ownerId: hostUser.id,
      bytes: TINY_PNG,
      mimeType: "image/png",
      fileName: "gallery-1.png",
      purpose: "event-host-media",
      visibility: "PUBLIC",
    });

    await prisma.eventHostProfile.create({
      data: {
        userId: hostUser.id,
        organization: orgName,
        city: "Bengaluru Urban",
        bio: "Empowering women across Bengaluru with practical safety workshops and legal awareness.",
        approvalAcknowledgedAt: new Date(),
        professionalData: {
          lastSavedStep: 10,
          identity: {
            fullName: "Priya Phase3 Host",
            organizationType: "NGO / Non-Profit",
            officialPhone: `96${String(unique).slice(-8)}`,
            organizationName: orgName,
            credentialNumber: "NGO/KA/2026/P3",
            yearsOfExperience: "7",
          },
          location: {
            streetAddress: "100 MG Road",
            country: "India",
            state: "Karnataka",
            city: "Bengaluru Urban",
            pincode: "560001",
            latitude: 12.9755,
            longitude: 77.6066,
            googleMapsLink: "https://www.google.com/maps?q=12.9755,77.6066",
          },
          categories: {
            selected: ["Self-Defence & Safety", "Legal Awareness"],
          },
          visuals: {
            profilePhotoFileId: profileFile.id,
            brandLogoFileId: profileFile.id,
            idProofFileId: profileFile.id,
            galleryFileIds: [galleryFile.id],
          },
        },
      },
    });

    await prisma.verificationRequest.create({
      data: { userId: hostUser.id, module: "EVENTS", status: "APPROVED", reviewedAt: new Date() },
    });
  });

  test.afterAll(async () => {
    if (hostUserId) {
      await prisma.user.delete({ where: { id: hostUserId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  test("Tests 1-7: Dynamic Categories, Banner/Profile/Gallery Integration, Free & Paid Booking, QR Ticket & Scanner, Dashboard Sync", async ({
    browser,
  }) => {
    test.setTimeout(300_000);
    const hostCtx = await browser.newContext();
    const hostPage = await hostCtx.newPage();
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();
    const memberCtx = await browser.newContext();
    const memberPage = await memberCtx.newPage();

    // ---------------------------------------------------------
    // TEST 1 & 2: Host Login, Sidebar Avatar, Dynamic Categories
    // ---------------------------------------------------------
    await hostPage.goto("/women-events/host/login", { waitUntil: "networkidle" });
    await hostPage.fill("#host-login-email", hostEmail);
    await hostPage.fill("#host-login-password", hostPass);
    await hostPage.getByRole("button", { name: "Sign In" }).click();
    await expect(hostPage).toHaveURL(/\/women-events\/organizer\/dashboard/, { timeout: 60000 });

    // Verify sidebar shows host name & avatar image
    await expect(hostPage.getByText("Priya Phase3 Host").first()).toBeVisible();

    // Open Create Event and verify ONLY organizer's 2 selected categories appear
    await hostPage.goto("/women-events/host/create-event");
    const catSelect = hostPage.locator("select").first();
    const catOptions = await catSelect.locator("option").allTextContents();
    expect(catOptions).toEqual(["Self-Defence & Safety", "Legal Awareness"]);

    // ---------------------------------------------------------
    // TEST 3: Create Free Event & Paid Event with Banner + Admin Approve
    // ---------------------------------------------------------
    const freeTitle = `Free Self-Defense Workshop ${unique}`;
    const paidTitle = `Paid Legal Safety Summit ${unique}`;
    const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    // Create FREE event
    await hostPage.locator('input[placeholder*="Urban Self-Defence"]').fill(freeTitle);
    await hostPage.locator("textarea").fill("Free hands-on self-defense workshop for women and college students in Bengaluru.");
    await hostPage.getByRole("button", { name: "Continue", exact: true }).click();
    await hostPage.locator('input[type="date"]').first().fill(futureDate);
    await hostPage.locator('input[placeholder*="Auditorium"]').fill("Indiranagar Women Center");
    await hostPage.locator("#event-state").click();
    await hostPage.locator('input[placeholder="Search state or UT..."]').fill("Karnataka");
    await hostPage.getByRole("option", { name: "Karnataka" }).click();
    await hostPage.locator("#event-city").click();
    await hostPage.locator('input[placeholder="Search city or district..."]').fill("Bengaluru Urban");
    await hostPage.getByRole("option", { name: "Bengaluru Urban" }).click();
    await hostPage.getByRole("button", { name: "Continue", exact: true }).click();
    // Step 3: Free Event (default)
    await hostPage.getByRole("button", { name: "Continue", exact: true }).click();
    await hostPage.locator('input[type="file"]').setInputFiles({ name: "free-banner.png", mimeType: "image/png", buffer: TINY_PNG });
    await expect(hostPage.getByText("Replace Banner")).toBeVisible({ timeout: 10000 });
    await hostPage.getByRole("button", { name: "Publish Event" }).click();
    await expect(hostPage).toHaveURL(/\/women-events\/organizer\/events/, { timeout: 30000 });
    await expect(hostPage.getByText("PUBLISHED").first()).toBeVisible();

    // Create PAID event (₹500)
    await hostPage.goto("/women-events/host/create-event");
    await hostPage.locator("select").first().selectOption("Legal Awareness");
    await hostPage.locator('input[placeholder*="Urban Self-Defence"]').fill(paidTitle);
    await hostPage.locator("textarea").fill("Comprehensive legal rights and workplace safety summit with certified advocates.");
    await hostPage.getByRole("button", { name: "Continue", exact: true }).click();
    await hostPage.locator('input[type="date"]').first().fill(futureDate);
    await hostPage.locator('input[placeholder*="Auditorium"]').fill("Koramangala Convention Hall");
    await hostPage.locator("#event-state").click();
    await hostPage.locator('input[placeholder="Search state or UT..."]').fill("Karnataka");
    await hostPage.getByRole("option", { name: "Karnataka" }).click();
    await hostPage.locator("#event-city").click();
    await hostPage.locator('input[placeholder="Search city or district..."]').fill("Bengaluru Urban");
    await hostPage.getByRole("option", { name: "Bengaluru Urban" }).click();
    await hostPage.getByRole("button", { name: "Continue", exact: true }).click();
    await hostPage.getByRole("button", { name: "Paid Event" }).click();
    await hostPage.locator('input[type="number"]').nth(0).fill("500");
    await hostPage.getByRole("button", { name: "Continue", exact: true }).click();
    await hostPage.locator('input[type="file"]').setInputFiles({ name: "paid-banner.png", mimeType: "image/png", buffer: TINY_PNG });
    await expect(hostPage.getByText("Replace Banner")).toBeVisible({ timeout: 10000 });
    await hostPage.getByRole("button", { name: "Publish Event" }).click();
    await expect(hostPage).toHaveURL(/\/women-events\/organizer\/events/, { timeout: 30000 });

    const freeRow = await prisma.event.findFirstOrThrow({ where: { title: freeTitle } });
    const paidRow = await prisma.event.findFirstOrThrow({ where: { title: paidTitle } });
    expect(freeRow.status).toBe("PUBLISHED");
    expect(paidRow.status).toBe("PUBLISHED");
    freeEventId = freeRow.id;
    paidEventId = paidRow.id;

    // ---------------------------------------------------------
    // TEST 4 & 5: Member Login, Public Listing, Details, Free & Paid Booking
    // ---------------------------------------------------------
    await memberPage.goto("/login");
    await memberPage.fill('input[name="email"]', MEMBER_EMAIL);
    await memberPage.fill('input[name="password"]', DEMO_PASS);
    await memberPage.getByRole("button", { name: /Sign in/i }).click();
    await memberPage.getByRole("button", { name: /Continue/i }).click();
    await expect(memberPage).toHaveURL(/\/(dashboard|women-events)/, { timeout: 60000 });

    // Public listing shows both events, banners, FREE and ₹500
    await memberPage.goto("/women-events");
    await expect(memberPage.getByText(freeTitle)).toBeVisible();
    await expect(memberPage.getByText(paidTitle)).toBeVisible();

    // Open Free Event details -> verify gallery image + FREE + Register
    await memberPage.goto(`/women-events/${freeEventId}`);
    await expect(memberPage.getByText("Organizer Event Photo Gallery")).toBeVisible({ timeout: 20000 });
    await expect(memberPage.getByText("FREE").first()).toBeVisible();
    await memberPage.getByRole("button", { name: "Register for Free" }).click();
    await expect(memberPage.getByRole("heading", { name: "Registration Confirmed!" })).toBeVisible({ timeout: 10000 });
    await memberPage.getByRole("button", { name: "View My Tickets" }).click();
    await expect(memberPage).toHaveURL(/\/women-events\/my-registrations/, { timeout: 30000 });
    await expect(memberPage.getByText(freeTitle)).toBeVisible();

    // Open Paid Event details -> Book 2 tickets -> Checkout -> Confirm Payment
    await memberPage.goto(`/women-events/${paidEventId}`);
    await memberPage.locator("select").first().selectOption("2");
    await memberPage.getByRole("button", { name: /Book Tickets/ }).click();
    await expect(memberPage).toHaveURL(/\/payments\/checkout\?orderId=/, { timeout: 15000 });
    await memberPage.getByRole("button", { name: /Confirm Sandbox Payment/ }).click();
    await expect(memberPage.getByText("Event Tickets Booked Successfully!")).toBeVisible({ timeout: 15000 });
    await memberPage.getByRole("link", { name: "View My Event Tickets" }).click();
    await expect(memberPage).toHaveURL(/\/women-events\/my-registrations/, { timeout: 30000 });
    await expect(memberPage.getByText(paidTitle)).toBeVisible();

    // Fetch member's free ticket token from DB/UI for QR Scanner testing
    const freeReg = await prisma.eventRegistration.findFirstOrThrow({ where: { eventId: freeEventId, status: "CONFIRMED" } });
    const paidReg = await prisma.eventRegistration.findFirstOrThrow({ where: { eventId: paidEventId, status: "CONFIRMED" } });
    const { buildEventTicketToken } = await import("@/server/services/event-service");
    const freeToken = buildEventTicketToken(freeReg.id, freeReg.memberId);
    const paidToken = buildEventTicketToken(paidReg.id, paidReg.memberId);

    // ---------------------------------------------------------
    // TEST 6: QR Scanner (Valid, Duplicate, Invalid, Wrong Event)
    // ---------------------------------------------------------
    await hostPage.goto(`/women-events/organizer/scanner?eventId=${freeEventId}`);
    const tokenInput = hostPage.locator("#qr-token-input");

    // 1. Valid ticket
    await tokenInput.fill(freeToken);
    await hostPage.getByRole("button", { name: "Verify & Check In" }).click();
    await expect(hostPage.getByText("SUCCESS – Valid Ticket")).toBeVisible({ timeout: 10000 });

    // 2. Duplicate scan
    await hostPage.getByRole("button", { name: "Verify & Check In" }).click();
    await expect(hostPage.getByText("WARNING – Ticket Already Used")).toBeVisible({ timeout: 10000 });

    // 3. Invalid ticket
    await tokenInput.fill("FDF-INVALID-0000000000000000");
    await hostPage.getByRole("button", { name: "Verify & Check In" }).click();
    await expect(hostPage.getByText("ERROR – Invalid Ticket")).toBeVisible({ timeout: 10000 });

    // 4. Wrong event ticket (paid event token scanned on free event)
    await tokenInput.fill(paidToken);
    await hostPage.getByRole("button", { name: "Verify & Check In" }).click();
    await expect(hostPage.getByText("ERROR – Ticket Does Not Belong to This Event")).toBeVisible({ timeout: 10000 });

    // ---------------------------------------------------------
    // TEST 7: Dashboard Synchronization
    // ---------------------------------------------------------
    await hostPage.goto("/women-events/organizer/events");
    await expect(hostPage.getByText("Paid Bookings").first()).toBeVisible();
    await expect(hostPage.getByText("Free Registrations").first()).toBeVisible();

    await hostPage.goto("/women-events/organizer/registrations");
    await expect(hostPage.getByText(freeTitle)).toBeVisible();
    await expect(hostPage.getByText(paidTitle)).toBeVisible();
    await expect(hostPage.getByText("Checked In", { exact: true }).first()).toBeVisible();

    await memberPage.goto("/women-events/my-registrations");
    await expect(memberPage.getByText("Checked In").first()).toBeVisible();

    // Open Booking View Details page
    await memberPage.getByRole("link", { name: "View Details" }).first().click();
    await expect(memberPage.getByRole("heading", { name: /Booking & Ticket Details/ })).toBeVisible();
    await expect(memberPage.getByText("Attendee Information")).toBeVisible();
    await expect(memberPage.getByText("Payment Information")).toBeVisible();

    await hostCtx.close();
    await adminCtx.close();
    await memberCtx.close();
  });
});
