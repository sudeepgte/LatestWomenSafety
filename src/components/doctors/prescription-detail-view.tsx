"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Edit3, Plus, Save, Trash2, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { PrintButton } from "@/components/doctors/print-button";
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
  isDoctor,
  patientName,
  patientPhone,
  doctorName,
  specialization,
  qualifications,
  registrationNumber,
  clinicName,
  clinicAddress,
  appointmentDate,
  mode,
  existingContent,
  issuedAt,
}: {
  bookingId: string;
  isDoctor: boolean;
  patientName: string;
  patientPhone?: string | null;
  doctorName: string;
  specialization?: string | null;
  qualifications?: string | null;
  registrationNumber?: string | null;
  clinicName?: string | null;
  clinicAddress?: string | null;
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
    <section className="mx-auto max-w-4xl space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">
            Medical Prescription
          </p>
          <h1 className="page-title mt-1">Consultation Prescription</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasExisting && !editing ? <PrintButton /> : null}
          {isDoctor && hasExisting && !editing ? (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="bg-brand inline-flex items-center gap-1.5 text-xs font-bold"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Prescription</span>
            </button>
          ) : null}
          <Link
            href={isDoctor ? "/doctors/dashboard/prescriptions" : "/doctors/myAppointments"}
            className="btn-secondary text-xs font-semibold"
          >
            Back
          </Link>
        </div>
      </div>

      {/* Doctor & Patient Header Card */}
      <div className="surface rounded-2xl border border-[var(--rose-border)] bg-white p-5 space-y-4">
        <div className="grid gap-4 border-b border-line pb-4 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-[var(--primary-button)] uppercase">
              Doctor Details
            </p>
            <p className="mt-1 text-base font-bold text-[var(--navy)]">{doctorName}</p>
            {specialization ? (
              <p className="text-xs font-medium text-[var(--text-gray)]">
                {specialization} {qualifications ? `· ${qualifications}` : ""}
              </p>
            ) : null}
            {registrationNumber ? (
              <p className="text-xs text-muted">Reg. No: {registrationNumber}</p>
            ) : null}
            {clinicName ? (
              <p className="mt-1 text-xs text-[var(--text-gray)]">
                {clinicName}
                {clinicAddress ? ` — ${clinicAddress}` : ""}
              </p>
            ) : null}
          </div>

          <div className="sm:text-right">
            <p className="text-[11px] font-bold tracking-wider text-[var(--primary-button)] uppercase">
              Patient &amp; Appointment
            </p>
            <p className="mt-1 text-base font-bold text-[var(--navy)]">{patientName}</p>
            {patientPhone ? <p className="text-xs text-[var(--text-gray)]">{patientPhone}</p> : null}
            <p className="text-xs text-[var(--text-gray)]">
              {appointmentDate} · {modeLabel(mode)}
            </p>
            <p className="font-mono text-[11px] text-muted">Ref: {bookingId}</p>
            {issuedAt ? <p className="text-[11px] text-muted">Issued: {issuedAt}</p> : null}
          </div>
        </div>

        {editing ? (
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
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
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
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

            {/* Medications */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[var(--navy)]">Medications *</h2>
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
                    className="grid gap-3 rounded-xl border border-line bg-[#f8fafc] p-3.5 sm:grid-cols-2 lg:grid-cols-4"
                  >
                    <div>
                      <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                        Medicine Name *
                        <input
                          value={item.name}
                          onChange={(e) => updateMed(idx, "name", e.target.value)}
                          placeholder="e.g. Paracetamol 500mg"
                          className={medErr.name ? "border-red-400" : ""}
                        />
                      </label>
                      {medErr.name ? <p className="mt-1 text-xs text-red-600">{medErr.name}</p> : null}
                    </div>
                    <div>
                      <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                        Dosage *
                        <input
                          value={item.dose}
                          onChange={(e) => updateMed(idx, "dose", e.target.value)}
                          placeholder="e.g. 1 tablet"
                          className={medErr.dose ? "border-red-400" : ""}
                        />
                      </label>
                      {medErr.dose ? <p className="mt-1 text-xs text-red-600">{medErr.dose}</p> : null}
                    </div>
                    <div>
                      <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                        Frequency *
                        <input
                          value={item.frequency}
                          onChange={(e) => updateMed(idx, "frequency", e.target.value)}
                          placeholder="e.g. Twice daily"
                          className={medErr.frequency ? "border-red-400" : ""}
                        />
                      </label>
                      {medErr.frequency ? <p className="mt-1 text-xs text-red-600">{medErr.frequency}</p> : null}
                    </div>
                    <div>
                      <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                        Duration *
                        <input
                          value={item.duration}
                          onChange={(e) => updateMed(idx, "duration", e.target.value)}
                          placeholder="e.g. 5 days"
                          className={medErr.duration ? "border-red-400" : ""}
                        />
                      </label>
                      {medErr.duration ? <p className="mt-1 text-xs text-red-600">{medErr.duration}</p> : null}
                    </div>
                    {medicines.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => setMedicines((rows) => rows.filter((_, i) => i !== idx))}
                        className="btn-secondary inline-flex items-center justify-center gap-1.5 text-xs text-red-600 sm:col-span-2 lg:col-span-4"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove Medicine</span>
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                  Instructions *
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

              <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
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
        ) : existingContent ? (
          <div className="space-y-4 text-sm">
            {parsed?.diagnosis ? (
              <div>
                <p className="text-xs font-bold text-[var(--text-gray)] uppercase">Diagnosis</p>
                <p className="mt-1 font-semibold text-[var(--navy)]">{parsed.diagnosis}</p>
              </div>
            ) : null}
            {parsed?.notes ? (
              <div>
                <p className="text-xs font-bold text-[var(--text-gray)] uppercase">Clinical Notes</p>
                <p className="mt-1 text-[var(--text-dark)] whitespace-pre-wrap">{parsed.notes}</p>
              </div>
            ) : null}
            {parsed?.medicines?.length && parsed.medicines[0].name ? (
              <div>
                <p className="text-xs font-bold text-[var(--text-gray)] uppercase">Medications</p>
                <div className="mt-2 overflow-x-auto rounded-xl border border-line">
                  <table className="data-table min-w-[520px]">
                    <thead>
                      <tr>
                        <th>Medicine</th>
                        <th>Dosage</th>
                        <th>Frequency</th>
                        <th>Duration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsed.medicines.map((m, i) => (
                        <tr key={i}>
                          <td className="font-semibold text-[var(--navy)]">{m.name}</td>
                          <td>{m.dose}</td>
                          <td>{m.frequency}</td>
                          <td>{m.duration}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <pre className="whitespace-pre-wrap font-sans text-sm leading-6 text-[var(--text-dark)]">
                {existingContent}
              </pre>
            )}
            {parsed?.instructions ? (
              <div>
                <p className="text-xs font-bold text-[var(--text-gray)] uppercase">Instructions</p>
                <p className="mt-1 text-[var(--text-dark)]">{parsed.instructions}</p>
              </div>
            ) : null}
            {parsed?.followUp ? (
              <div>
                <p className="text-xs font-bold text-[var(--text-gray)] uppercase">Follow-up</p>
                <p className="mt-1 text-[var(--text-dark)]">{parsed.followUp}</p>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-muted">No prescription has been issued for this appointment yet.</p>
        )}
      </div>

      {successModal ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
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
            <h2 className="mt-4 text-center text-lg font-bold text-[var(--navy)]">
              Prescription Saved
            </h2>
            <p className="mt-2 text-center text-sm text-[var(--text-gray)]">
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
