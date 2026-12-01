import { describe, expect, it } from "vitest";
import {
  assessDoctorVerificationReadiness,
  assertDoctorAppointmentsPayload,
  assertDoctorCommissionsPayload,
  assertDoctorOverviewPayload,
  assertDoctorQueuePayload,
  assertDoctorReviewsPayload,
  describeAppointmentStatus,
  describeConsultationMode,
  describeDoctorVerificationStatus,
} from "@/lib/doctor-admin";

const completeProfileFixture = {
  specialization: "Gynecology",
  qualifications: "MBBS, MD",
  registrationNumber: "MCI-90210",
  experienceYears: 8,
  clinicName: "Sunrise Women Care",
  clinicAddress: "14 MG Road, Indiranagar",
  city: "Bengaluru",
  bio: "Board-certified obstetrician and gynecologist focused on preventive women health across urban and teleconsultation clinics.",
  feeInPersonMinor: 80000,
  feeOnlineMinor: 60000,
  modes: "BOTH",
  professionalData: {
    schemaVersion: 2,
    isDraft: false,
    personal: { languages: ["English", "Hindi"] },
    specialization: { services: ["Prenatal Care"] },
    consultation: { selectedModes: ["ONLINE", "IN_PERSON"] },
    payout: {
      upiId: "doctor@upi",
      accountHolderName: "Dr Asha",
      accountNumberMasked: "XXXX1234",
    },
    declarations: {
      accurateInfo: true,
      agreeToPartnerTerms: true,
      understandVerificationPolicy: true,
    },
  },
};

describe("Doctor Admin readiness & verification contracts", () => {
  it("blocks approval when zero verification documents are uploaded even with a complete profile", () => {
    const res = assessDoctorVerificationReadiness(completeProfileFixture, [], "PENDING_REVIEW");
    expect(res.profileComplete).toBe(true);
    expect(res.hasUploadedDocuments).toBe(false);
    expect(res.canApprove).toBe(false);
    expect(res.approvalBlockedReason).toContain("0 documents");
  });

  it("blocks approval when partial documents are uploaded and identifies missing document slots", () => {
    const res = assessDoctorVerificationReadiness(
      completeProfileFixture,
      [{ kind: "GOVERNMENT_ID" }],
      "PENDING_REVIEW",
    );
    expect(res.hasUploadedDocuments).toBe(true);
    expect(res.hasAllRequiredDocs).toBe(false);
    expect(res.missingDocKinds).toEqual(["MEDICAL_REGISTRATION_CERTIFICATE", "MEDICAL_LICENSE"]);
    expect(res.canApprove).toBe(false);
  });

  it("allows approval when mandatory profile fields AND all 3 required document slots exist in PENDING_REVIEW", () => {
    const res = assessDoctorVerificationReadiness(
      completeProfileFixture,
      [
        { kind: "GOVERNMENT_ID" },
        { kind: "MEDICAL_REGISTRATION_CERTIFICATE" },
        { kind: "MEDICAL_LICENSE" },
      ],
      "PENDING_REVIEW",
    );
    expect(res.profileComplete).toBe(true);
    expect(res.hasAllRequiredDocs).toBe(true);
    expect(res.percent).toBe(100);
    expect(res.canApprove).toBe(true);
    expect(res.approvalBlockedReason).toBeNull();
  });

  it("prevents approving while CHANGES_REQUESTED or REJECTED or suspending reactivation with invalid credentials", () => {
    const docs = [
      { kind: "GOVERNMENT_ID" },
      { kind: "MEDICAL_REGISTRATION_CERTIFICATE" },
      { kind: "MEDICAL_LICENSE" },
    ];
    const changesRes = assessDoctorVerificationReadiness(completeProfileFixture, docs, "CHANGES_REQUESTED");
    expect(changesRes.canApprove).toBe(false);
    expect(changesRes.approvalBlockedReason).toContain("corrections remain pending");

    const rejectedRes = assessDoctorVerificationReadiness(completeProfileFixture, docs, "REJECTED");
    expect(rejectedRes.canApprove).toBe(false);
    expect(rejectedRes.approvalBlockedReason).toContain("reopened");

    const suspendedMissingDocs = assessDoctorVerificationReadiness(completeProfileFixture, [], "SUSPENDED");
    expect(suspendedMissingDocs.canReactivate).toBe(false);
    expect(suspendedMissingDocs.reactivateBlockedReason).toContain("credential documents");
  });

  it("maps enums to human-readable labels and rejects invalid payload envelopes", () => {
    expect(describeDoctorVerificationStatus("PENDING_REVIEW").label).toBe("Pending Review");
    expect(describeAppointmentStatus("IN_PROGRESS").label).toBe("In Progress");
    expect(describeConsultationMode("IN_PERSON")).toBe("In-Person Clinic");

    expect(() => assertDoctorOverviewPayload({ success: true })).toThrow();
    expect(() => assertDoctorQueuePayload({ items: [] })).toThrow();
    expect(() => assertDoctorAppointmentsPayload(null)).toThrow();
    expect(() => assertDoctorCommissionsPayload({})).toThrow();
    expect(() => assertDoctorReviewsPayload({ distribution: [] })).toThrow();
  });
});
