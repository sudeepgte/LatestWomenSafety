import { describe, expect, it } from "vitest";
import {
  actionsForCategory,
  assertAuditPayload,
  assertCommissionWorkspace,
  assertMembersPayload,
  assertTransactionsPayload,
  describeAuditAction,
  maskPhone,
  redactSensitiveMetadata,
} from "@/lib/admin-ops";

describe("admin operations privacy masking and audit formatting", () => {
  it("masks phone numbers cleanly while leaving last 4 digits visible for identity checks", () => {
    expect(maskPhone("+919164477367")).toBe("+91 •••••• 7367");
    expect(maskPhone("9876543210")).toBe("•••••• 3210");
    expect(maskPhone(null)).toBeNull();
  });

  it("redacts tokens, secrets, passwords, OTPs, and phone fields inside audit payloads", () => {
    const redacted = redactSensitiveMetadata({
      module: "DOCTORS",
      previousRateBps: 1000,
      newRateBps: 1200,
      otpCode: "123456",
      resetToken: "secret-jwt-value",
      razorpaySignature: "sig_abc123",
      phone: "+919164477367",
      nested: {
        passwordHash: "$2b$10$xyz",
        safeField: "ok",
      },
    }) as Record<string, unknown>;

    expect(redacted.module).toBe("DOCTORS");
    expect(redacted.newRateBps).toBe(1200);
    expect(redacted.otpCode).toBe("[REDACTED]");
    expect(redacted.resetToken).toBe("[REDACTED]");
    expect(redacted.razorpaySignature).toBe("[REDACTED]");
    expect(redacted.phone).toBe("+91 •••••• 7367");
    expect((redacted.nested as Record<string, unknown>).passwordHash).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).safeField).toBe("ok");
  });

  it("maps raw audit event codes to human-readable labels and categories", () => {
    const comm = describeAuditAction("COMMISSION_UPDATED");
    expect(comm.label).toBe("Commission rate updated");
    expect(comm.category).toBe("COMMISSIONS");

    const login = describeAuditAction("LOGIN");
    expect(login.label).toBe("User signed in");
    expect(login.category).toBe("AUTHENTICATION");

    const fallback = describeAuditAction("BOOKING_RESCHEDULE_ACCEPTED");
    expect(fallback.category).toBe("BOOKINGS");
    expect(fallback.label).toBe("Booking reschedule accepted");

    expect(actionsForCategory("COMMISSIONS")).toContain("COMMISSION_UPDATED");
    expect(actionsForCategory("ALL")).toBeNull();
  });

  it("validates API response shapes strictly and rejects unwrapped/malformed payloads", () => {
    const validPaging = { page: 1, pageSize: 25, total: 2, pageCount: 1 };

    expect(() => assertTransactionsPayload({ success: true, data: {} })).toThrow();
    expect(() => assertTransactionsPayload({ items: [], pagination: validPaging })).toThrow();
    expect(
      assertTransactionsPayload({
        summary: { settledGrossMinor: 0, platformCommissionMinor: 0 },
        items: [],
        pagination: validPaging,
      }).summary.settledGrossMinor,
    ).toBe(0);

    expect(() => assertMembersPayload({ items: [] })).toThrow();
    expect(
      assertMembersPayload({
        summary: { totalMembers: 2 },
        items: [],
        pagination: validPaging,
      }).pagination.pageSize,
    ).toBe(25);

    expect(() => assertCommissionWorkspace({ modules: [] })).toThrow();
    expect(
      assertCommissionWorkspace({
        summary: { activeModulesCount: 6 },
        modules: [],
      }).summary.activeModulesCount,
    ).toBe(6);

    expect(() => assertAuditPayload({ summary: { totalAll: 1 }, items: [] })).toThrow();
    expect(
      assertAuditPayload({
        summary: { totalAll: 10 },
        facets: { actions: [], resourceTypes: [], actors: [] },
        items: [],
        pagination: validPaging,
      }).summary.totalAll,
    ).toBe(10);
  });
});
