import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

test.describe.serial("Phase 3: Patient Booking, Payment, Doctor Notifications, Transactions & Reviews", () => {
  test.afterAll(async () => {
    await prisma.$disconnect();
  });

  test("End-to-end patient booking -> payment -> confirmation popup -> doctor notification & transaction -> review", async ({
    page,
  }) => {
    // 1. Member logs in
    await page.goto("/login");
    await page.fill('input[name="email"]', "member@demo.fightdfear.test");
    await page.fill('input[name="password"]', "DemoPass123!");
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/);

    // 2. Visit approved doctors listing & view profile
    await page.goto("/doctors");
    const doctorUser = await prisma.user.findUniqueOrThrow({
      where: { email: "doctor@demo.fightdfear.test" },
    });
    await expect(page.locator("body")).toContainText(doctorUser.name);

    await page.goto(`/doctors/view/${doctorUser.id}`);
    await expect(page.locator("h1")).toContainText(doctorUser.name);

    // 3. Select date & slot and book appointment
    const firstSlotBtn = page.locator('button[aria-pressed]').filter({ hasText: /am|pm/i }).first();
    await firstSlotBtn.click();
    await page.getByRole("button", { name: /Book appointment/i }).click();

    // 4. Checkout page -> confirm payment -> Appointment Booked Successfully popup
    await page.waitForURL(/\/payments\/checkout\?orderId=/);
    const url = new URL(page.url());
    const orderId = url.searchParams.get("orderId")!;
    expect(orderId).toBeTruthy();

    await page.getByRole("button", { name: /Confirm Sandbox Payment|Pay with Razorpay/i }).click();
    const bookedModal = page.locator('[role="dialog"]');
    await expect(bookedModal).toHaveCount(1);
    await expect(bookedModal.locator("h2")).toHaveText("Appointment Booked Successfully!");
    await expect(bookedModal).toContainText("PAID");

    await bookedModal.getByRole("link", { name: "View My Appointments" }).click();
    await page.waitForURL(/\/doctors\/myAppointments/);
    await expect(page.locator("body")).toContainText(doctorUser.name);

    // 5. Doctor logs in -> sees notification & transaction
    const order = await prisma.paymentOrder.findUniqueOrThrow({ where: { id: orderId } });
    const bookingId = order.bookingId!;

    await page.request.post("/api/auth/logout", { headers: { "x-fdf-requested-with": "fdf" } });
    await page.goto("/doctors/login");
    await page.fill('input[name="email"]', "doctor@demo.fightdfear.test");
    await page.fill('input[name="password"]', "DemoPass123!");
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/doctors\/dashboard/);

    await page.goto("/doctors/dashboard/transactions");
    await expect(page.locator("body")).toContainText(orderId.slice(0, 12));
    await expect(page.locator("body")).toContainText("PAID");

    // 6. Complete appointment (via DB or doctor action) so member can review
    await prisma.booking.update({
      where: { id: bookingId },
      data: { status: "COMPLETED" },
    });

    // 7. Member submits review & cannot submit duplicate
    await page.request.post("/api/auth/logout", { headers: { "x-fdf-requested-with": "fdf" } });
    await page.goto("/login");
    await page.fill('input[name="email"]', "member@demo.fightdfear.test");
    await page.fill('input[name="password"]', "DemoPass123!");
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/);

    await page.goto("/doctors/myAppointments?tab=completed");
    const reviewSection = page.locator("article", { hasText: bookingId });
    await expect(reviewSection).toBeVisible();
    await reviewSection.locator('input[name="title"]').fill("Great consultation");
    await reviewSection
      .locator('textarea[name="comment"]')
      .fill("Very thorough and compassionate consultation experience.");
    await reviewSection.getByRole("button", { name: /Submit review/i }).click();
    await expect(page.locator("body")).toContainText("Review saved");

    // Duplicate review blocked on backend
    const dupRes = await page.request.post("/api/reviews", {
      headers: { "x-fdf-requested-with": "fdf" },
      data: { bookingId, rating: 5, comment: "Duplicate attempt should fail." },
    });
    expect(dupRes.status()).toBe(409);

    // Review appears on doctor public profile
    await page.goto(`/doctors/view/${doctorUser.id}`);
    await expect(page.locator("#reviews")).toContainText("Very thorough and compassionate consultation experience.");
  });
});
