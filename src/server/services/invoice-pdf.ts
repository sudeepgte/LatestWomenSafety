export interface InvoicePdfData {
  invoiceNumber: string;
  issuedAt: Date;
  documentTitle: string;
  isSandbox: boolean;
  isTestMode?: boolean;
  moduleLabel?: string;
  providerLabel?: string;
  serviceHeading?: string;
  acceptanceLabel?: string;
  footerText?: string;
  memberName: string;
  memberEmail: string;
  trainerName: string;
  packageName: string;
  category: string;
  deliveryMode: string;
  sessionsLabel: string;
  validityDays: number;
  bookingId: string;
  purchaseId: string;
  orderId: string;
  providerPaymentId?: string | null;
  provider: string;
  paymentStatus: string;
  acceptanceStatus: string;
  paidAt: Date;
  amountMinor: number;
  currency: string;
}

function pdfEscape(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function formatInr(amountMinor: number, currency = "INR"): string {
  const value = (amountMinor / 100).toFixed(2);
  return `${currency} ${value}`;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

/**
 * Generates an A4 portrait PDF 1.4 document with Fight D Fear navy/rose branding.
 */
export function generateInvoicePdfBuffer(data: InvoicePdfData): Buffer {
  const ops: string[] = [];

  const text = (x: number, y: number, str: string, size = 10, bold = false, rgb: [number, number, number] = [0.059, 0.09, 0.165]) => {
    const font = bold ? "/F2" : "/F1";
    ops.push(`BT ${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x} ${y} Td (${pdfEscape(str)}) Tj ET`);
  };

  const rect = (x: number, y: number, w: number, h: number, rgb: [number, number, number], fill = true) => {
    ops.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} ${fill ? "rg" : "RG"} ${x} ${y} ${w} ${h} re ${fill ? "f" : "S"}`);
  };

  const line = (x1: number, y1: number, x2: number, y2: number, rgb: [number, number, number] = [0.886, 0.91, 0.941]) => {
    ops.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} RG 0.8 w ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  const NAVY: [number, number, number] = [0.059, 0.09, 0.165];
  const ROSE: [number, number, number] = [0.957, 0.247, 0.369];
  const DEEP_ROSE: [number, number, number] = [0.882, 0.114, 0.282];
  const SOFT_ROSE: [number, number, number] = [1, 0.945, 0.949];
  const SLATE: [number, number, number] = [0.2, 0.255, 0.333];
  const MUTED: [number, number, number] = [0.392, 0.455, 0.545];
  const WHITE: [number, number, number] = [1, 1, 1];
  const GREEN: [number, number, number] = [0.016, 0.471, 0.341];

  // A4 page: 595 x 842 pt
  // Navy Header Banner
  rect(0, 742, 595, 100, NAVY, true);
  rect(0, 738, 595, 4, ROSE, true);

  text(44, 804, "FIGHT D FEAR", 20, true, WHITE);
  text(44, 786, "WOMEN HEALTHCARE, SAFETY & EMPOWERMENT NETWORK", 8, true, [0.996, 0.804, 0.827]);
  text(44, 764, data.documentTitle.toUpperCase(), 11, true, WHITE);

  text(365, 804, `Invoice #: ${data.invoiceNumber}`, 10, true, WHITE);
  text(365, 786, `Issued: ${formatDate(data.issuedAt)}`, 9, false, [0.886, 0.91, 0.941]);
  text(365, 768, `Status: ${data.paymentStatus}`, 10, true, [0.655, 0.953, 0.816]);

  let y = 708;

  if (data.isSandbox || data.isTestMode) {
    rect(44, y - 6, 507, 24, SOFT_ROSE, true);
    text(
      54,
      y + 2,
      data.isTestMode && !data.isSandbox
        ? "TEST MODE PAYMENT RECEIPT - NOT A GENUINE TAX INVOICE"
        : "SANDBOX / TEST PAYMENT RECEIPT - NOT A REAL FINANCIAL OR TAX INVOICE",
      9,
      true,
      DEEP_ROSE,
    );
    y -= 38;
  }

  // Customer & Issuer Info
  text(44, y, "BILLED TO (MEMBER)", 9, true, DEEP_ROSE);
  text(310, y, "ISSUED BY", 9, true, DEEP_ROSE);
  y -= 16;
  text(44, y, data.memberName, 11, true, NAVY);
  text(
    310,
    y,
    data.isTestMode || data.isSandbox ? "Fight D Fear Platform (Test Billing)" : "Fight D Fear Platform",
    10,
    true,
    NAVY,
  );
  y -= 14;
  text(44, y, data.memberEmail, 9, false, SLATE);
  text(310, y, `Module: ${data.moduleLabel || "Fitness & Wellness"}`, 9, false, SLATE);
  y -= 14;
  text(310, y, `${data.providerLabel || "Coach"}: ${data.trainerName}`, 9, false, SLATE);

  y -= 26;
  line(44, y, 551, y);
  y -= 22;

  // Service Summary Table Header
  rect(44, y - 6, 507, 22, SOFT_ROSE, true);
  text(52, y + 1, data.serviceHeading || "FITNESS SERVICE DESCRIPTION", 9, true, DEEP_ROSE);
  text(315, y + 1, data.moduleLabel ? "SCHEDULE / DETAILS" : "SESSIONS / VALIDITY", 9, true, DEEP_ROSE);
  text(468, y + 1, "AMOUNT", 9, true, DEEP_ROSE);

  y -= 26;
  text(52, y, data.packageName, 10, true, NAVY);
  text(
    315,
    y,
    data.moduleLabel ? data.sessionsLabel : `${data.sessionsLabel} (${data.validityDays} days)`,
    9,
    false,
    SLATE,
  );
  text(468, y, formatInr(data.amountMinor, data.currency), 10, true, NAVY);
  y -= 14;
  text(52, y, `Category: ${data.category}  |  Mode: ${data.deliveryMode}`, 9, false, MUTED);

  y -= 24;
  line(44, y, 551, y);
  y -= 24;

  // Payment Breakdown
  text(320, y, "Subtotal:", 10, false, SLATE);
  text(468, y, formatInr(data.amountMinor, data.currency), 10, false, NAVY);
  y -= 16;
  text(320, y, "Taxes (Not Configured):", 9, false, MUTED);
  text(468, y, formatInr(0, data.currency), 9, false, MUTED);
  y -= 18;
  rect(312, y - 6, 239, 24, SOFT_ROSE, true);
  text(320, y + 2, "Total Amount Paid:", 11, true, DEEP_ROSE);
  text(468, y + 2, formatInr(data.amountMinor, data.currency), 11, true, NAVY);

  y -= 42;
  line(44, y, 551, y);
  y -= 22;

  // Transaction & Verification Details
  text(44, y, "TRANSACTION & BOOKING DETAILS", 9, true, DEEP_ROSE);
  y -= 16;
  const details: Array<[string, string]> = [
    ["Payment Order Reference:", data.orderId],
    ["Gateway / Transaction ID:", `${data.provider} / ${data.providerPaymentId || data.orderId}`],
    ["Payment Date & Time:", formatDate(data.paidAt)],
    ["Booking Reference:", data.bookingId],
    ["Service Reference:", data.purchaseId],
    [data.acceptanceLabel || "Trainer Acceptance Status:", data.acceptanceStatus],
  ];
  for (const [label, val] of details) {
    text(44, y, label, 9, true, MUTED);
    text(195, y, val, 9, false, label.includes("Acceptance") || label.includes("Status") ? GREEN : NAVY);
    y -= 15;
  }

  // Footer
  line(44, 92, 551, 92);
  text(
    44,
    76,
    data.footerText || "Fight D Fear - Authorized Payment Receipt for Fitness & Wellness Membership Purchase",
    8,
    true,
    NAVY,
  );
  text(
    44,
    62,
    data.moduleLabel === "Glow Space"
      ? "Need help? Visit your Member Portal -> Help & Support. This receipt is not a tax invoice."
      : "Need help? Visit your Member Portal -> Help & Support. Do not share attendance QR codes externally.",
    8,
    false,
    MUTED,
  );

  const stream = ops.join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${Buffer.byteLength(stream, "latin1")} >> stream\n${stream}\nendstream endobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    "6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}
