import { describe, expect, it } from "vitest";
import { isLawyerProfileComplete } from "@/lib/lawyer-profile";
import { lawyerProfileSchema } from "@/validations/profiles";
import { lawyerRegisterSchema } from "@/validations/auth";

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

describe("lawyerRegisterSchema validation", () => {
  const validPayload = {
    name: "Adv. Meera Nair-O'Connor",
    barCouncilId: "mah/1234/2020",
    phone: "9876543210",
    email: "Meera.Nair@Example.com",
    password: "Password@1",
    confirmPassword: "Password@1",
    emailVerificationToken: "signed-token",
    acceptTerms: true as const,
  };

  it("accepts valid registration input and normalizes email & barCouncilId", () => {
    const res = lawyerRegisterSchema.safeParse(validPayload);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.email).toBe("meera.nair@example.com");
      expect(res.data.barCouncilId).toBe("MAH/1234/2020");
      expect(res.data.phone).toBe("9876543210");
    }
  });

  it("enforces strict Indian mobile numbers starting with 6-9", () => {
    for (const validPhone of ["6000000000", "7123456789", "8888888888", "9876543210"]) {
      expect(lawyerRegisterSchema.safeParse({ ...validPayload, phone: validPhone }).success).toBe(true);
    }

    for (const invalidPhone of ["1234567890", "5999999999", "987654321", "98765432101", "abcdefghij", "98765@4321"]) {
      const res = lawyerRegisterSchema.safeParse({ ...validPayload, phone: invalidPhone });
      expect(res.success).toBe(false);
    }
  });

  it("accepts multiple state Bar Council ID formats and rejects invalid ones", () => {
    for (const id of ["MAH/1234/2020", "D/456/2019", "KAR/789/2021", "UP/01234/2018", "D/1234A/2020", "TN-456-2022"]) {
      expect(lawyerRegisterSchema.safeParse({ ...validPayload, barCouncilId: id }).success).toBe(true);
    }
    for (const badId of ["", "12345", "MAH/1234", "ABCDEFG/123/2020"]) {
      expect(lawyerRegisterSchema.safeParse({ ...validPayload, barCouncilId: badId }).success).toBe(false);
    }
  });

  it("rejects numeric-only or punctuation-only names and password mismatches", () => {
    expect(lawyerRegisterSchema.safeParse({ ...validPayload, name: "123456" }).success).toBe(false);
    expect(lawyerRegisterSchema.safeParse({ ...validPayload, name: "..." }).success).toBe(false);
    expect(lawyerRegisterSchema.safeParse({ ...validPayload, confirmPassword: "Different@1" }).success).toBe(false);
  });
});
