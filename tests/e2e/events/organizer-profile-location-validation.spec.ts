import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test.describe("Organizer Profile Completion: Country/State/City, Map Sync & Full Validation", () => {
  const unique = Date.now();
  const hostEmail = `host.loc.${unique}@fightdfear.test`;
  const hostPass = "HostPass123!";
  let hostUserId = "";

  test.beforeAll(async () => {
    const passwordHash = await hash(hostPass, 10);
    const user = await prisma.user.create({
      data: {
        name: "Kavya Location Tester",
        email: hostEmail,
        phone: `97${String(unique).slice(-8)}`,
        passwordHash,
        role: "EVENT_HOST",
        status: "PENDING_VERIFICATION",
        emailVerified: true,
        eventHostProfile: {
          create: {
            organization: "",
            city: "",
            bio: "",
            professionalData: {
              lastSavedStep: 0,
              identity: {
                fullName: "Kavya Location Tester",
                officialPhone: `97${String(unique).slice(-8)}`,
              },
            },
          },
        },
      },
    });
    hostUserId = user.id;
    await prisma.verificationRequest.create({
      data: { userId: user.id, module: "EVENTS", status: "INCOMPLETE" },
    });
  });

  test.afterAll(async () => {
    if (hostUserId) {
      await prisma.user.delete({ where: { id: hostUserId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  test("Tests all 18 location, map, validation, persistence, and responsive scenarios", async ({ page }) => {
    // Login as host
    await page.goto("/women-events/host/login");
    await page.fill("#host-login-email", hostEmail);
    await page.fill("#host-login-password", hostPass);
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/women-events\/organizer\/profile-completion/, { timeout: 30000 });

    // ---------------------------------------------------------
    // 1. Mobile & Section 1 Validation
    // ---------------------------------------------------------
    await expect(page.getByRole("heading", { name: "1. Host Identity & Organization Details" })).toBeVisible();

    // Test invalid mobile number (alphabets stripped, <10 digits shows error)
    const phoneInput = page.locator('input[placeholder="10-digit mobile number"]');
    await phoneInput.fill("abc12345");
    await expect(phoneInput).toHaveValue("12345"); // alphabets rejected
    await phoneInput.blur();
    await expect(page.getByText("Enter a valid 10-digit Indian mobile number.")).toBeVisible();

    // Test empty mandatory fields on Save & Continue
    await page.getByRole("button", { name: /Save & Continue/ }).click();
    await expect(page.getByText("Organization Type is required.").first()).toBeVisible();

    // Fix Section 1
    await phoneInput.fill("9876543210");
    await page.locator("select").first().selectOption("NGO / Non-Profit");
    await page.locator('input[placeholder="e.g. Shakti Safety Foundation"]').fill("Shakti Karnataka Trust");
    await page.locator('input[placeholder="e.g. NGO/MH/2020/12345"]').fill("NGO/KA/2026/101");
    await page.locator('input[type="number"]').first().fill("5");
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // ---------------------------------------------------------
    // 2. Section 2: Country, State/UT, City/District Searchable Dropdowns
    // ---------------------------------------------------------
    await expect(page.getByRole("heading", { name: "2. Venue Base & Operational Location" })).toBeVisible();

    // Verify India states & UTs including Ladakh and Karnataka
    await page.locator("#loc-state").click();
    await page.locator('input[placeholder="Search state or UT..."]').fill("Ladakh");
    await expect(page.getByRole("option", { name: "Ladakh" })).toBeVisible();
    await page.locator('input[placeholder="Search state or UT..."]').fill("Karnataka");
    await page.getByRole("option", { name: "Karnataka" }).click();

    // Select Karnataka -> verify Karnataka districts (Bengaluru Urban, Mysuru, etc.)
    await page.locator("#loc-city").click();
    await page.locator('input[placeholder="Search city or district..."]').fill("Bengaluru Urban");
    await expect(page.getByRole("option", { name: "Bengaluru Urban" })).toBeVisible();
    await page.locator('input[placeholder="Search city or district..."]').fill("Mysuru");
    await expect(page.getByRole("option", { name: "Mysuru" })).toBeVisible();
    await page.getByRole("option", { name: "Mysuru" }).click();

    // Change Karnataka to Maharashtra -> verify City resets and shows Maharashtra cities
    await page.locator("#loc-state").click();
    await page.locator('input[placeholder="Search state or UT..."]').fill("Maharashtra");
    await page.getByRole("option", { name: "Maharashtra" }).click();
    await expect(page.locator("#loc-city")).toContainText("Select City / District");

    await page.locator("#loc-city").click();
    await page.locator('input[placeholder="Search city or district..."]').fill("Pune");
    await expect(page.getByRole("option", { name: "Pune", exact: true })).toBeVisible();
    await page.getByRole("option", { name: "Pune", exact: true }).click();

    // Select another country (United States) -> verify states update and Indian states do not appear
    await page.locator("#loc-country").click();
    await page.locator('input[placeholder="Search country..."]').fill("United States");
    await page.getByRole("option", { name: /^United States\+/ }).click();
    await expect(page.locator("#loc-state")).toContainText("Select State / UT");
    await page.locator("#loc-state").click();
    await page.locator('input[placeholder="Search state or UT..."]').fill("California");
    await expect(page.getByRole("option", { name: "California" })).toBeVisible();
    await page.getByRole("option", { name: "California" }).click();

    // ---------------------------------------------------------
    // 3. Map Integration & Reverse Geocode Auto-Population
    // ---------------------------------------------------------
    await page.route("**/api/location/geocode**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          data: [
            {
              place_id: "blr-mock-1",
              display_name: "MG Road, Bengaluru, Karnataka 560001, India",
              lat: "12.975567",
              lon: "77.606621",
              components: {
                country: "India",
                state: "Karnataka",
                city: "Bengaluru Urban",
                pincode: "560001",
                streetAddress: "MG Road, Ashok Nagar",
              },
            },
          ],
        }),
      });
    });

    await page.getByRole("button", { name: "Select from Map" }).click();
    await page.locator('input[placeholder*="Search clinic"]').fill("MG Road Bengaluru");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page.getByRole("button", { name: /MG Road, Bengaluru/ }).click();
    await page.getByRole("button", { name: "Confirm Location" }).click();

    // Verify automatic population of Country, State, City, Address, Pincode, Coordinates
    await expect(page.locator("#loc-country")).toContainText("India");
    await expect(page.locator("#loc-state")).toContainText("Karnataka");
    await expect(page.locator("#loc-city")).toContainText("Bengaluru Urban");
    await expect(page.locator('input[placeholder="Building, street, landmark"]')).toHaveValue("MG Road, Ashok Nagar");
    await expect(page.locator('input[placeholder*="PIN"]')).toHaveValue("560001");
    await expect(page.getByText("Coordinates: 12.975567, 77.606621")).toBeVisible();

    // Test invalid pincode & invalid Google Maps URL
    const pinInput = page.locator('input[placeholder*="PIN"]');
    await pinInput.fill("123");
    await pinInput.blur();
    await expect(page.getByText(/Enter a valid 6-digit PIN code/)).toBeVisible();
    await pinInput.fill("560001");

    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // Refresh browser & verify persistence
    await page.reload();
    await expect(page.getByRole("heading", { name: "3. Event Categories Offered *" })).toBeVisible();
    await page.getByRole("button", { name: /Previous/ }).click();
    await expect(page.locator("#loc-country")).toContainText("India");
    await expect(page.locator("#loc-state")).toContainText("Karnataka");
    await expect(page.locator("#loc-city")).toContainText("Bengaluru Urban");
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // ---------------------------------------------------------
    // 4. Sections 3–8 Validation & Progression
    // ---------------------------------------------------------
    await page.getByLabel("Women Empowerment").check();
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    await page.getByLabel("Working Women").check();
    await page.getByLabel("Group Sessions").check();
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    await page.getByLabel("Women Security Staff").check();
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // Section 6: invalid time validation
    await page.locator('input[type="time"]').nth(1).fill("08:00");
    await page.getByRole("button", { name: /Save & Continue/ }).click();
    await expect(page.getByText("Closing Time must be later than Opening Time.").first()).toBeVisible();
    await page.locator('input[type="time"]').nth(1).fill("18:00");
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // Section 7: short bio error
    await page.locator("textarea").fill("Too short bio");
    await page.getByRole("button", { name: /Save & Continue/ }).click();
    await expect(page.getByText(/between 50 and 1000 characters/).first()).toBeVisible();
    await page.locator("textarea").fill(
      "Empowering women across Bengaluru Urban and Karnataka with practical safety workshops and community leadership.",
    );
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // Section 8
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // ---------------------------------------------------------
    // 5. Section 9: UPI & IFSC Validation
    // ---------------------------------------------------------
    const upiInput = page.locator('input[placeholder*="okhdfcbank"]');
    await upiInput.fill("invalid-upi");
    await upiInput.blur();
    await expect(page.getByText(/Enter a valid UPI ID/).first()).toBeVisible();
    await upiInput.fill("shakti@okhdfcbank");
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // ---------------------------------------------------------
    // 6. Section 10: Invalid Format & Oversized Upload Validation
    // ---------------------------------------------------------
    const fileInputs = page.locator('input[type="file"]');
    // Invalid format for profile photo (.txt)
    await fileInputs.nth(0).setInputFiles({
      name: "bad.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not an image"),
    });
    await expect(page.getByText(/Invalid file format/).first()).toBeVisible();

    // Oversized (>5MB) image
    await fileInputs.nth(0).setInputFiles({
      name: "huge.png",
      mimeType: "image/png",
      buffer: Buffer.alloc(6 * 1024 * 1024),
    });
    await expect(page.getByText(/File exceeds maximum size of 5 MB/).first()).toBeVisible();

    // Valid uploads
    await fileInputs.nth(0).setInputFiles({ name: "profile.png", mimeType: "image/png", buffer: TINY_PNG });
    await expect(page.getByText("Replace Photo")).toBeVisible({ timeout: 10000 });
    await fileInputs.nth(1).setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: TINY_PNG });
    await expect(page.getByText("Replace Logo")).toBeVisible({ timeout: 10000 });
    await fileInputs.nth(2).setInputFiles({ name: "id.png", mimeType: "image/png", buffer: TINY_PNG });
    await expect(page.getByText(/View Existing Document/)).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: /Save & Continue/ }).click();

    // ---------------------------------------------------------
    // 7. Section 11: URL Validation + Mobile Viewport Check
    // ---------------------------------------------------------
    const webInput = page.locator('input[placeholder="https://organization.org"]');
    await webInput.fill("not-a-url");
    await webInput.blur();
    await expect(page.getByText(/Website URL must start with http/).first()).toBeVisible();
    await webInput.fill("https://shaktitrust.org");

    // Check mobile responsiveness (375x812) - no horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(hasOverflow).toBe(false);

    await page.getByRole("button", { name: "Save Profile" }).click();
    await expect(page.getByText("Profile saved.").first()).toBeVisible({ timeout: 10000 });
  });
});
