"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  FileDown,
  Loader2,
  Plus,
  Printer,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { modeLabel } from "@/components/doctors/ui";

type Medicine = { name: string; dose: string; frequency: string; duration: string };
type MedError = Partial<Record<keyof Medicine, string>>;

const emptyMedicine = (): Medicine => ({ name: "", dose: "", frequency: "", duration: "" });

function parseContent(raw: string) {
  const diagnosisMatch = raw.match(/Diagnosis:\s*(.+)/i);
  const notesMatch = raw.match(/Clinical notes:\s*([\s\S]*?)(?:\n\nMedications|\nInstructions:|$)/i);
  const instructionsMatch = raw.match(/Instructions:\s*(.+)/i);
  const followUpMatch = raw.match(/Follow-up:\s*(.+)/i);
  const medsSection = raw.match(/Medications\n([\s\S]*?)(?:\n\nInstructions:|\n\nFollow-up:|$)/i)?.[1] || "";

  const meds: Medicine[] = [];
  for (const line of medsSection.split("\n")) {
    const m = /^\d+\.\s*(.+?)\s*—\s*(.+?)\s*—\s*(.+?)\s*—\s*(.+)$/.exec(line.trim());
    if (m) {
      meds.push({ name: m[1].trim(), dose: m[2].trim(), frequency: m[3].trim(), duration: m[4].trim() });
    }
  }

  return {
    diagnosis: diagnosisMatch?.[1]?.trim() === "None recorded." ? "" : diagnosisMatch?.[1]?.trim() || "",
    notes: notesMatch?.[1]?.trim() === "None recorded." ? "" : notesMatch?.[1]?.trim() || "",
    instructions: instructionsMatch?.[1]?.trim() === "None recorded." ? "" : instructionsMatch?.[1]?.trim() || "",
    followUp: followUpMatch?.[1]?.trim() === "None recorded." ? "" : followUpMatch?.[1]?.trim() || "",
    medicines: meds.length > 0 ? meds : [emptyMedicine()],
  };
}

