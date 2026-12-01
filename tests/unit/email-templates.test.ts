import { describe, expect, it } from "vitest";
import {
  OFFICIAL_LOGO_CID,
  renderBrandedEmail,
  resolveSafeAppUrl,
} from "@/server/email/branded-template";
import { renderOtpEmail } from "@/server/email/otp-template";

describe("branded email templates", () => {
  it("renders Fitness Trainer welcome email with required branding, steps, CTA, and plain text", () => {
    const rendered = renderBrandedEmail({
      subject: "Welcome to Fight D Fear — Fitness Trainer Account Created",
      moduleName: "Fitness & Wellness",
      heading: "Welcome to Fight D Fear!",
      subHeading: "Your Fitness Trainer account has been successfully created.",
      greeting: "Hello Coach Asha,",
      statusLabel: "PENDING VERIFICATION",
      statusTone: "warning",
      paragraphs: ["Your Fitness Trainer account has been created successfully."],
      stepsTitle: "Next Steps",
      steps: [
        "Complete your professional profile.",
        "Configure your coaching availability.",
        "Upload required professional credentials.",
        "Submit your profile for administrative verification.",
      ],
      ctaLabel: "Complete My Trainer Profile",
      ctaUrl: "/fitness/trainer/profile-completion",
      appOrigin: "https://app.fightdfear.test",
    });

    expect(rendered.html).toContain(`cid:${OFFICIAL_LOGO_CID}`);
    expect(rendered.html).toContain("#0F172A");
    expect(rendered.html).toContain("#F43F5E");
    expect(rendered.html).toContain("Welcome to Fight D Fear!");
    expect(rendered.html).toContain("Hello Coach Asha,");
    expect(rendered.html).toContain("Complete My Trainer Profile");
    expect(rendered.html).toContain("https://app.fightdfear.test/fitness/trainer/profile-completion");
    expect(rendered.html).toContain("https://app.fightdfear.test/privacy");
    expect(rendered.html).toContain("https://app.fightdfear.test/terms");
    expect(rendered.html).toContain("https://app.fightdfear.test/support");
    expect(rendered.text).toContain("Hello Coach Asha,");
    expect(rendered.text).toContain("1. Complete your professional profile.");
    expect(rendered.attachment.cid).toBe(OFFICIAL_LOGO_CID);
  });

  it("escapes user-generated HTML and blocks unsafe CTA URLs", () => {
    const rendered = renderBrandedEmail({
      subject: "Test <script>alert(1)</script>",
      heading: "Hello",
      greeting: "Hello <img src=x onerror=alert(1)>",
      paragraphs: ["Body with <b>HTML</b>"],
      ctaLabel: "Open",
      ctaUrl: "javascript:alert(1)",
      appOrigin: "https://app.fightdfear.test",
    });

    expect(rendered.html).not.toContain("<script>alert(1)</script>");
    expect(rendered.html).not.toContain("<img src=x");
    expect(rendered.html).not.toContain("javascript:alert(1)");
    expect(rendered.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(resolveSafeAppUrl("javascript:alert(1)", "https://app.fightdfear.test")).toBe(
      "https://app.fightdfear.test"
    );
  });

  it("preserves OTP email compatibility using the shared branded shell", () => {
    const otp = renderOtpEmail({
      greeting: "Hello Coach,",
      moduleName: "Fitness & Wellness",
      otp: "123456",
      validityMinutes: 5,
      appOrigin: "https://app.fightdfear.test",
    });

    expect(otp.html).toContain("123456");
    expect(otp.html).toContain("5 minutes");
    expect(otp.html).toContain(`cid:${OFFICIAL_LOGO_CID}`);
    expect(otp.html).toContain("#0F172A");
    expect(otp.text).toContain("VERIFICATION CODE: 123456");
    expect(otp.attachment.cid).toBe(OFFICIAL_LOGO_CID);
  });

  it("identifies development origin links only when using localhost", () => {
    const dev = renderBrandedEmail({
      subject: "Dev check",
      heading: "Dev check",
      appOrigin: "http://localhost:3000",
    });
    const prod = renderBrandedEmail({
      subject: "Prod check",
      heading: "Prod check",
      appOrigin: "https://fightdfear.org",
    });

    expect(dev.html).toContain("Development environment: links target http://localhost:3000");
    expect(prod.html).not.toContain("Development environment");
  });
});
