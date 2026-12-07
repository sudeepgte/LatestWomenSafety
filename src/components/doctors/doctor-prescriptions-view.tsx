"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { PaginationControls } from "@/components/doctors/pagination-controls";
import { useToasts } from "@/components/ui/toast";

export type EligiblePrescriptionAppointment = {
  id: string;
  startsAt: string;
  endsAt: string;
  mode: string | null;
  status: string;
  memberName: string;
};

export type SavedPrescriptionItem = {
  id: string;
  bookingId: string;
  createdAt: string;
  medicationCount: number;
  booking: {
    id: string;
    startsAt: string;
    endsAt: string;
    mode: string | null;
    status: string;
    member: {
      id: string;
      name: string;
      avatarKey: string | null;
    };
  };
};

export type PrescriptionsResponse = {
  items: SavedPrescriptionItem[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  stats: {
    totalSaved: number;
    createdToday: number;
    createdThisMonth: number;
  };
};

type Medicine = { name: string; dose: string; frequency: string; duration: string };
type MedError = Partial<Record<keyof Medicine, string>>;

const emptyMedicine = (): Medicine => ({ name: "", dose: "", frequency: "", duration: "" });

function humanMode(mode: string | null | undefined) {
  if (mode === "VIDEO") return "Video Consultation";
  if (mode === "AUDIO") return "Audio Consultation";
  if (mode === "CHAT") return "Chat Consultation";
  if (mode === "ONLINE") return "Online Consultation";
  return "In-Person Consultation";
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export function DoctorPrescriptionsView({
  doctorInfo,
  approved,
  initialAppointments,
  initialSaved,
}: {
  doctorInfo: {
    name: string;
    specialization: string;
    registrationNumber: string;
  };
  approved: boolean;
  initialAppointments: EligiblePrescriptionAppointment[];
  initialSaved: PrescriptionsResponse;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [section, setSection] = useState<"create" | "saved">("create");
  const [eligibleAppointments, setEligibleAppointments] = useState(initialAppointments);
  const [savedData, setSavedData] = useState<PrescriptionsResponse>(initialSaved);

  // Composer state
  const [apptSearch, setApptSearch] = useState("");
  const [bookingId, setBookingId] = useState(initialAppointments[0]?.id || "");
  const [notes, setNotes] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [medicines, setMedicines] = useState<Medicine[]>([emptyMedicine()]);
  const [saving, setSaving] = useState(false);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const [successModal, setSuccessModal] = useState(false);
  const [errors, setErrors] = useState<{
    bookingId?: string;
    notes?: string;
    medicines?: MedError[];
    form?: string;
  }>({});

  const bookingSelectRef = useRef<HTMLSelectElement | null>(null);
  const notesRef = useRef<HTMLTextAreaElement | null>(null);

  // Saved prescriptions filters
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [mode, setMode] = useState("ALL");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loadingSaved, setLoadingSaved] = useState(false);

  const filteredAppointments = useMemo(() => {
    const term = apptSearch.trim().toLowerCase();
    if (!term) return eligibleAppointments;
    return eligibleAppointments.filter(
      (a) => a.memberName.toLowerCase().includes(term) || a.id.toLowerCase().includes(term),
    );
  }, [eligibleAppointments, apptSearch]);

  const selectedAppt = useMemo(
    () => eligibleAppointments.find((a) => a.id === bookingId) || null,
    [eligibleAppointments, bookingId],
  );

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

  const fetchSaved = useCallback(
    async (overrides?: Partial<{
      q: string;
      from: string;
      to: string;
      mode: string;
      sort: string;
      page: number;
      pageSize: number;
    }>) => {
      setLoadingSaved(true);
      const next = { q, from, to, mode, sort, page, pageSize, ...overrides };
      const sp = new URLSearchParams();
      if (next.q.trim()) sp.set("q", next.q.trim());
      if (next.from) sp.set("from", next.from);
      if (next.to) sp.set("to", next.to);
      if (next.mode !== "ALL") sp.set("mode", next.mode);
      sp.set("sort", next.sort);
      sp.set("page", String(next.page));
      sp.set("pageSize", String(next.pageSize));
      try {
        const res = await api<PrescriptionsResponse>(`/api/doctors/provider/prescriptions?${sp.toString()}`);
        setSavedData(res);
      } catch {
        push("Could not load saved prescriptions.", "err");
      } finally {
        setLoadingSaved(false);
      }
    },
    [q, from, to, mode, sort, page, pageSize, push],
  );

  function validate(): boolean {
    const nextErrors: typeof errors = {};
    if (!bookingId) nextErrors.bookingId = "Please select an eligible appointment.";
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

    if (nextErrors.bookingId) {
      bookingSelectRef.current?.focus();
      bookingSelectRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (nextErrors.notes) {
      notesRef.current?.focus();
      notesRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return Object.keys(nextErrors).length === 0;
  }

  async function savePrescription() {
    if (saving) return;
    if (!validate()) {
      push("Please fix the highlighted prescription fields.", "err");
      return;
    }
    setSaving(true);
    setErrors((prev) => ({ ...prev, form: undefined }));
    try {
      await api("/api/doctors/provider/prescriptions", {
        method: "POST",
        body: JSON.stringify({ bookingId, content: documentText }),
      });
      push("Prescription saved successfully.", "ok");
      setSuccessModal(true);
      const remaining = eligibleAppointments.filter((a) => a.id !== bookingId);
      setEligibleAppointments(remaining);
      setBookingId(remaining[0]?.id || "");
      setNotes("");
      setFollowUp("");
      setMedicines([emptyMedicine()]);
      await fetchSaved({ page: 1 });
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not save prescription.";
      setErrors((prev) => ({ ...prev, form: msg }));
      push(msg, "err");
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setNotes("");
    setFollowUp("");
    setMedicines([emptyMedicine()]);
    setErrors({});
  }

  function updateMed(index: number, field: keyof Medicine, value: string) {
    setMedicines((rows) => rows.map((row, idx) => (idx === index ? { ...row, [field]: value } : row)));
    setErrors((prev) => {
      if (!prev.medicines?.[index]?.[field]) return prev;
      const nextMeds = [...(prev.medicines || [])];
      nextMeds[index] = { ...nextMeds[index], [field]: undefined };
      return { ...prev, medicines: nextMeds };
    });
  }

  const hasPreviewContent =
    Boolean(selectedAppt) &&
    (notes.trim().length > 0 || medicines.some((m) => m.name.trim()) || followUp.trim().length > 0);

  const previewCard = (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-sm overflow-hidden">
      <div className="border-b border-[#FECDD3] bg-[#0F172A] px-5 py-4 text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/brand/fight-d-fear-logo.png"
            alt="Fight D Fear"
            className="h-8 w-8 shrink-0 rounded-lg bg-white p-0.5 object-contain"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold">Fight D Fear Clinical Note</p>
            <p className="truncate text-[10px] font-semibold tracking-wider text-[#FECDD3]">
              TEST / NOT FOR CLINICAL USE
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-amber-300/40 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
          UNSIGNED
        </span>
      </div>

      {!selectedAppt || !hasPreviewContent ? (
        <div className="p-8 text-center space-y-2">
          <FileText className="mx-auto h-8 w-8 text-[#F43F5E]/70" />
          <p className="text-xs font-semibold text-[#0F172A]">Live Document Preview</p>
          <p className="text-xs text-[#64748B]">
            Select an appointment and enter prescription details to generate a preview.
          </p>
        </div>
      ) : (
        <div className="p-5 space-y-4 text-xs">
          <div className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <p className="font-extrabold text-[#0F172A]">{doctorInfo.name}</p>
              <p className="text-[11px] font-semibold text-[#F43F5E]">{doctorInfo.specialization}</p>
              {doctorInfo.registrationNumber ? (
                <p className="text-[11px] text-[#64748B]">Reg: {doctorInfo.registrationNumber}</p>
              ) : null}
            </div>
            <div className="text-right">
              <p className="font-bold text-[#0F172A]">{selectedAppt.memberName}</p>
              <p className="font-mono text-[11px] text-[#64748B]">Ref: {selectedAppt.id.slice(0, 10)}</p>
              <p className="text-[11px] text-[#64748B]">{formatDate(selectedAppt.startsAt)}</p>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Clinical Notes</p>
            <p className="mt-1 whitespace-pre-wrap text-[#334155] [overflow-wrap:anywhere]">
              {notes.trim() || "None recorded."}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1.5">Medications</p>
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-[#FFF1F2] text-[#E11D48] font-bold">
                  <tr>
                    <th className="px-2.5 py-1.5">Medicine</th>
                    <th className="px-2.5 py-1.5">Dosage</th>
                    <th className="px-2.5 py-1.5">Frequency</th>
                    <th className="px-2.5 py-1.5">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {medicines.filter((m) => m.name.trim()).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-2.5 py-2 text-[#64748B]">
                        No medications added yet.
                      </td>
                    </tr>
                  ) : (
                    medicines
                      .filter((m) => m.name.trim())
                      .map((m, idx) => (
                        <tr key={idx}>
                          <td className="px-2.5 py-1.5 font-semibold text-[#0F172A]">{m.name}</td>
                          <td className="px-2.5 py-1.5 text-[#334155]">{m.dose || "—"}</td>
                          <td className="px-2.5 py-1.5 text-[#334155]">{m.frequency || "—"}</td>
                          <td className="px-2.5 py-1.5 text-[#334155]">{m.duration || "—"}</td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Follow-Up Instructions</p>
            <p className="mt-1 whitespace-pre-wrap text-[#334155] [overflow-wrap:anywhere]">
              {followUp.trim() || "None recorded."}
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
            TEST / NOT FOR CLINICAL USE — Unsigned clinical note preview. Saving creates an immutable patient-visible record.
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full min-w-0 space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <header className="rounded-3xl border border-[#FECDD3] bg-gradient-to-br from-[#FFF1F2] via-white to-[#FFF1F2]/60 p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#64748B]">
              <Link href="/doctors/dashboard" className="hover:text-[#F43F5E] hover:underline">
                Doctor Portal
              </Link>
              <span>/</span>
              <span className="font-bold text-[#0F172A]">Prescriptions</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
              Prescription Workspace
            </h1>
            <p className="max-w-2xl text-sm text-[#64748B]">
              Create structured clinical notes, medications, and follow-up instructions for eligible consultations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSection("create")}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold transition ${
                section === "create"
                  ? "bg-[#F43F5E] text-white shadow-xs"
                  : "border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#FECDD3]"
              }`}
            >
              <Plus className="h-4 w-4" />
              <span>Create New Prescription</span>
            </button>
            <button
              type="button"
              onClick={() => setSection("saved")}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold transition ${
                section === "saved"
                  ? "bg-[#F43F5E] text-white shadow-xs"
                  : "border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#FECDD3]"
              }`}
            >
              <ClipboardList className="h-4 w-4" />
              <span>View Saved Prescriptions ({savedData.stats.totalSaved})</span>
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
          <p>
            <strong>Clinical Safety Notice:</strong> Saved notes are marked{" "}
            <strong>TEST / NOT FOR CLINICAL USE</strong>, are not digitally signed prescriptions, and cannot be
            silently overwritten once saved.
          </p>
        </div>
      </header>

      {/* Summary Cards */}
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E2E8F0] border-t-4 border-t-[#F43F5E] bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">Total Saved Prescriptions</p>
          <p className="mt-1 text-2xl font-black text-[#0F172A]">{savedData.stats.totalSaved}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] border-t-4 border-t-[#059669] bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">Created Today</p>
          <p className="mt-1 text-2xl font-black text-[#0F172A]">{savedData.stats.createdToday}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] border-t-4 border-t-[#0F172A] bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">Created This Month</p>
          <p className="mt-1 text-2xl font-black text-[#0F172A]">{savedData.stats.createdThisMonth}</p>
        </div>
      </section>

      {/* Create Section */}
      {section === "create" ? (
        !approved ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            Your doctor profile must be approved before creating prescriptions.
          </div>
        ) : eligibleAppointments.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center space-y-2">
            <FileText className="mx-auto h-9 w-9 text-[#F43F5E]" />
            <h2 className="text-base font-bold text-[#0F172A]">No eligible appointments without a prescription</h2>
            <p className="text-xs text-[#64748B]">
              Prescriptions can be created for confirmed, in-progress, or completed appointments that do not yet have a saved note.
            </p>
            <button
              type="button"
              onClick={() => setSection("saved")}
              className="mt-2 inline-flex rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white"
            >
              View Saved Prescriptions
            </button>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr] lg:items-start">
            {/* Form Column */}
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                void savePrescription();
              }}
              className="space-y-5 rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6"
            >
              {errors.form ? (
                <div role="alert" className="rounded-xl border border-rose-200 bg-[#FFF1F2] p-3 text-xs font-semibold text-[#DC2626]">
                  {errors.form}
                </div>
              ) : null}

              {/* Section 01: Patient & Appointment */}
              <div className="space-y-3 border-b border-slate-100 pb-5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#F43F5E]">
                  Section 01 — Patient &amp; Appointment
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <label className="relative flex items-center">
                    <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#64748B]" />
                    <input
                      type="search"
                      value={apptSearch}
                      onChange={(e) => setApptSearch(e.target.value)}
                      placeholder="Filter eligible appointments…"
                      aria-label="Search eligible appointments"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-8 pr-3 text-xs"
                    />
                  </label>
                  <select
                    ref={bookingSelectRef}
                    value={bookingId}
                    aria-label="Select appointment"
                    onChange={(e) => {
                      setBookingId(e.target.value);
                      setErrors((prev) => ({ ...prev, bookingId: undefined }));
                    }}
                    className={`rounded-xl border bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] ${
                      errors.bookingId ? "border-[#DC2626]" : "border-[#E2E8F0]"
                    }`}
                  >
                    {filteredAppointments.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.memberName} · {formatDate(item.startsAt)} · {item.id.slice(0, 8)}
                      </option>
                    ))}
                  </select>
                </div>
                {errors.bookingId ? <p className="text-xs font-medium text-[#DC2626]">{errors.bookingId}</p> : null}

                {selectedAppt ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECDD3] bg-[#FFF1F2]/50 p-3.5 text-xs">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#0F172A] text-xs font-bold text-white">
                        {initials(selectedAppt.memberName)}
                      </span>
                      <div>
                        <p className="font-bold text-[#0F172A]">{selectedAppt.memberName}</p>
                        <p className="font-mono text-[11px] text-[#64748B]">Ref: {selectedAppt.id}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-[#0F172A]">{formatDateTime(selectedAppt.startsAt)}</p>
                      <p className="text-[11px] font-semibold text-[#E11D48]">
                        {humanMode(selectedAppt.mode)} · {selectedAppt.status}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Section 02: Clinical Notes */}
              <div className="space-y-2 border-b border-slate-100 pb-5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#F43F5E]">
                    Section 02 — Clinical Notes &amp; Instructions
                  </p>
                  <span className="text-[11px] text-[#64748B]">{notes.length} chars</span>
                </div>
                <textarea
                  ref={notesRef}
                  rows={4}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    setErrors((prev) => ({ ...prev, notes: undefined }));
                  }}
                  placeholder="Enter patient-facing clinical observations, diagnosis summary, and care guidance…"
                  className={`w-full rounded-xl border p-3 text-xs text-[#0F172A] focus:outline-none ${
                    errors.notes ? "border-[#DC2626]" : "border-[#E2E8F0] focus:border-[#F43F5E]"
                  }`}
                />
                <p className="text-[11px] text-[#64748B]">Write only information intended for the patient to read.</p>
                {errors.notes ? <p className="text-xs font-medium text-[#DC2626]">{errors.notes}</p> : null}
              </div>

              {/* Section 03: Medication Details */}
              <div className="space-y-3 border-b border-slate-100 pb-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#F43F5E]">
                    Section 03 — Medication Details
                  </p>
                  <button
                    type="button"
                    onClick={() => setMedicines((rows) => [...rows, emptyMedicine()])}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-1.5 text-xs font-bold text-[#E11D48] hover:bg-[#FFE4E6]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Medication</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {medicines.map((med, idx) => {
                    const medErr = errors.medicines?.[idx];
                    return (
                      <div key={idx} className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-[#0F172A]">Medication #{idx + 1}</span>
                          {medicines.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => setMedicines((rows) => rows.filter((_, i) => i !== idx))}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Remove Medication</span>
                            </button>
                          ) : null}
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="grid gap-1 text-[11px] font-semibold text-[#334155]">
                            Medicine Name *
                            <input
                              value={med.name}
                              onChange={(e) => updateMed(idx, "name", e.target.value)}
                              placeholder="e.g. Paracetamol 500mg"
                              className={`rounded-xl border bg-white px-3 py-2 text-xs ${
                                medErr?.name ? "border-[#DC2626]" : "border-[#E2E8F0]"
                              }`}
                            />
                            {medErr?.name ? <span className="text-[#DC2626]">{medErr.name}</span> : null}
                          </label>
                          <label className="grid gap-1 text-[11px] font-semibold text-[#334155]">
                            Dosage *
                            <input
                              value={med.dose}
                              onChange={(e) => updateMed(idx, "dose", e.target.value)}
                              placeholder="e.g. 1 tablet"
                              className={`rounded-xl border bg-white px-3 py-2 text-xs ${
                                medErr?.dose ? "border-[#DC2626]" : "border-[#E2E8F0]"
                              }`}
                            />
                            {medErr?.dose ? <span className="text-[#DC2626]">{medErr.dose}</span> : null}
                          </label>
                          <label className="grid gap-1 text-[11px] font-semibold text-[#334155]">
                            Frequency *
                            <input
                              value={med.frequency}
                              onChange={(e) => updateMed(idx, "frequency", e.target.value)}
                              placeholder="e.g. Twice daily after meals"
                              className={`rounded-xl border bg-white px-3 py-2 text-xs ${
                                medErr?.frequency ? "border-[#DC2626]" : "border-[#E2E8F0]"
                              }`}
                            />
                            {medErr?.frequency ? <span className="text-[#DC2626]">{medErr.frequency}</span> : null}
                          </label>
                          <label className="grid gap-1 text-[11px] font-semibold text-[#334155]">
                            Duration *
                            <input
                              value={med.duration}
                              onChange={(e) => updateMed(idx, "duration", e.target.value)}
                              placeholder="e.g. 5 days"
                              className={`rounded-xl border bg-white px-3 py-2 text-xs ${
                                medErr?.duration ? "border-[#DC2626]" : "border-[#E2E8F0]"
                              }`}
                            />
                            {medErr?.duration ? <span className="text-[#DC2626]">{medErr.duration}</span> : null}
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Section 04: Follow-Up Instructions */}
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#F43F5E]">
                  Section 04 — Follow-Up Instructions
                </p>
                <input
                  value={followUp}
                  onChange={(e) => setFollowUp(e.target.value)}
                  placeholder="e.g. Review in 7 days or if symptoms persist"
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
                />
                <p className="text-[11px] text-[#64748B]">Optional guidance for next review or warning signs.</p>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-xs font-bold text-white shadow-xs transition hover:bg-[#E11D48] disabled:opacity-60"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  <span>{saving ? "Saving Prescription…" : "Save Prescription"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePreviewOpen(true)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-bold text-[#0F172A] lg:hidden"
                >
                  <Eye className="h-4 w-4 text-[#F43F5E]" />
                  <span>Preview Prescription</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={resetForm}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                >
                  Reset Form
                </button>
              </div>
            </form>

            {/* Desktop Sticky Preview Column (40%) */}
            <div className="hidden lg:block lg:sticky lg:top-20">{previewCard}</div>
          </div>
        )
      ) : (
        /* Saved Prescriptions Section */
        <div className="space-y-4">
          <form
            className="grid gap-2.5 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              void fetchSaved({ page: 1 });
            }}
          >
            <label className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#64748B]" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search patient or reference…"
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-8 pr-3 text-xs"
              />
            </label>
            <input
              type="date"
              aria-label="From date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
            />
            <input
              type="date"
              aria-label="To date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
            />
            <select
              aria-label="Consultation mode"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium"
            >
              <option value="ALL">All Modes</option>
              <option value="IN_PERSON">In-Person</option>
              <option value="VIDEO">Video</option>
              <option value="AUDIO">Audio</option>
              <option value="CHAT">Chat</option>
              <option value="ONLINE">Online</option>
            </select>
            <select
              aria-label="Sort order"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
            <div className="flex items-center gap-2">
              <button type="submit" className="rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white">
                Apply
              </button>
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setFrom("");
                  setTo("");
                  setMode("ALL");
                  setSort("newest");
                  setPage(1);
                  void fetchSaved({ q: "", from: "", to: "", mode: "ALL", sort: "newest", page: 1 });
                }}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#334155]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void fetchSaved()}
                aria-label="Refresh prescriptions"
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#334155]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingSaved ? "animate-spin text-[#F43F5E]" : ""}`} />
              </button>
            </div>
          </form>

          {savedData.items.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
              <FileText className="mx-auto h-9 w-9 text-[#F43F5E]" />
              <p className="mt-2 text-sm font-bold text-[#0F172A]">No saved prescriptions found</p>
              <p className="mt-1 text-xs text-[#64748B]">Create a prescription or adjust your filters.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    <tr>
                      <th className="px-4 py-3">Prescription Ref</th>
                      <th className="px-4 py-3">Patient</th>
                      <th className="px-4 py-3">Appointment Date</th>
                      <th className="px-4 py-3">Created Date</th>
                      <th className="px-4 py-3">Medications</th>
                      <th className="px-4 py-3">Document Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {savedData.items.map((item) => (
                      <tr key={item.id} className="hover:bg-[#FFF1F2]/30">
                        <td className="px-4 py-3 font-mono font-semibold text-[#0F172A]">{item.id.slice(0, 10)}</td>
                        <td className="px-4 py-3 font-bold text-[#0F172A]">{item.booking.member.name}</td>
                        <td className="px-4 py-3 text-[#334155]">{formatDate(item.booking.startsAt)}</td>
                        <td className="px-4 py-3 text-[#64748B]">{formatDateTime(item.createdAt)}</td>
                        <td className="px-4 py-3 font-semibold text-[#0F172A]">{item.medicationCount}</td>
                        <td className="px-4 py-3">
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                            TEST / UNSIGNED
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={`/doctors/prescriptions/${item.bookingId}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#FFF1F2] px-3 py-1.5 font-bold text-[#E11D48] hover:bg-[#FFE4E6]"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>View Prescription</span>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <PaginationControls
                page={savedData.page}
                pageSize={savedData.pageSize}
                total={savedData.total}
                pageCount={savedData.pageCount}
                itemLabel="prescriptions"
                loading={loadingSaved}
                onPageChange={(p) => {
                  setPage(p);
                  void fetchSaved({ page: p });
                }}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                  void fetchSaved({ pageSize: size, page: 1 });
                }}
              />
            </>
          )}
        </div>
      )}

      {/* Mobile Preview Modal */}
      {mobilePreviewOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs lg:hidden"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#0F172A]">Prescription Preview</h2>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setMobilePreviewOpen(false)}
                className="rounded-lg p-1.5 text-[#64748B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {previewCard}
          </div>
        </div>
      ) : null}

      {/* Success Popup */}
      {successModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rx-saved-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div className="w-full max-w-sm rounded-3xl border border-emerald-200 bg-white p-6 text-center shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5]">
              <CheckCircle2 className="h-8 w-8 text-[#059669]" />
            </div>
            <h2 id="rx-saved-title" className="mt-4 text-lg font-extrabold text-[#0F172A]">
              Prescription saved successfully.
            </h2>
            <p className="mt-1.5 text-xs text-[#64748B]">
              The clinical note has been recorded and is now accessible in Saved Prescriptions.
            </p>
            <div className="mt-5 grid gap-2">
              <button
                type="button"
                onClick={() => {
                  setSuccessModal(false);
                  setSection("saved");
                }}
                className="min-h-[42px] w-full rounded-xl bg-[#059669] px-4 text-xs font-bold text-white hover:bg-[#047857]"
              >
                View Saved Prescriptions
              </button>
              <button
                type="button"
                onClick={() => setSuccessModal(false)}
                className="min-h-[40px] w-full rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0F172A]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
