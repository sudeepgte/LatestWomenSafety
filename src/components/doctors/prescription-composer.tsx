"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus, Trash2, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type Appointment = { id: string; label: string };
type Medicine = { name: string; dose: string; frequency: string; duration: string };
type MedError = Partial<Record<keyof Medicine, string>>;

const emptyMedicine = (): Medicine => ({ name: "", dose: "", frequency: "", duration: "" });

export function PrescriptionComposer({ appointments }: { appointments: Appointment[] }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [bookingId, setBookingId] = useState(appointments[0]?.id || "");
  const [notes, setNotes] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [medicines, setMedicines] = useState<Medicine[]>([emptyMedicine()]);
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState(false);
  const [successModal, setSuccessModal] = useState(false);
  const [errors, setErrors] = useState<{
    bookingId?: string;
    notes?: string;
    medicines?: MedError[];
    form?: string;
  }>({});

  const documentText = useMemo(() => {
    const lines = medicines
      .filter((item) => item.name.trim())
      .map(
        (item, index) =>
          `${index + 1}. ${item.name.trim()} — ${item.dose.trim()} — ${item.frequency.trim()} — ${item.duration.trim()}`,
      );
    return [
      "TEST / NOT FOR CLINICAL USE",
      "",
      `Appointment: ${bookingId || "not selected"}`,
      `Clinical notes: ${notes.trim() || "None recorded."}`,
      "",
      "Medications",
      lines.length ? lines.join("\n") : "None recorded.",
      "",
      `Follow-up: ${followUp.trim() || "None recorded."}`,
    ].join("\n");
  }, [bookingId, followUp, medicines, notes]);

  function validate(): boolean {
    const nextErrors: typeof errors = {};
    if (!bookingId) {
      nextErrors.bookingId = "Please select an eligible appointment.";
    }
    if (!notes.trim() || notes.trim().length < 5) {
      nextErrors.notes = "Clinical notes are required (at least 5 characters).";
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
      nextErrors.medicines = medErrs;
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function save() {
    if (pending) return;
    if (!validate()) {
      push("Please fix the highlighted prescription fields.", "err");
      return;
    }

    setPending(true);
    setErrors((prev) => ({ ...prev, form: undefined }));
    try {
      await api("/api/doctors/provider/prescriptions", {
        method: "POST",
        body: JSON.stringify({ bookingId, content: documentText }),
      });
      push("Prescription saved successfully.", "ok");
      setSuccessModal(true);
      setNotes("");
      setFollowUp("");
      setMedicines([emptyMedicine()]);
      setPreview(false);
      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not save the prescription.";
      setErrors((prev) => ({ ...prev, form: msg }));
      push(msg, "err");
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

  if (appointments.length === 0) {
    return (
      <p className="surface p-5 text-sm text-muted">
        Prescriptions can be added after an appointment is confirmed. There are no eligible appointments without a prescription yet.
      </p>
    );
  }

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <form
          className="surface grid gap-4 p-5"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          {errors.form ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {errors.form}
            </div>
          ) : null}

          <div>
            <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
              Appointment *
              <select
                value={bookingId}
                onChange={(event) => {
                  setBookingId(event.target.value);
                  setErrors((prev) => ({ ...prev, bookingId: undefined }));
                }}
                className={`text-sm font-normal ${errors.bookingId ? "border-red-400" : ""}`}
              >
                {appointments.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            {errors.bookingId ? <p className="mt-1 text-xs text-red-600">{errors.bookingId}</p> : null}
          </div>

          <div>
            <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
              Clinical Notes &amp; Instructions *
              <textarea
                value={notes}
                onChange={(event) => {
                  setNotes(event.target.value);
                  setErrors((prev) => ({ ...prev, notes: undefined }));
                }}
                placeholder="Observations and patient instructions (minimum 5 characters)."
                className={`text-sm font-normal ${errors.notes ? "border-red-400" : ""}`}
              />
            </label>
            {errors.notes ? <p className="mt-1 text-xs text-red-600">{errors.notes}</p> : null}
          </div>

          <div className="grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-[var(--navy)]">Medications *</h2>
              <button
                className="btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold"
                type="button"
                onClick={() => setMedicines((items) => [...items, emptyMedicine()])}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Medication</span>
              </button>
            </div>
            {medicines.map((item, index) => {
              const medErr = errors.medicines?.[index] || {};
              return (
                <div key={index} className="grid gap-2.5 rounded-xl border border-line bg-[#f8fafc]/60 p-3.5 md:grid-cols-2">
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Medicine Name *
                      <input
                        value={item.name}
                        placeholder="e.g. Paracetamol 500mg"
                        onChange={(e) => updateMed(index, "name", e.target.value)}
                        className={`text-sm font-normal ${medErr.name ? "border-red-400" : ""}`}
                      />
                    </label>
                    {medErr.name ? <p className="mt-1 text-xs text-red-600">{medErr.name}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Dosage *
                      <input
                        value={item.dose}
                        placeholder="e.g. 1 tablet"
                        onChange={(e) => updateMed(index, "dose", e.target.value)}
                        className={`text-sm font-normal ${medErr.dose ? "border-red-400" : ""}`}
                      />
                    </label>
                    {medErr.dose ? <p className="mt-1 text-xs text-red-600">{medErr.dose}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Frequency *
                      <input
                        value={item.frequency}
                        placeholder="e.g. Twice daily after meals"
                        onChange={(e) => updateMed(index, "frequency", e.target.value)}
                        className={`text-sm font-normal ${medErr.frequency ? "border-red-400" : ""}`}
                      />
                    </label>
                    {medErr.frequency ? <p className="mt-1 text-xs text-red-600">{medErr.frequency}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Duration *
                      <input
                        value={item.duration}
                        placeholder="e.g. 5 days"
                        onChange={(e) => updateMed(index, "duration", e.target.value)}
                        className={`text-sm font-normal ${medErr.duration ? "border-red-400" : ""}`}
                      />
                    </label>
                    {medErr.duration ? <p className="mt-1 text-xs text-red-600">{medErr.duration}</p> : null}
                  </div>
                  {medicines.length > 1 ? (
                    <button
                      className="btn-secondary inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-red-600 md:col-span-2"
                      type="button"
                      onClick={() =>
                        setMedicines((rows) => rows.filter((_, rowIndex) => rowIndex !== index))
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove Medication</span>
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>

          <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
            Follow-up Instructions (optional)
            <input
              value={followUp}
              onChange={(event) => setFollowUp(event.target.value)}
              placeholder="e.g. Review after 7 days"
              className="text-sm font-normal"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              className="btn-secondary text-xs font-semibold"
              type="button"
              onClick={() => setPreview(true)}
            >
              Preview
            </button>
            <button className="bg-brand text-xs font-bold" disabled={pending} type="submit">
              {pending ? "Saving…" : "Save Prescription"}
            </button>
          </div>
        </form>

        <aside className="surface p-5">
          <p className="text-xs font-bold tracking-[0.14em] text-[var(--primary-button)]">PREVIEW</p>
          <h2 className="mt-2 text-lg font-semibold text-[var(--navy)]">Clinical note</h2>
          <pre className="mt-4 whitespace-pre-wrap font-sans text-sm leading-6 text-[var(--text-dark)]">
            {preview
              ? documentText
              : "Click Preview to review the formatted prescription before saving."}
          </pre>
        </aside>
      </div>

      {successModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rx-saved-title"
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
            <h2 id="rx-saved-title" className="mt-4 text-center text-lg font-bold text-[var(--navy)]">
              Prescription Saved
            </h2>
            <p className="mt-2 text-center text-sm text-[var(--text-gray)]">
              The prescription has been linked to the selected appointment and saved.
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
    </>
  );
}
