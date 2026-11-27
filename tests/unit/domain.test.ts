import { describe, expect, it } from "vitest";
import { commissionPaise, rupeesToPaise } from "@/lib/money";
import { generateSlots } from "@/lib/slots";
import { cancellationDecision, canTransition, remainingCapacity } from "@/lib/booking-state";
import { canAssignRole } from "@/lib/rbac";
import { hmacSha256, signaturesMatch } from "@/lib/signatures";
import { fromLocal } from "@/lib/time";
import { isDoctorProfileComplete } from "@/lib/doctor-profile";
import { rateLimitBypassAllowed } from "@/server/security/rate-limit-policy";

describe("money", () => {
  it("converts rupees without floating point drift", () => {
    expect(rupeesToPaise("499.50")).toBe(49950);
    expect(commissionPaise(100000, 1000)).toBe(10000);
  });
});

describe("slots and capacity", () => {
  it("skips busy ranges", () => {
    const day = fromLocal(2026, 11, 30, 12 * 60);
    const slots = generateSlots({
      rules: [{ dayOfWeek: 1, startMinute: 9 * 60, endMinute: 11 * 60, slotMinutes: 60 }],
      from: day,
      days: 7,
      now: fromLocal(2026, 11, 23, 8 * 60),
      busy: [{ start: fromLocal(2026, 11, 30, 9 * 60), end: fromLocal(2026, 11, 30, 10 * 60) }],
    });
    expect(slots.some((slot) => slot.start.getTime() === fromLocal(2026, 11, 30, 9 * 60).getTime())).toBe(false);
    expect(slots.some((slot) => slot.start.getTime() === fromLocal(2026, 11, 30, 10 * 60).getTime())).toBe(true);
  });

  it("rejects oversell", () => {
    expect(remainingCapacity(8, 3, 10)).toBe(false);
    expect(remainingCapacity(8, 2, 10)).toBe(true);
  });
});

describe("booking rules", () => {
  it("enforces transitions and cancellation windows", () => {
    expect(canTransition("PENDING_PAYMENT", "CONFIRMED")).toBe(true);
    expect(canTransition("COMPLETED", "CANCELLED")).toBe(false);
    const start = new Date(Date.now() + 2 * 60 * 60 * 1000);
    expect(cancellationDecision(start, new Date(), 24).refundEligible).toBe(false);
    expect(cancellationDecision(start, new Date(), 1).refundEligible).toBe(true);
  });
});

describe("authorization", () => {
  it("blocks public admin assignment", () => {
    expect(canAssignRole(null, "ADMIN")).toBe(false);
    expect(canAssignRole(null, "MEMBER")).toBe(true);
    expect(canAssignRole("SUPER_ADMIN", "ADMIN")).toBe(true);
  });
});

describe("payment signatures", () => {
  it("rejects a tampered signature", () => {
    const good = hmacSha256("secret", "order-1");
    expect(signaturesMatch(good, good)).toBe(true);
    expect(signaturesMatch(good, hmacSha256("secret", "order-2"))).toBe(false);
  });
});

describe("doctor profile completeness", () => {
  const complete = {
    specialization: "Gynecology",
    qualifications: "MBBS",
    registrationNumber: "REG-100",
    experienceYears: 8,
    clinicName: "City Clinic",
    clinicAddress: "12 Lake Road",
    city: "Pune",
    bio: "A complete professional biography for review.",
    feeInPersonMinor: 80000,
    feeOnlineMinor: 60000,
    modes: "BOTH",
  };
  it("requires the mandatory professional fields", () => {
    expect(isDoctorProfileComplete(complete)).toBe(true);
    expect(isDoctorProfileComplete({ ...complete, bio: "short" })).toBe(false);
    expect(isDoctorProfileComplete(null)).toBe(false);
  });
});

describe("rate limit isolation", () => {
  const allow = { RATE_LIMIT_TEST_BYPASS: "true", RATE_LIMIT_BYPASS_EMAILS: "admin@demo.fightdfear.test", APP_ENV: "development" };
  it("bypasses only an exact configured email outside production", () => {
    expect(rateLimitBypassAllowed("login:admin@demo.fightdfear.test:127.0.0.1", allow)).toBe(true);
    expect(rateLimitBypassAllowed("login:member@example.com:127.0.0.1", allow)).toBe(false);
    expect(rateLimitBypassAllowed("login:notadmin@demo.fightdfear.test.evil:1.1.1.1", allow)).toBe(false);
    expect(rateLimitBypassAllowed("otp:someone.test@fightdfear.test", allow)).toBe(false);
    expect(rateLimitBypassAllowed("login:admin@demo.fightdfear.test:127.0.0.1", { ...allow, APP_ENV: "production" })).toBe(false);
    expect(rateLimitBypassAllowed("login:admin@demo.fightdfear.test:127.0.0.1", { ...allow, RATE_LIMIT_TEST_BYPASS: "false" })).toBe(false);
  });
});