export function PrescriptionDetailView({
  bookingId,
  prescriptionRef,
  isDoctor,
  patientName,
  patientRef,
  patientAge,
  patientGender,
  doctorName,
  specialization,
  qualifications,
  registrationNumber,
  clinicName,
  clinicAddress,
  clinicPhone,
  clinicEmail,
  appointmentDate,
  mode,
  existingContent,
  issuedAt,
}: {
  bookingId: string;
  prescriptionRef?: string | null;
  isDoctor: boolean;
  patientName: string;
  patientRef: string;
  patientAge?: string | null;
  patientGender?: string | null;
  doctorName: string;
  specialization?: string | null;
  qualifications?: string | null;
  registrationNumber?: string | null;
  clinicName?: string | null;
  clinicAddress?: string | null;
  clinicPhone?: string | null;
  clinicEmail?: string | null;
  appointmentDate: string;
  mode?: string | null;
  existingContent: string | null;
  issuedAt?: string | null;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const hasExisting = Boolean(existingContent);
  const parsed = existingContent ? parseContent(existingContent) : null;

  const [editing, setEditing] = useState(!hasExisting && isDoctor);
  const [diagnosis, setDiagnosis] = useState(parsed?.diagnosis || "");
  const [notes, setNotes] = useState(parsed?.notes || "");
  const [instructions, setInstructions] = useState(parsed?.instructions || "");
  const [followUp, setFollowUp] = useState(parsed?.followUp || "");
  const [medicines, setMedicines] = useState<Medicine[]>(parsed?.medicines || [emptyMedicine()]);
  const [pending, setPending] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [successModal, setSuccessModal] = useState(false);
  const [errors, setErrors] = useState<{
    diagnosis?: string;
    notes?: string;
    instructions?: string;
    medicines?: MedError[];
  }>({});

  function buildDocument() {
    const lines = medicines
      .filter((item) => item.name.trim())
      .map(
        (item, idx) =>
          `${idx + 1}. ${item.name.trim()} — ${item.dose.trim()} — ${item.frequency.trim()} — ${item.duration.trim()}`,
      );
    return [
      "MEDICAL PRESCRIPTION",
      "",
      `Appointment: ${bookingId}`,
      `Diagnosis: ${diagnosis.trim()}`,
      `Clinical notes: ${notes.trim()}`,
      "",
      "Medications",
      lines.join("\n"),
      "",
      `Instructions: ${instructions.trim() || "None recorded."}`,
      `Follow-up: ${followUp.trim() || "None recorded."}`,
    ].join("\n");
  }

  function validate(): boolean {
    const next: typeof errors = {};
    if (!diagnosis.trim() || diagnosis.trim().length < 3) {
      next.diagnosis = "Diagnosis is required (at least 3 characters).";
    }
    if (!notes.trim() || notes.trim().length < 5) {
      next.notes = "Clinical notes are required (at least 5 characters).";
    }
    if (!instructions.trim() || instructions.trim().length < 3) {
      next.instructions = "Patient instructions are required.";
    }
    const medErrs: MedError[] = medicines.map((m) => {
      const e: MedError = {};
      if (!m.name.trim()) e.name = "Medicine name is required.";
      if (!m.dose.trim()) e.dose = "Dosage is required.";
      if (!m.frequency.trim()) e.frequency = "Frequency is required.";
      if (!m.duration.trim()) e.duration = "Duration is required.";
      return e;
    });
    if (medErrs.some((e) => Object.keys(e).length > 0)) {
      next.medicines = medErrs;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending || !isDoctor) return;
    if (!validate()) {
      push("Please fix the highlighted prescription fields.", "err");
      return;
    }

    setPending(true);
    try {
      const content = buildDocument();
      if (hasExisting) {
        await api(`/api/doctors/provider/prescriptions/${bookingId}`, {
          method: "PUT",
          body: JSON.stringify({ content }),
        });
        push("Prescription updated successfully.", "ok");
      } else {
        await api("/api/doctors/provider/prescriptions", {
          method: "POST",
          body: JSON.stringify({ bookingId, content }),
        });
        push("Prescription saved successfully.", "ok");
      }
      setEditing(false);
      setSuccessModal(true);
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not save prescription.", "err");
    } finally {
      setPending(false);
    }
  }

  async function handleDownloadPdf() {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const res = await fetch(`/api/doctors/prescriptions/${bookingId}/pdf`, {
        credentials: "same-origin",
      });
      if (!res.ok) throw new Error("Unable to generate prescription PDF.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Prescription-${prescriptionRef || bookingId.slice(0, 8).toUpperCase()}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      push("Prescription PDF downloaded.", "ok");
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not download prescription PDF.", "err");
    } finally {
      setDownloadingPdf(false);
    }
  }

  function updateMed(index: number, field: keyof Medicine, value: string) {
    setMedicines((rows) =>
      rows.map((row, rowIndex) => (rowIndex === index ? { ...row, [field]: value } : row)),
    );
    setErrors((prev) => {
      if (!prev.medicines?.[index]?.[field]) return prev;
      const nextMeds = [...(prev.medicines || [])];
      nextMeds[index] = { ...nextMeds[index], [field]: undefined };
      return { ...prev, medicines: nextMeds };
    });
  }

  return (
    <section className="mx-auto max-w-[860px] space-y-5">
      {/* Application Controls (Hidden on Print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-5 py-4 shadow-xs">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F43F5E]">
            Clinical Document
          </p>
          <h1 className="text-xl font-extrabold text-[#0F172A]">Consultation Prescription</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasExisting && !editing ? (
            <>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-bold text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
              >
                <Printer className="h-3.5 w-3.5 text-[#F43F5E]" />
                <span>Print Prescription</span>
              </button>
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={() => void handleDownloadPdf()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#F43F5E] px-3.5 text-xs font-bold text-white shadow-2xs transition hover:bg-[#E11D48] disabled:opacity-60"
              >
                {downloadingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileDown className="h-3.5 w-3.5" />
                )}
                <span>{downloadingPdf ? "Generating PDF…" : "Download Prescription PDF"}</span>
              </button>
            </>
          ) : null}
          {isDoctor && hasExisting && !editing ? (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 text-xs font-bold text-[#E11D48] hover:bg-[#FFE4E6]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Prescription</span>
            </button>
          ) : null}
          <Link
            href={isDoctor ? "/doctors/dashboard/prescriptions" : "/doctors/myAppointments"}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#334155] hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </Link>
        </div>
      </div>

      {editing ? (
        <div className="no-print rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                  Diagnosis *
                  <input
                    value={diagnosis}
                    onChange={(e) => {
                      setDiagnosis(e.target.value);
                      setErrors((p) => ({ ...p, diagnosis: undefined }));
                    }}
                    placeholder="e.g. Acute viral upper respiratory infection"
                    className={errors.diagnosis ? "border-red-400" : ""}
                  />
                </label>
                {errors.diagnosis ? <p className="mt-1 text-xs text-red-600">{errors.diagnosis}</p> : null}
              </div>

              <div className="sm:col-span-2">
                <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                  Clinical Notes *
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => {
                      setNotes(e.target.value);
                      setErrors((p) => ({ ...p, notes: undefined }));
                    }}
                    placeholder="Clinical observations and symptoms"
                    className={errors.notes ? "border-red-400" : ""}
                  />
                </label>
                {errors.notes ? <p className="mt-1 text-xs text-red-600">{errors.notes}</p> : null}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0F172A]">Medications *</h2>
                <button
                  type="button"
                  onClick={() => setMedicines((prev) => [...prev, emptyMedicine()])}
                  className="btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Medicine</span>
                </button>
              </div>

              {medicines.map((item, idx) => {
                const medErr = errors.medicines?.[idx] || {};
                return (
                  <div
                    key={idx}
                    className="grid gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sm:grid-cols-2 lg:grid-cols-4"
                  >
                    <div>
                      <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                        Medicine Name *
                        <input
                          value={item.name}
                          onChange={(e) => updateMed(idx, "name", e.target.value)}
                          placeholder="e.g. Paracetamol 500mg"
                          className={medErr.name ? "border-red-400" : ""}
                        />
                      </label>
                      {medErr.name ? <p className="mt-1 text-[11px] text-red-600">{medErr.name}</p> : null}
                    </div>
                    <div>
                      <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                        Dosage *
                        <input
                          value={item.dose}
                          onChange={(e) => updateMed(idx, "dose", e.target.value)}
                          placeholder="e.g. 1 tablet"
                          className={medErr.dose ? "border-red-400" : ""}
                        />
                      </label>
                      {medErr.dose ? <p className="mt-1 text-[11px] text-red-600">{medErr.dose}</p> : null}
                    </div>
                    <div>
                      <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                        Frequency *
                        <input
                          value={item.frequency}
                          onChange={(e) => updateMed(idx, "frequency", e.target.value)}
                          placeholder="e.g. Twice daily"
                          className={medErr.frequency ? "border-red-400" : ""}
                        />
                      </label>
                      {medErr.frequency ? <p className="mt-1 text-[11px] text-red-600">{medErr.frequency}</p> : null}
                    </div>
                    <div className="flex flex-col justify-between gap-1">
                      <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                        Duration *
                        <input
                          value={item.duration}
                          onChange={(e) => updateMed(idx, "duration", e.target.value)}
                          placeholder="e.g. 5 days"
                          className={medErr.duration ? "border-red-400" : ""}
                        />
                      </label>
                      {medErr.duration ? <p className="mt-1 text-[11px] text-red-600">{medErr.duration}</p> : null}
                      {medicines.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => setMedicines((rows) => rows.filter((_, i) => i !== idx))}
                          className="mt-1 inline-flex items-center gap-1 self-end text-[11px] font-semibold text-red-600 hover:underline"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Remove</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                  Patient Instructions *
                  <input
                    value={instructions}
                    onChange={(e) => {
                      setInstructions(e.target.value);
                      setErrors((p) => ({ ...p, instructions: undefined }));
                    }}
                    placeholder="e.g. Take after meals and stay hydrated"
                    className={errors.instructions ? "border-red-400" : ""}
                  />
                </label>
                {errors.instructions ? <p className="mt-1 text-xs text-red-600">{errors.instructions}</p> : null}
              </div>

              <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                Follow-up (optional)
                <input
                  value={followUp}
                  onChange={(e) => setFollowUp(e.target.value)}
                  placeholder="e.g. Review after 7 days"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button type="submit" disabled={pending} className="bg-brand inline-flex items-center gap-1.5 text-xs font-bold">
                <Save className="h-4 w-4" />
                <span>{pending ? "Saving…" : hasExisting ? "Update Prescription" : "Save Prescription"}</span>
              </button>
              {hasExisting ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setEditing(false)}
                  className="btn-secondary text-xs font-semibold"
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
        </div>
      ) : (
        /* Dedicated A4 Medical Prescription Paper Sheet */
        <article
          id="prescription-print-sheet"
          className="mx-auto w-full max-w-[794px] rounded-2xl border border-[#E2E8F0] bg-white p-6 text-[#0F172A] shadow-sm sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none"
        >
          {/* 1. Doctor Letterhead */}
          <header className="flex flex-col gap-4 border-b-2 border-[#E11D48] pb-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <h2 className="text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
                {doctorName}
              </h2>
              {qualifications ? (
                <p className="text-xs font-bold text-[#334155]">{qualifications}</p>
              ) : null}
              <p className="text-xs font-semibold text-[#E11D48]">
                {[specialization, registrationNumber ? `Reg. No: ${registrationNumber}` : ""]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>

            <div className="space-y-0.5 text-xs text-[#334155] sm:text-right">
              {clinicName ? <p className="text-sm font-bold text-[#0F172A]">{clinicName}</p> : null}
              {clinicAddress ? <p className="[overflow-wrap:anywhere]">{clinicAddress}</p> : null}
              {(clinicPhone || clinicEmail) ? (
                <p className="text-[#64748B]">
                  {[clinicPhone, clinicEmail].filter(Boolean).join(" · ")}
                </p>
              ) : null}
            </div>
          </header>

          {/* 2. Prescription Identification & Patient Info */}
          <div className="mt-4 grid gap-3 border-b border-[#E2E8F0] pb-4 text-xs sm:grid-cols-2">
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Patient Details
              </p>
              <p className="text-sm font-bold text-[#0F172A]">{patientName}</p>
              <p className="text-[#334155]">
                {[
                  patientAge ? `Age: ${patientAge}` : null,
                  patientGender ? `Gender: ${patientGender}` : null,
                  `Patient Ref: ${patientRef}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>

            <div className="space-y-1 sm:text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Prescription Identification
              </p>
              {prescriptionRef ? (
                <p className="font-mono font-bold text-[#0F172A]">Rx Ref: {prescriptionRef}</p>
              ) : null}
              <p className="text-[#334155]">
                Consultation: {appointmentDate} · {modeLabel(mode)}
              </p>
              <p className="font-mono text-[11px] text-[#64748B]">
                Appt Ref: {bookingId}
                {issuedAt ? ` · Issued: ${issuedAt}` : ""}
              </p>
            </div>
          </div>

          {/* 3. Clinical Content */}
          {existingContent ? (
            <div className="mt-5 space-y-5 text-sm">
              {parsed?.diagnosis ? (
                <section className="space-y-1">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#E11D48]">
                    Diagnosis
                  </h3>
                  <p className="font-semibold text-[#0F172A] [overflow-wrap:anywhere]">
                    {parsed.diagnosis}
                  </p>
                </section>
              ) : null}

              {parsed?.notes ? (
                <section className="space-y-1">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#E11D48]">
                    Clinical Observations &amp; Notes
                  </h3>
                  <p className="whitespace-pre-wrap leading-relaxed text-[#334155] [overflow-wrap:anywhere]">
                    {parsed.notes}
                  </p>
                </section>
              ) : null}

              {parsed?.medicines?.length && parsed.medicines[0].name ? (
                <section className="space-y-2">
                  <h3 className="flex items-baseline gap-2 text-base font-extrabold text-[#0F172A]">
                    <span className="font-serif text-xl italic text-[#E11D48]">Rx</span>
                    <span className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                      Medications
                    </span>
                  </h3>
                  <div className="overflow-x-auto border-y border-[#CBD5E1]">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
                          <th className="px-2.5 py-2.5 w-12">Sl. No.</th>
                          <th className="px-2.5 py-2.5">Medicine Name</th>
                          <th className="px-2.5 py-2.5">Dosage</th>
                          <th className="px-2.5 py-2.5">Frequency</th>
                          <th className="px-2.5 py-2.5">Duration</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {parsed.medicines.map((m, i) => (
                          <tr key={i}>
                            <td className="px-2.5 py-2.5 font-semibold text-[#64748B]">{i + 1}</td>
                            <td className="px-2.5 py-2.5 font-bold text-[#0F172A] [overflow-wrap:anywhere]">
                              {m.name}
                            </td>
                            <td className="px-2.5 py-2.5 text-[#334155] [overflow-wrap:anywhere]">{m.dose}</td>
                            <td className="px-2.5 py-2.5 text-[#334155] [overflow-wrap:anywhere]">{m.frequency}</td>
                            <td className="px-2.5 py-2.5 text-[#334155] [overflow-wrap:anywhere]">{m.duration}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ) : !parsed?.notes ? (
                <pre className="whitespace-pre-wrap font-sans text-sm leading-6 text-[#334155] [overflow-wrap:anywhere]">
                  {existingContent}
                </pre>
              ) : null}

              {parsed?.instructions ? (
                <section className="space-y-1">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#E11D48]">
                    Patient Instructions
                  </h3>
                  <p className="whitespace-pre-wrap leading-relaxed text-[#334155] [overflow-wrap:anywhere]">
                    {parsed.instructions}
                  </p>
                </section>
              ) : null}

              {parsed?.followUp ? (
                <section className="space-y-1">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#E11D48]">
                    Follow-Up
                  </h3>
                  <p className="whitespace-pre-wrap leading-relaxed text-[#334155] [overflow-wrap:anywhere]">
                    {parsed.followUp}
                  </p>
                </section>
              ) : null}
            </div>
          ) : (
            <p className="mt-6 text-sm text-[#64748B]">
              No prescription has been issued for this appointment yet.
            </p>
          )}

          {/* 4. Signature & Footer */}
          <footer className="mt-10 border-t border-[#E2E8F0] pt-6">
            <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
              <div className="text-[11px] text-[#64748B] space-y-0.5">
                <p className="font-bold text-[#E11D48]">
                  TEST / NOT FOR CLINICAL USE — Not a digitally signed prescription.
                </p>
                <p>Generated via Fight D Fear</p>
              </div>

              <div className="min-w-[220px] border-t border-[#64748B] pt-2 text-xs">
                <p className="font-bold text-[#0F172A]">{doctorName}</p>
                {qualifications ? <p className="text-[11px] text-[#334155]">{qualifications}</p> : null}
                {registrationNumber ? (
                  <p className="text-[11px] text-[#64748B]">Reg. No: {registrationNumber}</p>
                ) : null}
                <p className="mt-1 text-[10px] text-[#64748B]">Doctor Signature &amp; Clinic Stamp</p>
              </div>
            </div>
          </footer>
        </article>
      )}

      {successModal ? (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="surface relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setSuccessModal(false)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-[var(--bg-page)]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-center text-lg font-bold text-[#0F172A]">
              Prescription Saved
            </h2>
            <p className="mt-2 text-center text-sm text-[#64748B]">
              The prescription has been saved and linked to this appointment.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setSuccessModal(false)}
                className="bg-brand w-full justify-center text-sm font-bold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
