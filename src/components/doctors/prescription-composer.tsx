"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type Appointment = { id: string; label: string };

type Medicine = { name: string; dose: string; frequency: string; duration: string };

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

  const documentText = useMemo(() => {
    const lines = medicines
      .filter((item) => item.name.trim())
      .map((item, index) => `${index + 1}. ${item.name.trim()} — ${item.dose.trim() || "dose not stated"} — ${item.frequency.trim() || "frequency not stated"} — ${item.duration.trim() || "duration not stated"}`);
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

  async function save() {
    if (!bookingId) {
      push("Choose an eligible appointment.", "err");
      return;
    }
    setPending(true);
    try {
      await api("/api/doctors/provider/prescriptions", { method: "POST", body: JSON.stringify({ bookingId, content: documentText }) });
      push("Clinical note saved. It cannot be overwritten.");
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not save the note.", "err");
    } finally {
      setPending(false);
    }
  }

  if (appointments.length === 0) {
    return <p className="surface p-5 text-sm text-muted">Notes can be written after an appointment is confirmed. There are no eligible appointments yet.</p>;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
      <form className="surface grid gap-4 p-5" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <label className="grid gap-1 text-sm font-semibold">Appointment
          <select value={bookingId} onChange={(event) => setBookingId(event.target.value)}>
            {appointments.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Clinical notes
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Observations the patient should see. Do not invent a diagnosis." />
        </label>
        <div className="grid gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Medications</h2>
            <button className="btn-secondary" type="button" onClick={() => setMedicines((items) => [...items, emptyMedicine()])}>Add medication</button>
          </div>
          {medicines.map((item, index) => (
            <div key={index} className="grid gap-2 rounded-xl border border-line p-3 md:grid-cols-2">
              <label className="grid gap-1 text-sm">Name<input value={item.name} onChange={(event) => setMedicines((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, name: event.target.value } : row))} /></label>
              <label className="grid gap-1 text-sm">Dose<input value={item.dose} onChange={(event) => setMedicines((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, dose: event.target.value } : row))} /></label>
              <label className="grid gap-1 text-sm">Frequency<input value={item.frequency} onChange={(event) => setMedicines((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, frequency: event.target.value } : row))} /></label>
              <label className="grid gap-1 text-sm">Duration<input value={item.duration} onChange={(event) => setMedicines((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, duration: event.target.value } : row))} /></label>
              <button className="btn-secondary md:col-span-2" type="button" onClick={() => setMedicines((rows) => rows.length === 1 ? rows : rows.filter((_, rowIndex) => rowIndex !== index))}>Remove row</button>
            </div>
          ))}
        </div>
        <label className="grid gap-1 text-sm font-semibold">Follow-up
          <input value={followUp} onChange={(event) => setFollowUp(event.target.value)} placeholder="Optional" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" type="button" onClick={() => setPreview(true)}>Preview</button>
          <button className="bg-brand" disabled={pending} type="submit">{pending ? "Saving…" : "Save clinical note"}</button>
        </div>
      </form>
      <aside className="surface p-5">
        <p className="text-xs font-bold tracking-[0.14em] text-[var(--primary-button)]">PREVIEW</p>
        <h2 className="mt-2 text-lg font-semibold">Clinical note</h2>
        <pre className="mt-4 whitespace-pre-wrap font-sans text-sm leading-6 text-[var(--text-dark)]">{preview ? documentText : "Choose Preview to review the note before it is saved. A saved note is not overwritten."}</pre>
      </aside>
    </div>
  );
}
