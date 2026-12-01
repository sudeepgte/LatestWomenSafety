function pdfEscape(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, " ").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

export function generateCertificatePdf(input: {
  reference: string;
  studentName: string;
  centreName: string;
  discipline: string;
  rank: string;
  examDate: string;
  examiner: string;
  issuedOn: string;
}): Buffer {
  const lines = [
    "FIGHT D FEAR",
    "Training Achievement Certificate",
    "This document records a platform grading result.",
    "It is not an independent federation accreditation.",
    "",
    `Certificate ${input.reference}`,
    `Student: ${input.studentName}`,
    `Centre: ${input.centreName}`,
    `Discipline: ${input.discipline}`,
    `Awarded rank: ${input.rank}`,
    `Examination date: ${input.examDate}`,
    `Examiner: ${input.examiner || "Centre examiner"}`,
    `Issued: ${input.issuedOn}`,
  ];
  const content = ["BT", "/F1 18 Tf", "72 740 Td", `(${pdfEscape(lines[0])}) Tj`];
  content.push("/F1 13 Tf");
  for (const line of lines.slice(1)) {
    content.push(`0 -22 Td (${pdfEscape(line)}) Tj`);
  }
  content.push("ET");
  const stream = content.join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Count 1 /Kids [3 0 R] >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj",
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const object of objects) {
    offsets.push(pdf.length);
    pdf += `${object}\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}
