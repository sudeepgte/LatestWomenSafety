import { describe, expect, it } from "vitest";
import {
  assessLawyerVerificationReadiness,
  assertLawyerApplicationPayload,
  assertLawyerConsultationsPayload,
  assertLawyerMattersPayload,
  assertLawyerOverviewPayload,
  assertLawyerQueuePayload,
  describeConflictStatus,
  describeLawyerConsultationStatus,
  describeLawyerMode,
  describeLawyerVerificationStatus,
  describeLegalMatterStatus,
} from "@/lib/lawyer-admin";

const COMPLETE_PROFILE = {
  practiceAreas: "Family Law",
  barCouncilId: "MAH/5012/2021",
  qualifications: "LLB",
  experienceYears: 5,
  officeAddress: "Law Chambers Road",
  city: "Mumbai",
  bio: "Advocate dedicated to women legal advocacy and family law representation.",
  modes: "BOTH",
  professionalData: {
    personal: {
      firstName: "Kavita",
      lastName: "Deshmukh",
      phone: "919800000020",
    },
    enrollment: {
      stateBarCouncil: "Bar Council of Maharashtra & Goa",
      enrollmentNumber: "MAH/5012/2021",
    },
    education: {
      qualificationsList: [{ degreeName: "LLB", university: "Mumbai University", completionYear: 2018 }],
    },
    practice: {
      primary: "Family Law",
      bio: "Advocate dedicated to women legal advocacy and family law representation.",
    },
    office: {
      address: "Law Chambers Road",
      city: "Mumbai",
    },
    consultation: {
      modes: "BOTH",
      feeOnline: "1500",
      feeInPerson: "2000",
    },
    declarations: {
      accurateInfo: true,
      ownershipOfCredentials: true,
      agreeToPartnerTerms: true,
      advocateConductAgreement: true,
      clientConfidentialityAgreement: true,
    },
  },
};

describe("Women Lawyers Admin helpers & readiness engine", () => {
  it("assesses complete profile accurately and surfaces advisory when 0 PDFs attached", () => {
    const r = assessLawyerVerificationReadiness(COMPLETE_PROFILE, [], "PENDING_REVIEW");
    expect(r.complete).toBe(true);
    expect(r.canApprove).toBe(true);
    expect(r.declarationSummary.affirmedCount).toBe(5);
    expect(r.hasUploadedDocuments).toBe(false);
    expect(r.advisoryNotice).toContain("No Bar Council certificate");
  });

  it("never reports 5/5 declarations when only 3 are true and blocks incomplete approval", () => {
    const partial = {
      ...COMPLETE_PROFILE,
      professionalData: {
        ...COMPLETE_PROFILE.professionalData,
        declarations: {
          accurateInfo: true,
          ownershipOfCredentials: true,
          agreeToPartnerTerms: true,
        },
      },
    };
    const r = assessLawyerVerificationReadiness(partial, [], "PENDING_REVIEW");
    expect(r.complete).toBe(false);
    expect(r.canApprove).toBe(false);
    expect(r.declarationSummary.affirmedCount).toBe(3);
    expect(r.approvalBlockedReason).toContain("Mandatory advocate profile items missing");
  });

  it("blocks direct approval on CHANGES_REQUESTED and REJECTED applications", () => {
    const cr = assessLawyerVerificationReadiness(COMPLETE_PROFILE, [{ kind: "BAR_COUNCIL" }], "CHANGES_REQUESTED");
    expect(cr.canApprove).toBe(false);
    expect(cr.unresolvedChangeRequest).toBe(true);

    const rej = assessLawyerVerificationReadiness(COMPLETE_PROFILE, [{ kind: "BAR_COUNCIL" }], "REJECTED");
    expect(rej.canApprove).toBe(false);
    expect(rej.requiresReopen).toBe(true);
  });

  it("translates verification, consultation, matter, conflict & mode labels without raw enums", () => {
    expect(describeLawyerVerificationStatus("PENDING_REVIEW").label).toBe("Pending Review");
    expect(describeLawyerConsultationStatus("CONFIRMED").label).toBe("Confirmed");
    expect(describeLegalMatterStatus("CONFLICT_REVIEW").label).toBe("Conflict Check Pending");
    expect(describeConflictStatus("FLAGGED").tone).toBe("error");
    expect(describeLawyerMode("BOTH")).toBe("Online & Chamber");
  });

  it("rejects malformed API payloads cleanly instead of crashing UI components", () => {
    expect(() => assertLawyerOverviewPayload(null)).toThrow();
    expect(() => assertLawyerQueuePayload({ items: "bad" })).toThrow();
    expect(() => assertLawyerConsultationsPayload({})).toThrow();
    expect(() => assertLawyerMattersPayload({ items: [] })).toThrow();
    expect(() => assertLawyerApplicationPayload({ requestId: 123 })).toThrow();
  });
});
