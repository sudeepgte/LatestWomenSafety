import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function extractOtp(body: string): string {
  const m = body.match(/\b(\d{6})\b/);
  if (!m) throw new Error(`OTP not found in ${body}`);
  return m[1];
}

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=",
  "base64",
);
const TINY_PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");

test.describe.serial("Phase 2: 7-Step Doctor Profile Wizard, Drafts, Admin Verification & Approval", () => {
  const ts = Date.now();
  const docEmail = `dr.wizard.${ts}@fightdfear.test`;
  const docPhone = `9${String(ts).slice(-9)}`;
  const docPass = "doc123";

  test.afterAll(async () => {
    await prisma.$disconnect();
  });

  test("7-step wizard: Register -> Locked Sidebar -> Step 1..7 -> Save Draft -> Restore -> Submit -> Admin Approve -> Unlock", async ({
    page,
  }) => {
    // 1. Register via OTP
    await page.goto("/doctors/register");
    await page.fill('input[name="name"]', "Dr. Priya Kulkarni");
    await page.fill('input[name="email"]', docEmail);
    await page.getByRole("button", { name: /Send OTP/i }).click();
    await expect(page.locator('input[name="otp"]')).toBeVisible();

    const otpLog = await prisma.emailLog.findFirst({
      where: { toAddress: docEmail, subject: "Your Fight D Fear Doctor Registration OTP" },
      orderBy: { createdAt: "desc" },
    });
    await page.fill('input[name="otp"]', extractOtp(otpLog!.body));
    await page.getByRole("button", { name: /Verify OTP/i }).click();
    await expect(page.locator("body")).toContainText("Verified");

    await page.fill('input[name="phone"]', docPhone);
    await page.fill('input[name="password"]', docPass);
    await page.fill('input[name="confirmPassword"]', docPass);
    await page.click('button[type="submit"]');
    await page.locator('[role="dialog"]').getByRole("button", { name: "Continue to Login" }).click();
    await page.waitForURL(/\/doctors\/login/);

    // 2. First Login -> Dashboard -> Complete My Profile -> Profile Completion Wizard
    await page.fill('input[name="password"]', docPass);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/doctors\/dashboard/);
    await expect(page.locator('[role="dialog"] h2')).toHaveText("Complete Your Doctor Profile");
    await page.locator('[role="dialog"]').getByRole("link", { name: /Complete My Profile/i }).click();
    await page.waitForURL(/\/doctors\/profile-completion/);

    // Sidebar: My Profile is first & other features are disabled (aria-disabled="true")
    await expect(page.locator("aside nav a").first()).toContainText("My Profile");
    await expect(page.locator('aside nav span[aria-disabled="true"]').first()).toBeVisible();

    // STEP 1: Personal Information
    await expect(page.locator("h2")).toContainText("Step 1: Personal Information");
    await page.locator('input[accept="image/jpeg,image/png"]').setInputFiles({
      name: "avatar.png",
      mimeType: "image/png",
      buffer: TINY_PNG,
    });
    await expect(page.locator('img[alt="Doctor profile photo"]')).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();

    // STEP 2: Professional Information
    await expect(page.locator("h2")).toContainText("Step 2: Professional Information");
    await page.fill('input[placeholder="NMC-2020-12345"]', `NMC-${ts}`);
    await page.locator('input[type="number"][max="50"]').fill("9");
    await page.locator("textarea").fill(
      "Senior Gynecologist with 9 years of experience in women wellness, high-risk obstetrics, and preventive clinical care.",
    );

    // Save Draft from the middle of the wizard
    await page.getByRole("button", { name: /Save Draft/i }).click();
    await expect(page.locator("body")).toContainText("Your profile has been saved as a draft.");
    await expect(page.locator("body")).toContainText("Last saved:");

    // Logout & log back in to verify draft restoration
    await page.request.post("/api/auth/logout", { headers: { "x-fdf-requested-with": "fdf" } });
    await page.goto("/doctors/login");
    await page.fill('input[name="email"]', docEmail);
    await page.fill('input[name="password"]', docPass);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/doctors\/dashboard/);
    await page.goto("/doctors/profile-completion");

    // Step 1 -> Next -> Step 2 should still have NMC-${ts} and bio
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.locator('input[placeholder="NMC-2020-12345"]')).toHaveValue(`NMC-${ts}`);
    await page.getByRole("button", { name: "Next" }).click();

    // STEP 3: Clinic & Location
    await expect(page.locator("h2")).toContainText("Step 3: Clinic & Location");
    await page.fill('input[placeholder="City Women Health Clinic"]', "Sahyadri Women Clinic");
    await page.fill('input[placeholder="Suite 401, Healthcare Towers, 14th Road"]', "12 FC Road, Shivajinagar");
    await page.fill('input[placeholder*="PIN code"], input[placeholder*="400001"]', "411004");
    await page.getByRole("button", { name: /Select from Map/i }).click();
    await page.fill('input[placeholder="e.g. 19.076090"]', "18.520430");
    await page.fill('input[placeholder="e.g. 72.877426"]', "73.856743");
    await page.fill('input[placeholder="Selected clinic address"]', "FC Road, Pune, Maharashtra");
    await page.getByRole("button", { name: "Confirm Location" }).click();
    await page.getByRole("button", { name: "Next" }).click();

    // STEP 4: Consultation & Fees
    await expect(page.locator("h2")).toContainText("Step 4: Consultation Modes & Fees");
    await page.getByRole("button", { name: "Next" }).click();

    // STEP 5: Availability
    await expect(page.locator("h2")).toContainText("Step 5: Availability & Schedule");
    await page.getByRole("button", { name: "Next" }).click();

    // STEP 6: Payout Information
    await expect(page.locator("h2")).toContainText("Step 6: Payout Information");
    await page.fill('input[placeholder="doctor@upi"]', "priya@oksbi");
    await page.fill('input[placeholder="Dr. Priya Sharma"]', "Dr. Priya Kulkarni");
    await page.fill('input[placeholder="State Bank of India"]', "State Bank of India");
    await page.fill('input[placeholder="Enter account number"]', "123456789012");
    await page.fill('input[placeholder="Re-enter account number"]', "123456789012");
    await page.fill('input[placeholder="SBIN0001234"]', "SBIN0001234");
    await page.fill('input[placeholder="Main Branch"]', "FC Road Branch");
    await page.getByRole("button", { name: "Next" }).click();

    // STEP 7: Verification Documents & Final Review
    await expect(page.locator("h2")).toContainText("Step 7: Verification Documents & Final Review");
    const docInputs = page.locator('input[accept=".pdf,.jpg,.jpeg,.png"]');
    await docInputs.nth(0).setInputFiles({ name: "govt-id.pdf", mimeType: "application/pdf", buffer: TINY_PDF });
    await docInputs.nth(1).setInputFiles({ name: "reg-cert.pdf", mimeType: "application/pdf", buffer: TINY_PDF });
    await docInputs.nth(2).setInputFiles({ name: "license.pdf", mimeType: "application/pdf", buffer: TINY_PDF });
    await expect(page.locator("body")).toContainText("govt-id.pdf");
    await expect(page.locator("body")).toContainText("reg-cert.pdf");
    await expect(page.locator("body")).toContainText("license.pdf");

    await page.getByRole("button", { name: /Save & Submit for Verification/i }).click();
    await expect(page.locator('[role="dialog"] h2')).toHaveText("Profile Submitted Successfully!");
    await page.locator('[role="dialog"]').getByRole("button", { name: "View Verification Status" }).click();
    await page.waitForURL(/\/doctors\/verification-status/);

    // Locked while PENDING_REVIEW
    await page.goto("/doctors/dashboard/appointments");
    await page.waitForURL(/\/doctors\/verification-status/);

    // Admin approves
    const userRow = await prisma.user.findUniqueOrThrow({ where: { email: docEmail } });
    await page.request.post("/api/auth/logout", { headers: { "x-fdf-requested-with": "fdf" } });
    await page.goto("/admin/login");
    await page.fill('input[name="email"]', "admin@demo.fightdfear.test");
    await page.fill('input[name="password"]', "DemoPass123!");
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/admin\/dashboard/);

    await page.goto(`/admin/doctor-application/${userRow.id}`);
    await expect(page.locator("body")).toContainText("Sahyadri Women Clinic");
    await expect(page.locator("body")).toContainText("XXXXXXXX9012");
    await expect(page.locator("body")).not.toContainText("123456789012");
    await page.getByRole("button", { name: "Approve Profile" }).click();
    await expect(page.locator("body")).toContainText("Decision saved: APPROVED");

    // Doctor logs in -> Approval Popup -> Explore Dashboard -> Unlocked!
    await page.request.post("/api/auth/logout", { headers: { "x-fdf-requested-with": "fdf" } });
    await page.goto("/doctors/login");
    await page.fill('input[name="email"]', docEmail);
    await page.fill('input[name="password"]', docPass);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/doctors\/dashboard/);

    await expect(page.locator('[role="dialog"] h2')).toHaveText(
      "Congratulations! Your Doctor Profile Has Been Approved!",
    );
    await page.locator('[role="dialog"]').getByRole("button", { name: "Explore Dashboard" }).click();

    await page.goto("/doctors/dashboard/appointments");
    await expect(page).toHaveURL(/\/doctors\/dashboard\/appointments/);
  });
});
