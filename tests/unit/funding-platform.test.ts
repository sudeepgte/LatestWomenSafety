import { describe, expect, it } from "vitest";
import {
  assessInvestorProfile,
  createEmptyInvestorData,
  maskTaxId,
  sanitizeInvestorProfileForClient,
} from "@/lib/investor-profile";
import { expressInterestSchema, fullProposalSchema } from "@/validations/entrepreneur";
import { investorRegisterSchema } from "@/validations/investor";

describe("Investor Registration Validation", () => {
  const validBase = {
    name: "Ananya Sharma",
    countryCode: "+91",
    phone: "9876543210",
    email: "ananya@example.com",
    emailVerificationToken: "valid-token-123456",
    password: "Strong@Password1",
    confirmPassword: "Strong@Password1",
    acceptTerms: true as const,
    acceptPrivacy: true as const,
  };

  it("accepts valid 9-field investor registration", () => {
    const res = investorRegisterSchema.safeParse(validBase);
    expect(res.success).toBe(true);
  });

  it("rejects invalid Indian mobile number", () => {
    const res = investorRegisterSchema.safeParse({ ...validBase, phone: "12345" });
    expect(res.success).toBe(false);
  });

  it("rejects weak password without symbol", () => {
    const res = investorRegisterSchema.safeParse({
      ...validBase,
      password: "Password1",
      confirmPassword: "Password1",
    });
    expect(res.success).toBe(false);
  });

  it("rejects numbers-only name", () => {
    const res = investorRegisterSchema.safeParse({ ...validBase, name: "12345" });
    expect(res.success).toBe(false);
  });
});

describe("Investor 6-Step Profile & Masking", () => {
  it("masks Tax ID / PAN properly and never leaks plaintext in client sanitize", () => {
    expect(maskTaxId("ABCDE1234F")).toBe("******234F");
    const data = createEmptyInvestorData({ fullName: "Meera", email: "m@example.com", phone: "9876543210" });
    data.documents.taxIdNumber = "ABCDE1234F";
    const sanitized = sanitizeInvestorProfileForClient(data);
    expect(sanitized.documents.taxIdNumber).toBe("");
    expect(sanitized.documents.taxIdMasked).toBe("******234F");
    expect(sanitized.documents.hasTaxId).toBe(true);
  });

  it("computes step completion accurately", () => {
    const data = createEmptyInvestorData();
    const initial = assessInvestorProfile(data);
    expect(initial.isComplete).toBe(false);
    expect(initial.percentage).toBe(0);
  });
});

describe("Entrepreneur Proposal & Investor Interest Validation", () => {
  const validProposal = {
    title: "Artisanal Bakery Expansion",
    businessName: "HerBake Co.",
    category: "Tea / Coffee Shop & Bakery",
    summary: "Scaling women-run artisanal bakery across Bengaluru neighborhoods.",
    overview: "Profitable cloud kitchen expanding into 3 retail outlets.",
    problem: "Lack of fresh preservative-free artisanal baked goods in residential hubs.",
    solution: "Centralized women-led bakehouse with hyperlocal delivery.",
    productService: "Sourdough breads, millet cookies, and corporate catering boxes.",
    targetMarket: "Urban families and corporate offices in Bengaluru.",
    businessModel: "D2C retail + B2B corporate subscriptions",
    stage: "Early Growth" as const,
    fundingInr: 1000000,
    currentRevenueInr: 150000,
    expectedMonthlyRevenueInr: 450000,
    useOfFunds: "Kitchen equipment, working capital, and store fit-out.",
    projections: "3x revenue growth in 18 months based on existing unit economics.",
    revenueModel: "10% equity stake with quarterly financial reporting.",
    investmentApproach: "Equity" as const,
    allowMultipleInvestors: true,
    team: "Founder has 8 years of culinary and F&B operations experience.",
    pitchDeckFileId: "file_123",
  };

  it("accepts valid 22-field proposal", () => {
    expect(fullProposalSchema.safeParse(validProposal).success).toBe(true);
  });

  it("rejects guaranteed returns promise in investment terms", () => {
    const res = fullProposalSchema.safeParse({
      ...validProposal,
      revenueModel: "We offer guaranteed returns of 25% per year.",
    });
    expect(res.success).toBe(false);
  });

  it("rejects XSS script injection in proposal fields", () => {
    const res = fullProposalSchema.safeParse({
      ...validProposal,
      summary: "<script>alert(1)</script> valid length text here",
    });
    expect(res.success).toBe(false);
  });

  it("validates investor express interest schema", () => {
    expect(
      expressInterestSchema.safeParse({
        proposedAmountInr: 250000,
        investmentApproach: "Equity",
        message: "We would love to discuss your unit economics and expansion plan.",
        preferredDiscussionMethod: "Video Call",
      }).success,
    ).toBe(true);
  });
});
