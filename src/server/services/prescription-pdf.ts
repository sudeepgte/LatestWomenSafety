export interface PrescriptionPdfInput {
  prescriptionRef: string;
  bookingId: string;
  issuedAt: Date;
  appointmentStartsAt: Date;
  modeLabel: string;
  doctorName: string;
  qualifications?: string | null;
  specialization?: string | null;
  registrationNumber?: string | null;
  clinicName?: string | null;
  clinicAddress?: string | null;
  clinicPhone?: string | null;
  clinicEmail?: string | null;
  patientName: string;
  patientRef: string;
  patientAge?: string | null;
  patientGender?: string | null;
  diagnosis?: string;
  notes?: string;
  instructions?: string;
  followUp?: string;
  medicines: Array<{ name: string; dose: string; frequency: string; duration: string }>;
  rawContent: string;
}

function pdfEscape(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapText(text: string, maxChars: number): string[] {
  const paragraphs = text.split(/\r?\n/);
  const out: string[] = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      out.push("");
      continue;
    }
    const words = trimmed.split(/\s+/);
    let line = "";
    for (const word of words) {
      if (word.length > maxChars) {
        if (line) {
          out.push(line);
          line = "";
        }
        for (let i = 0; i < word.length; i += maxChars) {
          out.push(word.slice(i, i + maxChars));
        }
        continue;
      }
      const next = line ? `${line} ${word}` : word;
      if (next.length > maxChars) {
        out.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

function formatIstDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

/**
 * Generates an A4 portrait PDF 1.4 medical prescription document with doctor letterhead,
 * multi-page support, repeating Rx table headers, and handwritten signature block.
 */
export function generatePrescriptionPdfBuffer(data: PrescriptionPdfInput): Buffer {
  const pages: string[][] = [[]];
  let currentPage = pages[0];
  let y = 795;

  const NAVY: [number, number, number] = [0.059, 0.09, 0.165];
  const ROSE: [number, number, number] = [0.882, 0.114, 0.282];
  const SLATE: [number, number, number] = [0.2, 0.255, 0.333];
  const MUTED: [number, number, number] = [0.392, 0.455, 0.545];
  const LINE: [number, number, number] = [0.886, 0.91, 0.941];
  const SOFT_BG: [number, number, number] = [0.973, 0.98, 0.988];

  const drawText = (
    x: number,
    yy: number,
    str: string,
    size = 10,
    bold = false,
    rgb: [number, number, number] = NAVY,
  ) => {
    const font = bold ? "/F2" : "/F1";
    currentPage.push(`BT ${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x} ${yy} Td (${pdfEscape(str)}) Tj ET`);
  };

  const drawLine = (x1: number, y1: number, x2: number, y2: number, rgb: [number, number, number] = LINE, w = 0.8) => {
    currentPage.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${w} w ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  const drawRect = (x: number, yy: number, w: number, h: number, rgb: [number, number, number], fill = true) => {
    currentPage.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} ${fill ? "rg" : "RG"} ${x} ${yy} ${w} ${h} re ${fill ? "f" : "S"}`);
  };

  const newPage = () => {
    const p: string[] = [];
    pages.push(p);
    currentPage = p;
    y = 790;
    drawText(42, y, `${data.doctorName} — Prescription ${data.prescriptionRef} (Cont.)`, 9, true, MUTED);
    y -= 10;
    drawLine(42, y, 553, y, LINE);
    y -= 20;
  };

  const ensureSpace = (needed: number) => {
    if (y - needed < 95) {
      newPage();
    }
  };

  // 1. Doctor Letterhead
  drawText(42, y, data.doctorName, 17, true, NAVY);
  if (data.qualifications) {
    drawText(42, y - 16, data.qualifications, 9.5, true, SLATE);
  }
  const specLine = [data.specialization, data.registrationNumber ? `Reg. No: ${data.registrationNumber}` : ""]
    .filter(Boolean)
    .join("  |  ");
  if (specLine) {
    drawText(42, y - 30, specLine, 9, false, ROSE);
  }

  // Clinic Info on Right
  let rightY = y;
  if (data.clinicName) {
    drawText(340, rightY, data.clinicName, 10.5, true, NAVY);
    rightY -= 13;
  }
  if (data.clinicAddress) {
    for (const line of wrapText(data.clinicAddress, 36).slice(0, 2)) {
      drawText(340, rightY, line, 8.5, false, SLATE);
      rightY -= 11;
    }
  }
  const contactParts = [data.clinicPhone, data.clinicEmail].filter(Boolean).join(" | ");
  if (contactParts) {
    drawText(340, rightY, contactParts.slice(0, 42), 8.5, false, MUTED);
  }

  y -= 48;
  drawLine(42, y, 553, y, ROSE, 1.4);
  y -= 18;

  // 2. Prescription Identification & Patient Info
  drawRect(42, y - 48, 511, 54, SOFT_BG, true);
  drawText(52, y - 8, `Patient: ${data.patientName}`, 10, true, NAVY);
  const demoParts = [
    data.patientAge ? `Age: ${data.patientAge}` : "",
    data.patientGender ? `Gender: ${data.patientGender}` : "",
    `Patient Ref: ${data.patientRef}`,
  ]
    .filter(Boolean)
    .join("  |  ");
  drawText(52, y - 22, demoParts, 8.5, false, SLATE);
  drawText(
    52,
    y - 36,
    `Consultation: ${formatIstDateTime(data.appointmentStartsAt)} (${data.modeLabel})`,
    8.5,
    false,
    SLATE,
  );

  drawText(365, y - 8, `Rx Ref: ${data.prescriptionRef}`, 9, true, NAVY);
  drawText(365, y - 22, `Issued: ${formatIstDateTime(data.issuedAt)}`, 8.5, false, SLATE);
  drawText(365, y - 36, `Appt Ref: ${data.bookingId.slice(0, 14)}`, 8.5, false, MUTED);

  y -= 66;

  // 3. Clinical Notes & Diagnosis
  if (data.diagnosis) {
    ensureSpace(34);
    drawText(42, y, "DIAGNOSIS", 9, true, ROSE);
    y -= 13;
    for (const line of wrapText(data.diagnosis, 92)) {
      ensureSpace(14);
      drawText(42, y, line, 9.5, true, NAVY);
      y -= 13;
    }
    y -= 6;
  }

  if (data.notes) {
    ensureSpace(34);
    drawText(42, y, "CLINICAL OBSERVATIONS & NOTES", 9, true, ROSE);
    y -= 13;
    for (const line of wrapText(data.notes, 96)) {
      ensureSpace(14);
      drawText(42, y, line, 9.5, false, SLATE);
      y -= 13;
    }
    y -= 8;
  }

  // 4. Rx Medication Table
  const drawRxHeader = () => {
    drawRect(42, y - 5, 511, 20, SOFT_BG, true);
    drawLine(42, y + 15, 553, y + 15, LINE);
    drawLine(42, y - 5, 553, y - 5, LINE);
    drawText(48, y + 2, "SL", 8.5, true, NAVY);
    drawText(76, y + 2, "MEDICINE NAME", 8.5, true, NAVY);
    drawText(256, y + 2, "DOSAGE", 8.5, true, NAVY);
    drawText(346, y + 2, "FREQUENCY", 8.5, true, NAVY);
    drawText(472, y + 2, "DURATION", 8.5, true, NAVY);
    y -= 20;
  };

  if (data.medicines.length > 0 && data.medicines[0].name) {
    ensureSpace(55);
    drawText(42, y, "Rx  MEDICATIONS", 12, true, NAVY);
    y -= 18;
    drawRxHeader();

    data.medicines.forEach((med, idx) => {
      const nameLines = wrapText(med.name, 30);
      const doseLines = wrapText(med.dose, 15);
      const freqLines = wrapText(med.frequency, 21);
      const durLines = wrapText(med.duration, 14);
      const rowLines = Math.max(nameLines.length, doseLines.length, freqLines.length, durLines.length, 1);
      const rowHeight = rowLines * 12 + 8;

      if (y - rowHeight < 95) {
        newPage();
        drawRxHeader();
      }

      drawText(48, y, String(idx + 1), 9, true, MUTED);
      for (let li = 0; li < rowLines; li += 1) {
        const lineY = y - li * 12;
        if (nameLines[li]) drawText(76, lineY, nameLines[li], 9, true, NAVY);
        if (doseLines[li]) drawText(256, lineY, doseLines[li], 9, false, SLATE);
        if (freqLines[li]) drawText(346, lineY, freqLines[li], 9, false, SLATE);
        if (durLines[li]) drawText(472, lineY, durLines[li], 9, false, SLATE);
      }

      y -= rowHeight - 4;
      drawLine(42, y, 553, y, LINE, 0.5);
      y -= 12;
    });
    y -= 6;
  } else if (!data.notes && data.rawContent) {
    ensureSpace(34);
    drawText(42, y, "Rx  PRESCRIPTION DETAILS", 10, true, NAVY);
    y -= 14;
    for (const line of wrapText(data.rawContent, 96)) {
      ensureSpace(14);
      drawText(42, y, line, 9.5, false, SLATE);
      y -= 13;
    }
    y -= 8;
  }

  // 5. Instructions & Follow-up
  if (data.instructions) {
    ensureSpace(34);
    drawText(42, y, "PATIENT INSTRUCTIONS", 9, true, ROSE);
    y -= 13;
    for (const line of wrapText(data.instructions, 96)) {
      ensureSpace(14);
      drawText(42, y, line, 9.5, false, SLATE);
      y -= 13;
    }
    y -= 6;
  }

  if (data.followUp) {
    ensureSpace(34);
    drawText(42, y, "FOLLOW-UP", 9, true, ROSE);
    y -= 13;
    for (const line of wrapText(data.followUp, 96)) {
      ensureSpace(14);
      drawText(42, y, line, 9.5, false, SLATE);
      y -= 13;
    }
    y -= 6;
  }

  // 6. Signature & Footer on final page
  if (y < 145) {
    newPage();
  }

  const sigY = 122;
  drawLine(360, sigY + 14, 545, sigY + 14, MUTED, 0.8);
  drawText(360, sigY, data.doctorName, 9.5, true, NAVY);
  if (data.qualifications) drawText(360, sigY - 12, data.qualifications, 8.5, false, SLATE);
  if (data.registrationNumber) drawText(360, sigY - 23, `Reg. No: ${data.registrationNumber}`, 8.5, false, MUTED);
  drawText(360, sigY - 34, "Doctor Signature & Clinic Stamp", 8, false, MUTED);

  drawLine(42, 68, 553, 68, LINE, 0.8);
  drawText(42, 54, "TEST / NOT FOR CLINICAL USE - Not a digitally signed prescription.", 8, true, ROSE);
  drawText(435, 54, "Generated via Fight D Fear", 8, false, MUTED);

  // Assemble multi-page PDF 1.4
  const objects: string[] = [];
  const pageObjIds: number[] = [];
  const contentObjIds: number[] = [];
  // 1: Catalog, 2: Pages, 3: F1, 4: F2
  let nextObjId = 5;
  for (let i = 0; i < pages.length; i += 1) {
    pageObjIds.push(nextObjId++);
    contentObjIds.push(nextObjId++);
  }

  objects.push("1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n");
  objects.push(`2 0 obj << /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >> endobj\n`);
  objects.push("3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n");
  objects.push("4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n");

  for (let i = 0; i < pages.length; i += 1) {
    const stream = pages[i].join("\n");
    objects.push(
      `${pageObjIds[i]} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${contentObjIds[i]} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >> endobj\n`,
    );
    objects.push(
      `${contentObjIds[i]} 0 obj << /Length ${Buffer.byteLength(stream, "latin1")} >> stream\n${stream}\nendstream endobj\n`,
    );
  }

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
