import { describe, expect, it } from "vitest";
import { isLawyerProfileComplete } from "@/lib/lawyer-profile";
import { lawyerProfileSchema } from "@/validations/profiles";

describe("lawyer profile validation & completeness", () => {
  it("rejects incomplete lawyer onboarding profile data", () => {
    const res = isLawyerProfileComplete({});
    expect(res.complete).toBe(false);
    expect(res.missing).toContain("First Name");
    expect(res.missing).toContain("Bar Council Enrollment Number");
    expect(res.missing).toContain("Primary Practice Area");
  });

  it("approves complete lawyer onboarding profile data", () => {
    const res = isLawyerProfileComplete({
      practiceAreas: "Family Law",
      barCouncilId: "MAH/1234/2018",
      qualifications: "LLB",
      experienceYears: 8,
      officeAddress: "Fort Chambers",
      city: "Mumbai",
      bio: "Experienced advocate dedicated to women's legal protection and civil rights.",
      modes: "BOTH",
      professionalData: {
        personal: { firstName: "Priya", lastName: "Sharma", phone: "919800000002", city: "Mumbai" },
        enrollment: { stateBarCouncil: "Bar Council of Maharashtra & Goa", enrollmentNumber: "MAH/1234/2018", enrollmentYear: 2018 },
        education: { qualificationsList: [{ degreeName: "LLB", university: "Mumbai University", completionYear: 2017 }] },
        practice: { primary: "Family Law", bio: "Experienced advocate dedicated to women's legal protection and civil rights." },
        experience: { totalYears: 8 },
        office: { name: "Nyaya Chambers", address: "Fort Chambers", city: "Mumbai" },
        consultation: { modes: "BOTH", feeOnline: "1500", feeInPerson: "2000" },
        declarations: {
          accurateInfo: true,
          ownershipOfCredentials: true,
          agreeToPartnerTerms: true,
          advocateConductAgreement: true,
          clientConfidentialityAgreement: true,
        },
      },
    });
    expect(res.complete).toBe(true);
    expect(res.missing.length).toBe(0);
  });

  it("validates lawyerProfileSchema inputs", () => {
    const valid = lawyerProfileSchema.safeParse({
      practiceAreas: "Family Law, Domestic Violence",
      barCouncilId: "MAH/999/2019",
      qualifications: "BA LLB (Hons)",
      experienceYears: 6,
      officeAddress: "40 Chamber Lane",
      city: "Mumbai",
      bio: "Dedicated women rights advocate providing comprehensive legal counseling.",
      fee: "1500",
      feeOnline: "1500",
      feeInPerson: "2000",
      modes: "BOTH",
    });
    expect(valid.success).toBe(true);

    const invalid = lawyerProfileSchema.safeParse({
      practiceAreas: "A",
      barCouncilId: "1",
      qualifications: "L",
      experienceYears: -1,
      officeAddress: "No",
      city: "M",
      bio: "Too short",
      fee: "invalid",
      modes: "INVALID_MODE",
    });
    expect(invalid.success).toBe(false);
  });
});
