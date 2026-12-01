import { describe, expect, it } from "vitest";
import { generateInvoicePdfBuffer } from "@/server/services/invoice-pdf";
import { extractInvoiceFromSnapshot } from "@/server/services/invoice-service";

describe("fitness package PDF invoice generation", () => {
  it("generates a valid PDF 1.4 buffer with invoice details and sandbox disclaimer", () => {
    const buf = generateInvoicePdfBuffer({
      invoiceNumber: "FDF-INV-20261201-ABC123",
      issuedAt: new Date("2026-12-01T06:30:00Z"),
      documentTitle: "Sandbox Payment Receipt",
      isSandbox: true,
      memberName: "Asha Member",
      memberEmail: "member@demo.fightdfear.test",
      trainerName: "Coach Asha",
      packageName: "12-Session Strength Pack",
      category: "Strength Training",
      deliveryMode: "In-Studio Personal Training",
      sessionsLabel: "12 Sessions",
      validityDays: 60,
      bookingId: "bk_12345",
      purchaseId: "pur_12345",
      orderId: "ord_12345",
      providerPaymentId: null,
      provider: "SANDBOX",
      paymentStatus: "PAID",
      acceptanceStatus: "Awaiting Trainer Acceptance",
      paidAt: new Date("2026-12-01T06:30:00Z"),
      amountMinor: 499900,
      currency: "INR",
    });

    const text = buf.toString("latin1");
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("%%EOF");
    expect(text).toContain("FDF-INV-20261201-ABC123");
    expect(text).toContain("12-Session Strength Pack");
    expect(text).toContain("SANDBOX / TEST PAYMENT RECEIPT");
    expect(text).toContain("INR 4999.00");
  });

  it("extracts persisted immutable invoice snapshot cleanly", () => {
    const snap = {
      name: "Original Pack",
      invoice: {
        invoiceNumber: "FDF-INV-20261201-XYZ999",
        invoiceFileId: "file_123",
      },
    };
    const extracted = extractInvoiceFromSnapshot(snap);
    expect(extracted?.invoiceNumber).toBe("FDF-INV-20261201-XYZ999");
    expect(extracted?.invoiceFileId).toBe("file_123");
    expect(extractInvoiceFromSnapshot(null)).toBeNull();
  });
});
