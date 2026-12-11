"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  Eye,
  FileCheck2,
  FileText,
  MapPin,
  MessageSquare,
  QrCode,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { AGE_GROUPS, GRADING_CRITERIA, MARTIAL_DISCIPLINES, SKILL_LEVELS, WEEKDAYS, ranksFor } from "@/lib/martial-arts";
import { formatPaise } from "@/lib/money";

function makeAutoSessionCode() {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const bytes = new Uint8Array(4);
    crypto.getRandomValues(bytes);
    return `MA-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
  }
  return `MA-${Math.random().toString(16).slice(2, 10).toUpperCase()}`;
}

type Batch = {
  id: string;
  name: string;
  discipline: string;
  instructorId: string | null;
  instructorName: string;
  days: string[];
  startTime: string;
  endTime: string;
  capacity: number;
  held: number;
  seatsRemaining: number;
  skillLevel: string;
  ageGroup: string;
  trainingMode: string;
  monthlyFeeMinor: number;
  admissionFeeMinor: number;
  location: string | null;
  freeTrial: boolean;
  status: string;
  startDate?: string | null;
  meetingLink?: string | null;
  sessionCode?: string | null;
};

type Instructor = {
  id: string;
  name: string;
  designation: string;
  specialization: string | null;
  phone: string | null;
  email: string | null;
  experience: string | null;
  active?: boolean;
  batches?: { id?: string; name: string }[];
};

const APP_STATUS_LABELS: Record<string, string> = {
  PENDING_REVIEW: "Pending Review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

const ENROLL_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending",
  PENDING_PAYMENT: "Awaiting Payment",
  CONFIRMED: "Confirmed",
  IN_PROGRESS: "Active",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export function BatchBoard({ disciplines }: { disciplines: string[] }) {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [pending, setPending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [todayStr, setTodayStr] = useState("");
  const [modalQrDataUrl, setModalQrDataUrl] = useState("");
  const [cardQrBatch, setCardQrBatch] = useState<{ batch: Batch; dataUrl: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const blank = {
    id: "",
    discipline: disciplines[0] || "Karate",
    customDiscipline: "",
    name: "",
    instructorId: "",
    days: ["Monday", "Wednesday", "Friday"],
    startTime: "07:00",
    endTime: "08:00",
    monthlyFee: "1500",
    admissionFee: "500",
    capacity: 20,
    location: "",
    skillLevel: "BEGINNER",
    ageGroup: "ADULT_WOMEN",
    trainingMode: "OFFLINE",
    freeTrial: false,
    status: "ACTIVE",
    startDate: "",
    meetingLink: "",
    sessionCode: "",
  };
  const [form, setForm] = useState({ ...blank });

  useEffect(() => {
    let active = true;
    const code = form.sessionCode.trim();
    if (!open || code.length < 6) {
      setModalQrDataUrl("");
      return;
    }
    QRCode.toDataURL(`fdf-ma:${code}`, { margin: 1, width: 180 })
      .then((url) => {
        if (active) setModalQrDataUrl(url);
      })
      .catch(() => {
        if (active) setModalQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [open, form.sessionCode]);

  function copySessionCode(code: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => undefined);
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1800);
  }

  async function openBatchQrModal(batch: Batch) {
    const code = batch.sessionCode || makeAutoSessionCode();
    try {
      const dataUrl = await QRCode.toDataURL(`fdf-ma:${code}`, { margin: 1, width: 280 });
      setCardQrBatch({ batch: { ...batch, sessionCode: code }, dataUrl });
    } catch {
      setError("Could not generate QR preview for this batch.");
    }
  }

  async function load() {
    const [nextBatches, nextInstructors] = await Promise.all([
      api<Batch[]>("/api/martial-arts/centre/batches"),
      api<Instructor[]>("/api/martial-arts/centre/instructors"),
    ]);
    setBatches(nextBatches);
    setInstructors(nextInstructors);
  }
  useEffect(() => {
    setTodayStr(new Date().toISOString().slice(0, 10));
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load batches."));
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setModalError("");
    setStatusMsg("");
    try {
      const wasEdit = Boolean(form.id);
      await api("/api/martial-arts/centre/batches", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          id: form.id || undefined,
          instructorId: form.instructorId || null,
          capacity: Number(form.capacity),
          startDate: form.startDate || null,
        }),
      });
      setForm({ ...blank, discipline: disciplines[0] || "Karate" });
      setOpen(false);
      await load();
      setStatusMsg(wasEdit ? "Batch schedule updated successfully." : "New batch created successfully.");
    } catch (err) {
      if (err instanceof ApiClientError && err.details && Object.keys(err.details).length > 0) {
        setModalError(Object.values(err.details)[0] || err.message);
      } else {
        setModalError(err instanceof ApiClientError || err instanceof Error ? err.message : "Could not save the batch.");
      }
    } finally {
      setPending(false);
    }
  }

  async function changeStatus(id: string, next: string) {
    if (next === "CLOSED" && !confirm("Close this batch? Paid enrollments stay on record and are not refunded automatically.")) return;
    setError("");
    setStatusMsg("");
    try {
      await api(`/api/martial-arts/centre/batches/${id}`, { method: "POST", body: JSON.stringify({ status: next }) });
      setStatusMsg(`Batch updated to ${next.toLowerCase()}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update batch status.");
    }
  }

  async function removeBatch(batch: Batch) {
    if (deletingId) return;
    if (!confirm(`Delete batch "${batch.name}" permanently? This cannot be undone.`)) return;
    setDeletingId(batch.id);
    setError("");
    setStatusMsg("");
    try {
      await api(`/api/martial-arts/centre/batches/${batch.id}`, { method: "DELETE" });
      setStatusMsg(`Batch "${batch.name}" deleted.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete batch.");
    } finally {
      setDeletingId(null);
    }
  }

  const counts = {
    total: batches.length,
    active: batches.filter((batch) => batch.status === "ACTIVE").length,
    upcoming: batches.filter((batch) => batch.status === "UPCOMING").length,
    full: batches.filter((batch) => batch.status === "FULL").length,
    closed: batches.filter((batch) => batch.status === "CLOSED").length,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#0f172a]">Programs & Batches</h1>
          <p className="text-sm text-[#64748b]">Create, edit, publish, set upcoming, or archive training batches.</p>
        </div>
        <button
          className="rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white"
          type="button"
          onClick={() => {
            setModalError("");
            setForm({
              ...blank,
              discipline: disciplines[0] || "Karate",
              sessionCode: makeAutoSessionCode(),
            });
            setOpen(true);
          }}
        >
          Add program / batch
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {Object.entries(counts).map(([key, value]) => (
          <div key={key} className="rounded-2xl border border-[#e2e8f0] bg-white p-3">
            <p className="text-xs uppercase text-[#64748b]">{key}</p>
            <p className="text-xl font-black text-[#0f172a]">{value}</p>
          </div>
        ))}
      </div>
      {error ? (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-3 text-sm font-semibold text-[#e11d48]">
          <AlertCircle className="h-4 w-4 shrink-0" /> <span>{error}</span>
        </div>
      ) : null}
      {statusMsg ? (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> <span>{statusMsg}</span>
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {batches.map((batch) => {
          const fillPct = Math.min(100, Math.round((batch.held / Math.max(1, batch.capacity)) * 100));
          return (
            <article
              key={batch.id}
              className="flex h-full flex-col justify-between rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm transition hover:border-[#fda4af] hover:shadow-md"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-xs font-bold text-[#e11d48]">
                    {batch.discipline}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      batch.status === "ACTIVE"
                        ? "bg-emerald-50 text-emerald-700"
                        : batch.status === "UPCOMING"
                          ? "bg-amber-50 text-amber-800"
                          : batch.status === "FULL"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {batch.status === "ACTIVE"
                      ? "Published / Active"
                      : batch.status === "UPCOMING"
                        ? "Upcoming"
                        : batch.status === "FULL"
                          ? "Full"
                          : "Closed"}
                  </span>
                </div>

                <div className="mt-3">
                  <h2 className="text-lg font-extrabold text-[#0f172a]">{batch.name}</h2>
                  <p className="mt-0.5 text-xs font-semibold text-[#64748b]">
                    {batch.instructorName} · {batch.trainingMode === "ONLINE" ? "Live Virtual" : "Offline Studio"}
                  </p>
                </div>

                <div className="mt-3 space-y-2 rounded-xl border border-[#f1f5f9] bg-[#f8fafc] p-3 text-xs text-[#334155]">
                  <div className="flex items-start gap-2">
                    <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e11d48]" />
                    <span className="font-medium leading-relaxed">{batch.days.join(", ")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#e11d48]" />
                    <span className="font-semibold text-[#0f172a]">
                      {batch.startTime}–{batch.endTime}
                    </span>
                    {batch.startDate ? (
                      <span className="text-[#64748b]">· Starts {batch.startDate}</span>
                    ) : null}
                  </div>
                  {batch.location ? (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#64748b]" />
                      <span className="truncate">{batch.location}</span>
                    </div>
                  ) : null}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">Monthly Fee</p>
                    <p className="text-sm font-black text-[#0f172a]">{formatPaise(batch.monthlyFeeMinor)} monthly</p>
                  </div>
                  <div className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">Admission</p>
                    <p className="text-sm font-black text-[#0f172a]">{formatPaise(batch.admissionFeeMinor)} admission</p>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="flex items-center justify-between text-xs text-[#334155]">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Users className="h-3.5 w-3.5 text-[#64748b]" />
                      {batch.held}/{batch.capacity} seats held
                    </span>
                    {batch.freeTrial ? (
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                        Free trial available
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#ffe4e6]">
                    <div className="h-full rounded-full bg-[#f43f5e] transition-all" style={{ width: `${fillPct}%` }} />
                  </div>
                </div>

                {batch.sessionCode ? (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#fecdd3] bg-[#fff1f2]/60 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#9f1239]">Auto Session Code</p>
                      <p className="truncate font-mono font-bold text-[#0f172a]">{batch.sessionCode}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => copySessionCode(batch.sessionCode || "")}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#e2e8f0] bg-white px-2 py-1 text-[11px] font-bold text-[#0f172a] hover:bg-[#f8fafc]"
                      >
                        {copiedCode === batch.sessionCode ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedCode === batch.sessionCode ? "Copied" : "Copy"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void openBatchQrModal(batch)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0f172a] px-2 py-1 text-[11px] font-bold text-white hover:bg-[#1e293b]"
                      >
                        <QrCode className="h-3 w-3" /> QR
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-[#f1f5f9] pt-3">
                <button
                  className="rounded-lg border border-[#e2e8f0] px-3 py-1.5 text-xs font-semibold hover:bg-[#f8fafc]"
                  type="button"
                  onClick={() => {
                    setModalError("");
                    setForm({
                      ...blank,
                      id: batch.id,
                      discipline: disciplines.includes(batch.discipline) ? batch.discipline : "Other",
                      customDiscipline: disciplines.includes(batch.discipline) ? "" : batch.discipline,
                      name: batch.name,
                      instructorId: batch.instructorId || "",
                      days: batch.days,
                      startTime: batch.startTime,
                      endTime: batch.endTime,
                      monthlyFee: String(batch.monthlyFeeMinor / 100),
                      admissionFee: String(batch.admissionFeeMinor / 100),
                      capacity: batch.capacity,
                      location: batch.location || "",
                      skillLevel: batch.skillLevel,
                      ageGroup: batch.ageGroup,
                      trainingMode: batch.trainingMode,
                      freeTrial: batch.freeTrial,
                      status: batch.status === "CLOSED" ? "ACTIVE" : batch.status,
                      startDate: batch.startDate || "",
                      meetingLink: batch.meetingLink || "",
                      sessionCode: batch.sessionCode || makeAutoSessionCode(),
                    });
                    setOpen(true);
                  }}
                >
                  Edit
                </button>
                {batch.status === "ACTIVE" ? (
                  <button
                    className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
                    type="button"
                    onClick={() => changeStatus(batch.id, "UPCOMING")}
                  >
                    Set Upcoming
                  </button>
                ) : batch.status === "UPCOMING" ? (
                  <button
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700"
                    type="button"
                    onClick={() => changeStatus(batch.id, "ACTIVE")}
                  >
                    Publish Active
                  </button>
                ) : null}
                <button
                  className="rounded-lg border border-[#fecdd3] px-3 py-1.5 text-xs font-semibold text-[#e11d48] hover:bg-[#fff1f2]"
                  type="button"
                  onClick={() => changeStatus(batch.id, batch.status === "CLOSED" ? "ACTIVE" : "CLOSED")}
                >
                  {batch.status === "CLOSED" ? "Reopen" : "Close"}
                </button>
                <button
                  className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                  type="button"
                  disabled={deletingId === batch.id}
                  onClick={() => void removeBatch(batch)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deletingId === batch.id ? "Deleting…" : "Delete"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {open ? (
        <form className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#0f172a]/50 p-4" onSubmit={save}>
          <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-xl">
            <h2 className="text-xl font-bold text-[#0f172a]">{form.id ? "Edit batch" : "New batch"}</h2>
            {modalError ? (
              <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-3 text-xs font-semibold text-[#e11d48]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> <span>{modalError}</span>
              </div>
            ) : null}
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <label className="text-sm font-semibold">Discipline<select className="mt-1 w-full rounded-xl border px-3 py-2" value={form.discipline} onChange={(event) => setForm({ ...form, discipline: event.target.value })}>{(disciplines.length ? disciplines : MARTIAL_DISCIPLINES).map((item) => <option key={item}>{item}</option>)}</select></label>
              {form.discipline === "Other" ? <label className="text-sm font-semibold">Custom discipline<input className="mt-1 w-full rounded-xl border px-3 py-2" value={form.customDiscipline} onChange={(event) => setForm({ ...form, customDiscipline: event.target.value })} /></label> : null}
              <label className="text-sm font-semibold">Batch name<input required className="mt-1 w-full rounded-xl border px-3 py-2" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
              <label className="text-sm font-semibold">Head instructor<select className="mt-1 w-full rounded-xl border px-3 py-2" value={form.instructorId} onChange={(event) => setForm({ ...form, instructorId: event.target.value })}><option value="">Head coach</option>{instructors.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
              <label className="text-sm font-semibold">Start time<input type="time" className="mt-1 w-full rounded-xl border px-3 py-2" value={form.startTime} onChange={(event) => setForm({ ...form, startTime: event.target.value })} /></label>
              <label className="text-sm font-semibold">End time<input type="time" className="mt-1 w-full rounded-xl border px-3 py-2" value={form.endTime} onChange={(event) => setForm({ ...form, endTime: event.target.value })} /></label>
              <label className="text-sm font-semibold">Monthly fee (INR)<input className="mt-1 w-full rounded-xl border px-3 py-2" value={form.monthlyFee} onChange={(event) => setForm({ ...form, monthlyFee: event.target.value })} /></label>
              <label className="text-sm font-semibold">Admission fee (INR)<input className="mt-1 w-full rounded-xl border px-3 py-2" value={form.admissionFee} onChange={(event) => setForm({ ...form, admissionFee: event.target.value })} /></label>
              <label className="text-sm font-semibold">Capacity<input type="number" min={1} max={200} className="mt-1 w-full rounded-xl border px-3 py-2" value={form.capacity} onChange={(event) => setForm({ ...form, capacity: Number(event.target.value) })} /></label>
              <label className="text-sm font-semibold">Batch status<select className="mt-1 w-full rounded-xl border px-3 py-2" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option value="ACTIVE">Published / Active</option><option value="UPCOMING">Upcoming</option><option value="FULL">Full</option></select></label>
              <label className="text-sm font-semibold">Skill<select className="mt-1 w-full rounded-xl border px-3 py-2" value={form.skillLevel} onChange={(event) => setForm({ ...form, skillLevel: event.target.value })}>{SKILL_LEVELS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
              <label className="text-sm font-semibold">Age group<select className="mt-1 w-full rounded-xl border px-3 py-2" value={form.ageGroup} onChange={(event) => setForm({ ...form, ageGroup: event.target.value })}>{AGE_GROUPS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
              <label className="text-sm font-semibold">Mode<select className="mt-1 w-full rounded-xl border px-3 py-2" value={form.trainingMode} onChange={(event) => setForm({ ...form, trainingMode: event.target.value })}><option value="OFFLINE">Offline — At Centre</option><option value="ONLINE">Online — Live Virtual</option></select></label>
              <label className="text-sm font-semibold">Start date<input type="date" min={todayStr || undefined} className="mt-1 w-full rounded-xl border px-3 py-2" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></label>
              <label className="text-sm font-semibold md:col-span-2">{form.trainingMode === "ONLINE" ? "Meeting link" : "Hall / room"}<input className="mt-1 w-full rounded-xl border px-3 py-2" value={form.trainingMode === "ONLINE" ? form.meetingLink : form.location} onChange={(event) => setForm({ ...form, ...(form.trainingMode === "ONLINE" ? { meetingLink: event.target.value } : { location: event.target.value }) })} /></label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {WEEKDAYS.map((day) => (
                <button
                  type="button"
                  key={day}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${form.days.includes(day) ? "bg-[#f43f5e] text-white" : "bg-[#fff1f2] text-[#9f1239]"}`}
                  onClick={() => setForm({ ...form, days: form.days.includes(day) ? form.days.filter((item) => item !== day) : [...form.days, day] })}
                >
                  {day}
                </button>
              ))}
            </div>
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.freeTrial} onChange={(event) => setForm({ ...form, freeTrial: event.target.checked })} /> One free demo session
            </label>

            {/* Auto-Generated Attendance QR Scanner & Session Code */}
            <div className="mt-4 rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-[#e11d48]" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#9f1239]">
                    Auto-Generated Attendance Scanner &amp; Session Code
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, sessionCode: makeAutoSessionCode() })}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#fecdd3] bg-white px-2.5 py-1 text-[11px] font-bold text-[#9f1239] hover:bg-[#fff1f2]"
                >
                  <RefreshCw className="h-3 w-3" /> Regenerate code
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-4">
                {modalQrDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={modalQrDataUrl}
                    alt="Auto Batch Attendance QR"
                    className="h-28 w-28 shrink-0 rounded-xl border border-[#fecdd3] bg-white p-1.5"
                  />
                ) : (
                  <div className="grid h-28 w-28 shrink-0 place-items-center rounded-xl border border-dashed border-[#fecdd3] bg-white text-[11px] text-[#64748b]">
                    Generating QR…
                  </div>
                )}
                <div className="flex-1 space-y-2 text-xs">
                  <label className="block font-bold text-[#0f172a]">
                    Batch Session Check-In Code
                    <div className="mt-1 flex gap-2">
                      <input
                        readOnly
                        value={form.sessionCode}
                        className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 font-mono text-xs font-bold text-[#0f172a]"
                      />
                      <button
                        type="button"
                        onClick={() => copySessionCode(form.sessionCode)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc]"
                      >
                        {copiedCode === form.sessionCode ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedCode === form.sessionCode ? "Copied" : "Copy"}
                      </button>
                    </div>
                  </label>
                  <p className="text-[11px] text-[#64748b]">
                    This scanner &amp; session code stay hidden on the user side until their Razorpay enrollment payment is confirmed.
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-3 text-sm font-semibold text-[#0f172a]">Initial payable: {formatPaise((Number(form.monthlyFee || 0) + Number(form.admissionFee || 0)) * 100)}</p>
            <div className="mt-4 flex gap-2">
              <button disabled={pending} className="rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" type="submit">
                {pending ? "Saving…" : form.id ? "Update batch" : "Save batch"}
              </button>
              <button type="button" className="rounded-xl border px-4 py-2 text-sm" onClick={() => setOpen(false)}>Cancel</button>
            </div>
          </div>
        </form>
      ) : null}

      {cardQrBatch ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/50 p-4 backdrop-blur-xs"
          onClick={() => setCardQrBatch(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-[#e2e8f0] bg-white p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3">
              <h3 className="text-base font-extrabold text-[#0f172a]">Batch Check-In Pass</h3>
              <button
                type="button"
                aria-label="Close QR modal"
                onClick={() => setCardQrBatch(null)}
                className="rounded-lg p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm font-bold text-[#0f172a]">{cardQrBatch.batch.name}</p>
            <p className="text-xs text-[#64748b]">{cardQrBatch.batch.discipline} · {cardQrBatch.batch.startTime}–{cardQrBatch.batch.endTime}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cardQrBatch.dataUrl}
              alt="Batch Attendance QR"
              className="mx-auto my-4 h-48 w-48 rounded-2xl border border-[#e2e8f0] bg-white p-2"
            />
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3 py-2 text-left text-xs">
              <div>
                <p className="text-[10px] font-bold uppercase text-[#9f1239]">Session Code</p>
                <p className="font-mono font-bold text-[#0f172a]">{cardQrBatch.batch.sessionCode}</p>
              </div>
              <button
                type="button"
                onClick={() => copySessionCode(cardQrBatch.batch.sessionCode || "")}
                className="rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1 text-xs font-bold text-[#0f172a]"
              >
                {copiedCode === cardQrBatch.batch.sessionCode ? "Copied" : "Copy"}
              </button>
            </div>
            <a
              href={cardQrBatch.dataUrl}
              download={`batch-qr-${cardQrBatch.batch.id}.png`}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#f43f5e] py-2.5 text-xs font-bold text-white hover:bg-[#e11d48]"
            >
              <Download className="h-3.5 w-3.5" /> Download Batch QR PNG
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const INSTRUCTOR_FIELDS = [
  ["name", "Instructor Name", "Priya Nair"],
  ["designation", "Designation", "Head Instructor"],
  ["experience", "Experience", "8 years coaching women self-defense"],
  ["specialization", "Specialization", "Karate & Krav Maga"],
  ["phone", "Mobile Number", "9876543210"],
  ["email", "Email Address", "coach@example.com"],
] as const;

export function InstructorBoard() {
  const [rows, setRows] = useState<Instructor[]>([]);
  const blankForm = { id: "", name: "", designation: "Instructor", experience: "", specialization: "General Martial Arts", phone: "", email: "" };
  const [form, setForm] = useState(blankForm);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  async function load() {
    setRows(await api<Instructor[]>("/api/martial-arts/centre/instructors"));
  }
  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load instructors."));
  }, []);

  async function submitInstructor(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    setStatusMsg("");
    try {
      const wasEdit = Boolean(form.id);
      await api("/api/martial-arts/centre/instructors", {
        method: "POST",
        body: JSON.stringify({ ...form, id: form.id || undefined }),
      });
      setForm(blankForm);
      await load();
      setStatusMsg(wasEdit ? "Instructor profile updated." : "Instructor added to centre roster.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save instructor details.");
    } finally {
      setPending(false);
    }
  }

  async function handleArchive(id: string) {
    setError("");
    setStatusMsg("");
    try {
      await api(`/api/martial-arts/centre/instructors/${id}`, { method: "POST" });
      setStatusMsg("Instructor archived.");
      if (form.id === id) setForm(blankForm);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not archive instructor.");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-[#0f172a]">Instructor Staff</h1>
        <p className="text-sm text-[#64748b]">Add, update, or archive coaching staff. Instructors assigned to active batches must be reassigned before archiving.</p>
      </div>
      {error ? (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-3 text-sm font-semibold text-[#e11d48]">
          <AlertCircle className="h-4 w-4 shrink-0" /> <span>{error}</span>
        </div>
      ) : null}
      {statusMsg ? (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> <span>{statusMsg}</span>
        </div>
      ) : null}
      <form className="grid gap-3 rounded-2xl border border-[#e2e8f0] bg-white p-4 md:grid-cols-3" onSubmit={submitInstructor}>
        {INSTRUCTOR_FIELDS.map(([key, label, placeholder]) => (
          <label key={key} className="block text-xs font-bold uppercase tracking-wide text-[#334155]">
            {label} {(key === "name" || key === "phone" || key === "email") ? <span className="text-[#e11d48]">*</span> : null}
            <input
              required={key === "name" || key === "phone" || key === "email"}
              placeholder={placeholder}
              className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm font-normal text-[#0f172a]"
              value={form[key]}
              onChange={(event) => setForm({ ...form, [key]: event.target.value })}
            />
          </label>
        ))}
        <div className="flex flex-wrap items-end gap-2 md:col-span-3">
          <button disabled={pending} className="rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" type="submit">
            {pending ? "Saving…" : form.id ? "Update instructor" : "Add instructor"}
          </button>
          {form.id ? (
            <button type="button" onClick={() => setForm(blankForm)} className="rounded-xl border border-[#e2e8f0] px-4 py-2 text-sm font-semibold text-[#334155]">
              Cancel edit
            </button>
          ) : null}
        </div>
      </form>
      <div className="grid gap-3">
        {rows.length === 0 ? (
          <p className="rounded-2xl border border-[#e2e8f0] bg-white p-6 text-sm text-[#64748b]">No instructors added yet.</p>
        ) : (
          rows.map((row) => (
            <article key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2e8f0] bg-white p-4">
              <div>
                <h2 className="font-bold text-[#0f172a]">{row.name}</h2>
                <p className="text-sm text-[#64748b]">{row.designation} · {row.specialization || "General Martial Arts"} · {row.phone || "No phone"} · {row.email || "No email"}</p>
                {row.experience ? <p className="text-xs text-[#64748b]">Experience: {row.experience}</p> : null}
                {row.batches && row.batches.length > 0 ? (
                  <p className="mt-1 text-xs font-semibold text-[#e11d48]">Assigned batches: {row.batches.map((b) => b.name).join(", ")}</p>
                ) : null}
              </div>
              <div className="flex gap-2">
                <button
                  className="rounded-lg border border-[#e2e8f0] px-3 py-1.5 text-xs font-semibold text-[#0f172a]"
                  type="button"
                  onClick={() => {
                    setError("");
                    setForm({
                      id: row.id,
                      name: row.name,
                      designation: row.designation || "Instructor",
                      experience: row.experience || "",
                      specialization: row.specialization || "General Martial Arts",
                      phone: row.phone || "",
                      email: row.email || "",
                    });
                  }}
                >
                  Edit
                </button>
                <button className="rounded-lg border border-[#fecdd3] px-3 py-1.5 text-xs font-semibold text-[#e11d48]" type="button" onClick={() => handleArchive(row.id)}>
                  Archive
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}

export function StudentBoard() {
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Array<{
    id: string;
    reference: string | null;
    member: { name: string; email: string; phone: string | null };
    batchName: string;
    discipline: string;
    proposedStart?: string | null;
    slotTime?: string | null;
    amountMinor?: number;
    trial?: boolean;
    applicationStatus: string;
    enrollmentStatus: string;
    paymentStatus: string;
  }>>([]);
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [quickBusyId, setQuickBusyId] = useState<string | null>(null);
  const queryRef = useRef(q);
  queryRef.current = q;

  const load = useCallback(async (next = tab, query = queryRef.current) => {
    setError("");
    const params = new URLSearchParams({ tab: next });
    if (query.trim()) params.set("q", query.trim());
    setRows(await api(`/api/martial-arts/centre/students?${params.toString()}`));
  }, [tab]);

  useEffect(() => {
    load(tab, queryRef.current).catch((err) => {
      setRows([]);
      setError(err instanceof Error ? err.message : "Could not load students.");
    });
  }, [tab, load]);

  useEffect(() => {
    const refreshSilently = () => {
      load(tab, queryRef.current).catch(() => undefined);
    };
    window.addEventListener("focus", refreshSilently);
    const interval = setInterval(refreshSilently, 20_000);
    let source: EventSource | null = null;
    try {
      source = new EventSource("/api/notifications/stream");
      source.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data || "{}") as { kind?: string; module?: string };
          if (!parsed.module || parsed.module === "MARTIAL_ARTS") {
            refreshSilently();
          }
        } catch {
          refreshSilently();
        }
      };
    } catch {
      source = null;
    }
    return () => {
      window.removeEventListener("focus", refreshSilently);
      clearInterval(interval);
      source?.close();
    };
  }, [tab, load]);

  async function quickApprove(enrollmentId: string) {
    if (quickBusyId) return;
    setQuickBusyId(enrollmentId);
    setError("");
    setActionMsg("");
    try {
      await api(`/api/martial-arts/centre/students/${enrollmentId}`, {
        method: "POST",
        body: JSON.stringify({ decision: "approve", reason: "" }),
      });
      setActionMsg("Slot & enrollment request accepted. Member notified to complete payment.");
      await load(tab, q);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve request.");
    } finally {
      setQuickBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-[#0f172a]">Students & Slot Requests</h1>
        <p className="text-sm text-[#64748b]">Incoming slot & batch requests arrive here in real time. Accept a request so the member can pay via Razorpay.</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[["all", "All"], ["pending", "Pending applications"], ["awaiting", "Awaiting payment"], ["active", "Active students"], ["rejected", "Rejected"]].map(([item, label]) => (
            <button key={item} type="button" className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${tab === item ? "bg-[#f43f5e] text-white" : "border border-[#e2e8f0] bg-white text-[#334155]"}`} onClick={() => setTab(item)}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#64748b]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search student or email" className="rounded-xl border border-[#e2e8f0] bg-white py-1.5 pl-8 pr-3 text-xs" />
          </div>
          <button type="button" onClick={() => load(tab, q)} className="rounded-xl bg-[#0f172a] px-3 py-1.5 text-xs font-bold text-white">Filter</button>
        </div>
      </div>
      {error ? <p role="alert" className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-3 text-sm font-semibold text-[#e11d48]">{error}</p> : null}
      {actionMsg ? <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{actionMsg}</p> : null}
      <div className="overflow-x-auto rounded-2xl border border-[#e2e8f0] bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="bg-[#f8fafc] text-xs uppercase text-[#64748b]">
              <th className="p-3">Student</th>
              <th className="p-3">Batch & Requested Slot</th>
              <th className="p-3">Application</th>
              <th className="p-3">Enrollment</th>
              <th className="p-3">Payment</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td className="p-6 text-[#64748b]" colSpan={6}>No trainees in this view. Slot & enrollment requests appear here after a member requests a batch slot.</td></tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="border-t border-[#e2e8f0]">
                  <td className="p-3"><p className="font-semibold text-[#0f172a]">{row.member.name}</p><p className="text-xs text-[#64748b]">{row.member.email}</p></td>
                  <td className="p-3">
                    <p className="font-semibold text-[#0f172a]">{row.batchName}</p>
                    <p className="text-xs text-[#64748b]">
                      {row.discipline}
                      {row.proposedStart ? ` · Slot ${row.proposedStart}` : ""}
                      {row.slotTime ? ` (${row.slotTime})` : ""}
                    </p>
                  </td>
                  <td className="p-3"><span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-xs font-semibold text-[#9f1239]">{APP_STATUS_LABELS[row.applicationStatus] || row.applicationStatus}</span></td>
                  <td className="p-3"><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-[#0f172a]">{ENROLL_STATUS_LABELS[row.enrollmentStatus] || row.enrollmentStatus}</span></td>
                  <td className="p-3 font-semibold">{row.trial ? "Free Trial" : row.paymentStatus}{typeof row.amountMinor === "number" && !row.trial ? ` (${formatPaise(row.amountMinor)})` : ""}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {row.applicationStatus === "PENDING_REVIEW" ? (
                        <button
                          type="button"
                          disabled={quickBusyId === row.id}
                          onClick={() => quickApprove(row.id)}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {quickBusyId === row.id ? "Accepting…" : "Accept slot"}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="font-bold text-[#e11d48] hover:underline"
                        onClick={async () => {
                          setReason("");
                          setSelected(await api(`/api/martial-arts/centre/students/${row.id}`));
                        }}
                      >
                        Review
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {selected ? <ReviewDrawer data={selected} reason={reason} setReason={setReason} onClose={() => setSelected(null)} onDone={async () => { setSelected(null); await load(); }} /> : null}
    </div>
  );
}

function formatProfileDate(value: unknown) {
  if (!value) return "Not provided";
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toISOString().slice(0, 10);
}

function calcAgeFromDob(value: unknown) {
  if (!value) return null;
  const dob = new Date(String(value));
  if (Number.isNaN(dob.getTime())) return null;
  const diff = Date.now() - dob.getTime();
  const age = Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
  return age >= 0 && age < 120 ? age : null;
}

function ReviewDrawer({ data, reason, setReason, onClose, onDone }: { data: Record<string, unknown>; reason: string; setReason: (value: string) => void; onClose: () => void; onDone: () => Promise<void> }) {
  const id = String(data.id);
  const student = (data.student || {}) as {
    name: string;
    email: string;
    phone: string | null;
    emailVerified?: boolean;
    phoneVerified?: boolean;
    accountStatus?: string;
    memberSince?: string | null;
    dateOfBirth?: string | null;
    gender?: string | null;
    city?: string | null;
    address?: string | null;
    bio?: string | null;
    profileCompleted?: boolean;
    emergencyName?: string | null;
    emergencyPhone?: string | null;
    emergencyRelationship?: string | null;
    emergencyLocation?: string | null;
  };
  const batch = (data.batch || {}) as {
    name?: string;
    discipline?: string;
    trainingMode?: string;
    instructorName?: string;
    days?: string[];
  };
  const goals = (data.goals || {}) as Record<string, string | undefined>;
  const health = (data.health || {}) as Record<string, string | undefined>;
  const beltProgress = (Array.isArray(data.beltProgress) ? data.beltProgress : []) as Array<{
    id: string;
    belt: string;
    notes: string | null;
    awardedAt: string;
  }>;
  const attendance = (data.attendance || null) as { recorded: number; present: number; rate: number | null } | null;
  const age = calcAgeFromDob(student.dateOfBirth);
  const appStatus = String(data.applicationStatus || "");
  const enrollStatus = String(data.enrollmentStatus || "");
  const [busy, setBusy] = useState(false);
  const [drawerError, setDrawerError] = useState("");

  async function act(decision: "approve" | "reject") {
    if (busy) return;
    if (decision === "reject" && reason.trim().length < 3) {
      setDrawerError("Please enter a rejection reason before rejecting this application.");
      return;
    }
    setBusy(true);
    setDrawerError("");
    try {
      await api(`/api/martial-arts/centre/students/${id}`, { method: "POST", body: JSON.stringify({ decision, reason }) });
      await onDone();
    } catch (err) {
      setDrawerError(err instanceof Error ? err.message : "Could not record decision.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0f172a]/40 backdrop-blur-[1px]">
      <aside className="flex h-dvh max-h-dvh w-full max-w-xl flex-col overflow-hidden bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#e2e8f0] bg-[#f8fafc] px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0f172a] text-base font-black text-white">
              {(student.name || "S").slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-black text-[#0f172a]">{student.name}</h2>
                {student.profileCompleted ? (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    Profile Complete
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-[#64748b]">
                {student.email}
                {student.emailVerified ? " ✓" : ""} · {student.phone || "No phone"}
                {student.phoneVerified ? " ✓" : ""}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-bold text-[#e11d48]">
                  {APP_STATUS_LABELS[appStatus] || appStatus}
                </span>
                <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-[11px] font-bold text-[#334155]">
                  {ENROLL_STATUS_LABELS[enrollStatus] || enrollStatus}
                </span>
                {data.reference ? (
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#64748b] ring-1 ring-[#e2e8f0]">
                    Ref: {String(data.reference)}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close student profile drawer"
            className="rounded-xl border border-[#e2e8f0] bg-white p-1.5 text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f172a]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-6 py-5 text-xs">
          {drawerError ? (
            <div role="alert" className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-3 text-xs font-semibold text-[#e11d48]">
              {drawerError}
            </div>
          ) : null}

          {/* 1. Complete Personal Profile */}
          <section className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-[#475569]">Complete Student Profile</h3>
            <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2.5">
              <div>
                <dt className="text-[11px] text-[#64748b]">Full Name</dt>
                <dd className="font-semibold text-[#0f172a]">{student.name}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Gender</dt>
                <dd className="font-semibold text-[#0f172a]">{student.gender || "Not provided"}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Date of Birth / Age</dt>
                <dd className="font-semibold text-[#0f172a]">
                  {student.dateOfBirth
                    ? `${formatProfileDate(student.dateOfBirth)}${age !== null ? ` (${age} yrs)` : ""}`
                    : "Not provided"}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">City</dt>
                <dd className="font-semibold text-[#0f172a]">{student.city || "Not provided"}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[11px] text-[#64748b]">Address</dt>
                <dd className="font-semibold text-[#0f172a]">{student.address || "Not provided"}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Member Since</dt>
                <dd className="font-semibold text-[#0f172a]">{formatProfileDate(student.memberSince)}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Account Status</dt>
                <dd className="font-semibold text-[#0f172a]">{student.accountStatus || "ACTIVE"}</dd>
              </div>
              {student.bio ? (
                <div className="col-span-2">
                  <dt className="text-[11px] text-[#64748b]">Bio / About</dt>
                  <dd className="mt-0.5 rounded-xl border border-[#e2e8f0] bg-white p-2.5 text-[#334155]">{student.bio}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          {/* 2. Emergency Contact */}
          <section className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-[#475569]">Emergency Contact</h3>
            <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
              <div>
                <dt className="text-[11px] text-[#64748b]">Contact Name</dt>
                <dd className="font-semibold text-[#0f172a]">{student.emergencyName || "Not provided"}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Contact Phone</dt>
                <dd className="font-semibold text-[#0f172a]">{student.emergencyPhone || "Not provided"}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Relationship</dt>
                <dd className="font-semibold text-[#0f172a]">{student.emergencyRelationship || "Not provided"}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Location</dt>
                <dd className="font-semibold text-[#0f172a]">{student.emergencyLocation || "Not provided"}</dd>
              </div>
            </dl>
          </section>

          {/* 3. Booking & Batch Details */}
          <section className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-[#475569]">Booking &amp; Batch Details</h3>
            <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
              <div>
                <dt className="text-[11px] text-[#64748b]">Batch</dt>
                <dd className="font-semibold text-[#0f172a]">
                  {batch.name || "—"} ({batch.discipline || "—"})
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Mode &amp; Instructor</dt>
                <dd className="font-semibold text-[#0f172a]">
                  {batch.trainingMode || "OFFLINE"} · {batch.instructorName || "Head coach"}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Proposed Start &amp; Slot</dt>
                <dd className="font-semibold text-[#0f172a]">
                  {formatProfileDate(data.proposedStart)} · {String(data.slotTime || "—")}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Type &amp; Payment</dt>
                <dd className="font-semibold text-[#0f172a]">
                  {data.trial ? "Free Trial" : "Regular"} · {String(data.paymentStatus || "UNPAID")} (
                  {formatPaise(Number(data.amountMinor || 0))})
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Current Belt / Rank</dt>
                <dd className="font-semibold text-[#0f172a]">{String(data.currentRank || "White")}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Seats Remaining</dt>
                <dd className="font-semibold text-[#0f172a]">{String(data.seatsRemaining ?? 0)}</dd>
              </div>
            </dl>
          </section>

          {/* 4. Goals & Background */}
          <section className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-[#475569]">Goals &amp; Background</h3>
            <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
              <div>
                <dt className="text-[11px] text-[#64748b]">Goal</dt>
                <dd className="font-semibold text-[#0f172a]">{goals.goal || "Not provided"}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Prior Experience</dt>
                <dd className="font-semibold text-[#0f172a]">{goals.experience || "No prior experience noted"}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Skill Level</dt>
                <dd className="font-semibold text-[#0f172a]">{goals.skillLevel || "Not specified"}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Motivation</dt>
                <dd className="font-semibold text-[#0f172a]">{goals.motivation || "Not provided"}</dd>
              </div>
            </dl>
          </section>

          {/* 5. Health & Safety Notes */}
          <section className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-[#475569]">Health &amp; Safety Notes</h3>
            <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
              <div>
                <dt className="text-[11px] text-[#64748b]">Medical Conditions</dt>
                <dd className="font-semibold text-[#0f172a]">{health.medical || "None noted"}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748b]">Allergies</dt>
                <dd className="font-semibold text-[#0f172a]">{health.allergies || "None noted"}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[11px] text-[#64748b]">Injury Notes</dt>
                <dd className="font-semibold text-[#0f172a]">{health.injuryNotes || "None noted"}</dd>
              </div>
            </dl>
          </section>

          {/* 6. Attendance & Belt History (when applicable) */}
          {(attendance && attendance.recorded > 0) || beltProgress.length > 0 ? (
            <section className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
              <h3 className="text-[11px] font-bold uppercase tracking-wide text-[#475569]">Training History</h3>
              {attendance && attendance.recorded > 0 ? (
                <p className="mt-2 text-xs text-[#334155]">
                  Attendance: <strong>{attendance.present}/{attendance.recorded}</strong> sessions ({attendance.rate ?? 0}%)
                </p>
              ) : null}
              {beltProgress.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {beltProgress.map((bp) => (
                    <span key={bp.id} className="rounded-full border border-[#e2e8f0] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0f172a]">
                      {bp.belt} Belt ({formatProfileDate(bp.awardedAt)})
                    </span>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>

        {/* Sticky Decision Footer */}
        <div className="shrink-0 border-t border-[#e2e8f0] bg-[#f8fafc] px-6 py-4">
          <p className="text-xs text-[#475569]">
            Payment is collected only after approval. Seats remaining: <strong>{String(data.seatsRemaining)}</strong>
          </p>
          <textarea
            className="mt-2 w-full rounded-xl border border-[#e2e8f0] bg-white p-2.5 text-sm"
            rows={2}
            placeholder="Decision reason (required when rejecting)"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={busy} className="rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#e11d48] disabled:opacity-60" type="button" onClick={() => act("approve")}>
              Approve
            </button>
            <button disabled={busy} className="rounded-xl border border-[#fecdd3] bg-white px-4 py-2 text-sm font-semibold text-[#e11d48] hover:bg-[#fff1f2] disabled:opacity-60" type="button" onClick={() => act("reject")}>
              Reject
            </button>
            <button disabled={busy} className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-sm font-semibold text-[#334155] hover:bg-[#f1f5f9]" type="button" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

type BatchOverviewData = {
  today: string;
  batchPassToken: string | null;
  batch: Batch;
  suggestedDates: string[];
  bookedStudents: Array<{
    enrollmentId: string;
    memberId: string;
    name: string;
    email: string;
    phone: string | null;
    reference: string | null;
    applicationStatus: string;
    enrollmentStatus: string;
    paymentStatus: string;
    trial: boolean;
    proposedStart: string | null;
    slotTime: string;
    eligibleForAttendance: boolean;
    totalMarks: number;
    presentCount: number;
    rate: number | null;
    todayMark: { occurrenceDate: string; status: string; method: string; notes: string | null } | null;
    recentMarks: Array<{ id: string; occurrenceDate: string; status: string; method: string; notes: string | null }>;
  }>;
};

export function AttendanceBoard({ batches }: { batches: { id: string; name: string }[] }) {
  const [batchId, setBatchId] = useState(batches[0]?.id || "");
  const [date, setDate] = useState("");
  const [todayStr, setTodayStr] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [overview, setOverview] = useState<BatchOverviewData | null>(null);
  const [showRosterPanel, setShowRosterPanel] = useState(false);
  const [roster, setRoster] = useState<{
    batchPassToken?: string | null;
    trainees: { enrollmentId: string; name: string; email?: string; rate: number | null; status: string; method?: string | null; notes: string }[];
  } | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // Code & QR modal state
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [allBatches, setAllBatches] = useState<Batch[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [selectedQrBatch, setSelectedQrBatch] = useState<Batch | null>(null);
  const [selectedQrUrl, setSelectedQrUrl] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [minutes, setMinutes] = useState(15);
  const [liveQr, setLiveQr] = useState<{ id: string; dataUrl: string; token: string; expiresAt: string; batchName: string } | null>(null);

  const batchRef = useRef(batchId);
  const dateRef = useRef(date);
  const showRosterRef = useRef(showRosterPanel);
  batchRef.current = batchId;
  dateRef.current = date;
  showRosterRef.current = showRosterPanel;

  useEffect(() => {
    const t = new Date().toISOString().slice(0, 10);
    setTodayStr(t);
    setDate(t);
  }, []);

  const loadOverview = useCallback(async (targetBatch = batchRef.current) => {
    if (!targetBatch) return;
    try {
      const data = await api<BatchOverviewData>(
        `/api/martial-arts/centre/attendance/overview?batchId=${targetBatch}`,
      );
      setOverview(data);
    } catch {
      setOverview(null);
    }
  }, []);

  const loadRosterData = useCallback(async (targetBatch = batchRef.current, targetDate = dateRef.current, silent = false) => {
    if (!targetBatch || !targetDate) return;
    if (!silent) {
      setError("");
      setStatusMsg("");
    }
    try {
      const next = await api<NonNullable<typeof roster>>(
        `/api/martial-arts/centre/attendance?batchId=${targetBatch}&date=${targetDate}`,
      );
      setRoster(next);
      if (!silent) setError("");
    } catch (err) {
      if (!silent) {
        setRoster(null);
        setError(err instanceof Error ? err.message : "Could not load roster.");
      }
    }
  }, []);

  async function handleLoadRoster(overrideDate?: string) {
    const targetDate = overrideDate || date;
    setShowRosterPanel(true);
    await Promise.all([loadOverview(batchId), loadRosterData(batchId, targetDate, false)]);
  }

  useEffect(() => {
    if (batchId) {
      void loadOverview(batchId);
    }
  }, [batchId, loadOverview]);

  useEffect(() => {
    if (showRosterPanel && batchId && date) {
      void loadRosterData(batchId, date, true);
    }
  }, [showRosterPanel, batchId, date, loadRosterData]);

  useEffect(() => {
    const syncLive = () => {
      if (batchRef.current) {
        void loadOverview(batchRef.current);
      }
      if (showRosterRef.current && batchRef.current && dateRef.current) {
        void loadRosterData(batchRef.current, dateRef.current, true);
      }
    };
    window.addEventListener("focus", syncLive);
    const interval = setInterval(syncLive, 20_000);
    let source: EventSource | null = null;
    try {
      source = new EventSource("/api/notifications/stream");
      source.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data || "{}") as { kind?: string; module?: string };
          if (!parsed.module || parsed.module === "MARTIAL_ARTS" || parsed.kind === "attendance") {
            syncLive();
          }
        } catch {
          syncLive();
        }
      };
    } catch {
      source = null;
    }
    return () => {
      window.removeEventListener("focus", syncLive);
      clearInterval(interval);
      source?.close();
    };
  }, [loadOverview, loadRosterData]);

  useEffect(() => {
    let active = true;
    const token = selectedQrBatch?.sessionCode || "";
    if (!qrModalOpen || !token) {
      setSelectedQrUrl("");
      return;
    }
    QRCode.toDataURL(`fdf-ma:${token}`, { margin: 1, width: 220 })
      .then((url) => {
        if (active) setSelectedQrUrl(url);
      })
      .catch(() => {
        if (active) setSelectedQrUrl("");
      });
    return () => {
      active = false;
    };
  }, [qrModalOpen, selectedQrBatch]);

  async function openCodeAndQrModal() {
    setQrModalOpen(true);
    setSelectedQrBatch(null);
    setLiveQr(null);
    setLoadingBatches(true);
    try {
      const list = await api<Batch[]>("/api/martial-arts/centre/batches");
      setAllBatches(list);
      const current = list.find((b) => b.id === batchId) || null;
      if (current) setSelectedQrBatch(current);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load batches for QR.");
    } finally {
      setLoadingBatches(false);
    }
  }

  async function markStudentAttendance(enrollmentId: string, studentName: string, status: "PRESENT" | "ABSENT") {
    const targetDate = date || todayStr || new Date().toISOString().slice(0, 10);
    setMarkingId(enrollmentId);
    setError("");
    setStatusMsg("");
    try {
      const updated = await api<NonNullable<typeof roster>>("/api/martial-arts/centre/attendance", {
        method: "POST",
        body: JSON.stringify({
          batchId,
          date: targetDate,
          marks: [{ enrollmentId, status }],
        }),
      });
      setRoster(updated);
      await loadOverview(batchId);
      setStatusMsg(`Marked ${studentName} as ${status === "PRESENT" ? "Present (P)" : "Absent (A)"} for ${targetDate}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update attendance.");
    } finally {
      setMarkingId(null);
    }
  }

  async function saveRosterNotes() {
    if (!roster || saving) return;
    setSaving(true);
    setError("");
    setStatusMsg("");
    try {
      const updated = await api<typeof roster>("/api/martial-arts/centre/attendance", {
        method: "POST",
        body: JSON.stringify({
          batchId,
          date,
          marks: roster.trainees
            .filter((item) => item.status === "PRESENT" || item.status === "ABSENT")
            .map((item) => ({ enrollmentId: item.enrollmentId, status: item.status, notes: item.notes })),
        }),
      });
      setRoster(updated);
      await loadOverview(batchId);
      setStatusMsg("Roster details saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save roster.");
    } finally {
      setSaving(false);
    }
  }

  async function generateLiveQr(targetBatchId: string) {
    setError("");
    try {
      const next = await api<NonNullable<typeof liveQr>>("/api/martial-arts/centre/qr", {
        method: "POST",
        body: JSON.stringify({ batchId: targetBatchId, minutes }),
      });
      setLiveQr(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate live QR.");
    }
  }

  async function closeLiveQr() {
    if (!liveQr) return;
    try {
      await api("/api/martial-arts/centre/qr/end", { method: "POST", body: JSON.stringify({ sessionId: liveQr.id }) });
      setLiveQr(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not close live QR.");
    }
  }

  const activeFilter = (searchQuery || searchInput).trim().toLowerCase();
  const bookedStudents = (overview?.bookedStudents || []).filter((st) =>
    activeFilter
      ? st.name.toLowerCase().includes(activeFilter) || st.email.toLowerCase().includes(activeFilter)
      : true,
  );
  const selfMarkedHistory = (overview?.bookedStudents || [])
    .flatMap((st) =>
      st.recentMarks
        .filter((m) => (activeFilter ? st.name.toLowerCase().includes(activeFilter) || st.email.toLowerCase().includes(activeFilter) : true))
        .map((m) => ({
          id: m.id,
          enrollmentId: st.enrollmentId,
          studentName: st.name,
          studentEmail: st.email,
          occurrenceDate: m.occurrenceDate,
          status: m.status,
          method: m.method,
          notes: m.notes,
        })),
    )
    .sort((a, b) => b.occurrenceDate.localeCompare(a.occurrenceDate));

  function getStatusForSelectedDate(st: BatchOverviewData["bookedStudents"][number]): string {
    const targetDate = date || todayStr;
    const fromRoster = roster?.trainees.find((t) => t.enrollmentId === st.enrollmentId);
    if (fromRoster?.status) return fromRoster.status;
    if (st.todayMark && st.todayMark.occurrenceDate === targetDate) return st.todayMark.status;
    const fromRecent = st.recentMarks.find((m) => m.occurrenceDate === targetDate);
    return fromRecent?.status || "";
  }

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-[#64748b]">
          <span>Martial Arts Centre</span>
          <span>/</span>
          <span className="font-bold text-[#e11d48]">Attendance &amp; Desk Roster</span>
        </div>
        <h1 className="text-2xl font-black text-[#0f172a]">Attendance Verification &amp; Desk Roster</h1>
        <p className="mt-0.5 text-xs text-[#64748b]">
          Select a training batch to view booked students, mark P/A attendance, load self check-ins, or open batch QR codes.
        </p>
      </div>

      {/* Batch select stays FIRST <select> on page */}
      <div className="grid gap-3 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-3">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
            Select Training Batch
          </label>
          <select
            className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-semibold text-[#0f172a]"
            value={batchId}
            onChange={(event) => {
              setError("");
              setStatusMsg("");
              setRoster(null);
              setShowRosterPanel(false);
              setBatchId(event.target.value);
            }}
          >
            {batches.map((batch) => (
              <option key={batch.id} value={batch.id}>{batch.name}</option>
            ))}
          </select>
        </div>

        <form
          className="flex gap-2 lg:col-span-4"
          onSubmit={(e) => {
            e.preventDefault();
            setSearchQuery(searchInput.trim());
          }}
        >
          <div className="flex-1">
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Search Student
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94a3b8]" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setSearchQuery(e.target.value.trim());
                }}
                placeholder="Search student name…"
                className="w-full rounded-xl border border-[#e2e8f0] bg-white py-2 pl-8 pr-3 text-xs text-[#0f172a] outline-none focus:border-[#e11d48]"
              />
            </div>
          </div>
          <button
            type="submit"
            className="self-end rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#f1f5f9]"
          >
            Search
          </button>
        </form>

        <div className="lg:col-span-2">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
            Attendance Date
          </label>
          <input
            type="date"
            max={todayStr || undefined}
            className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-semibold text-[#0f172a]"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>

        <div className="flex flex-wrap gap-2 lg:col-span-3 lg:justify-end">
          <button
            className="rounded-xl bg-[#0f172a] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e293b]"
            type="button"
            onClick={() => void handleLoadRoster()}
          >
            Load Roster
          </button>
          <button
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#e11d48] px-4 py-2 text-xs font-bold text-white hover:bg-[#be123c]"
            type="button"
            onClick={() => void openCodeAndQrModal()}
          >
            <QrCode className="h-3.5 w-3.5" />
            Code &amp; QR
          </button>
        </div>
      </div>

      {error ? (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-3 text-sm font-semibold text-[#e11d48]">
          <AlertCircle className="h-4 w-4 shrink-0" /> <span>{error}</span>
        </div>
      ) : null}
      {statusMsg ? (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> <span>{statusMsg}</span>
        </div>
      ) : null}

      {/* Main Clean Booked Students Table */}
      {overview ? (
        <section className="overflow-hidden rounded-3xl border border-[#e2e8f0] bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f1f5f9] bg-[#f8fafc]/70 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-extrabold text-[#0f172a]">
                Booked Students — {overview.batch.name}
              </h2>
              <p className="text-[11px] text-[#64748b]">
                {overview.batch.days.join(", ")} · {overview.batch.startTime}–{overview.batch.endTime} ·{" "}
                {bookedStudents.length} student{bookedStudents.length === 1 ? "" : "s"} shown
              </p>
            </div>
            <span className="rounded-full bg-[#fff1f2] px-2.5 py-1 text-[11px] font-bold text-[#e11d48]">
              Date: {date || todayStr}
            </span>
          </div>

          {bookedStudents.length === 0 ? (
            <p className="p-6 text-center text-xs text-[#64748b]">
              {activeFilter
                ? "No booked student matches your search."
                : "No students have booked this batch yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] uppercase text-[#64748b]">
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Booked Slot</th>
                    <th className="px-4 py-3">Booking Status</th>
                    <th className="px-4 py-3">Attendance Rate</th>
                    <th className="px-4 py-3">Mark Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {bookedStudents.map((st) => {
                    const currentStatus = getStatusForSelectedDate(st);
                    const isBusy = markingId === st.enrollmentId;
                    return (
                      <tr key={st.enrollmentId} className="hover:bg-[#f8fafc]/60">
                        <td className="px-4 py-3">
                          <p className="font-bold text-[#0f172a]">{st.name}</p>
                          <p className="text-[11px] text-[#64748b]">{st.email}</p>
                        </td>
                        <td className="px-4 py-3 text-[#334155]">
                          {st.proposedStart ? `${st.proposedStart} · ` : ""}
                          {st.slotTime}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                st.eligibleForAttendance
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-800"
                              }`}
                            >
                              {ENROLL_STATUS_LABELS[st.enrollmentStatus] || st.enrollmentStatus}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#334155]">
                              {st.trial ? "Free Trial" : st.paymentStatus}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-bold text-[#0f172a]">
                          {st.rate === null ? "No marks yet" : `${st.rate}% (${st.presentCount}/${st.totalMarks})`}
                        </td>
                        <td className="px-4 py-3">
                          {st.eligibleForAttendance ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                title="Mark Present"
                                onClick={() => void markStudentAttendance(st.enrollmentId, st.name, "PRESENT")}
                                className={`h-8 w-8 rounded-lg border text-xs font-black transition disabled:opacity-50 ${
                                  currentStatus === "PRESENT"
                                    ? "border-[#059669] bg-[#059669] text-white shadow-xs"
                                    : "border-[#cbd5e1] bg-white text-[#0f172a] hover:border-[#059669] hover:text-[#059669]"
                                }`}
                              >
                                P
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                title="Mark Absent"
                                onClick={() => void markStudentAttendance(st.enrollmentId, st.name, "ABSENT")}
                                className={`h-8 w-8 rounded-lg border text-xs font-black transition disabled:opacity-50 ${
                                  currentStatus === "ABSENT"
                                    ? "border-[#e11d48] bg-[#e11d48] text-white shadow-xs"
                                    : "border-[#cbd5e1] bg-white text-[#0f172a] hover:border-[#e11d48] hover:text-[#e11d48]"
                                }`}
                              >
                                A
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] font-semibold text-[#94a3b8]">Awaiting confirmation</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {/* Hidden until trainer clicks Load Roster: shows stored user self-marked attendance & date roster */}
      {showRosterPanel ? (
        <section className="overflow-hidden rounded-3xl border border-[#e2e8f0] bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f1f5f9] bg-[#f8fafc] px-5 py-3.5">
            <div>
              <h2 className="text-sm font-extrabold text-[#0f172a]">
                Loaded Roster &amp; Student Self-Attendance ({date || todayStr})
              </h2>
              <p className="text-[11px] text-[#64748b]">
                Stored student QR self check-ins and recorded desk attendance for this batch.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {roster ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveRosterNotes()}
                  className="rounded-xl bg-[#e11d48] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#be123c] disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save notes"}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setShowRosterPanel(false)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-bold text-[#475569] hover:bg-[#f1f5f9]"
              >
                <X className="h-3.5 w-3.5" /> Close
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#f1f5f9]">
            <div className="p-5">
              <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#64748b]">
                Stored User Self Check-Ins &amp; Recent Marks
              </h3>
              {selfMarkedHistory.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-4 text-center text-xs text-[#64748b]">
                  No self-attendance or desk marks stored for this batch yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] uppercase text-[#64748b]">
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Student</th>
                        <th className="px-3 py-2">Marked Via</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f5f9]">
                      {selfMarkedHistory.map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-2.5 font-semibold text-[#0f172a]">{item.occurrenceDate}</td>
                          <td className="px-3 py-2.5">
                            <span className="font-bold text-[#0f172a]">{item.studentName}</span>
                            <span className="ml-2 text-[11px] text-[#64748b]">{item.studentEmail}</span>
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                item.method === "QR" ? "bg-[#fff1f2] text-[#e11d48]" : "bg-slate-100 text-[#334155]"
                              }`}
                            >
                              {item.method === "QR" ? "User Self QR" : "Trainer Desk"}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                item.status === "PRESENT" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {item.status === "PRESENT" ? "P · Present" : item.status === "ABSENT" ? "A · Absent" : item.status}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-[#64748b]">{item.notes || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {roster && roster.trainees.length > 0 ? (
              <div className="p-5">
                <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#64748b]">
                  Notes for {date}
                </h3>
                <div className="space-y-2">
                  {roster.trainees
                    .filter((t) =>
                      activeFilter
                        ? t.name.toLowerCase().includes(activeFilter) || (t.email || "").toLowerCase().includes(activeFilter)
                        : true,
                    )
                    .map((trainee) => (
                      <div key={trainee.enrollmentId} className="flex flex-col gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <span className="text-xs font-bold text-[#0f172a]">{trainee.name}</span>
                          <span className="ml-2 text-[11px] text-[#64748b]">
                            {trainee.status ? (trainee.status === "PRESENT" ? "Present" : "Absent") : "Unmarked"}
                          </span>
                        </div>
                        <input
                          className="w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs sm:w-72"
                          value={trainee.notes}
                          placeholder="Optional attendance note…"
                          onChange={(event) =>
                            setRoster((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    trainees: prev.trainees.map((item) =>
                                      item.enrollmentId === trainee.enrollmentId ? { ...item, notes: event.target.value } : item,
                                    ),
                                  }
                                : prev,
                            )
                          }
                        />
                      </div>
                    ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Code & QR Modal: shows all batches -> click any batch to open its QR code & Session Code */}
      {qrModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#f1f5f9] pb-4">
              <div>
                <h2 className="text-lg font-black text-[#0f172a]">Batch Session Codes &amp; QR</h2>
                <p className="mt-0.5 text-xs text-[#64748b]">
                  Select any batch below to open its unique QR code and auto-generated Session Code.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="rounded-xl border border-[#e2e8f0] p-2 text-[#475569] hover:bg-[#f8fafc]"
                aria-label="Close Code and QR modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid gap-5 md:grid-cols-12">
              <div className="space-y-2 md:col-span-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                  All Batches ({allBatches.length})
                </p>
                {loadingBatches ? (
                  <p className="rounded-xl border border-[#e2e8f0] p-4 text-xs text-[#64748b]">Loading batches…</p>
                ) : allBatches.length === 0 ? (
                  <p className="rounded-xl border border-[#e2e8f0] p-4 text-xs text-[#64748b]">No batches created yet.</p>
                ) : (
                  <div className="space-y-2">
                    {allBatches.map((b) => {
                      const active = selectedQrBatch?.id === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            setSelectedQrBatch(b);
                            setLiveQr(null);
                          }}
                          className={`w-full rounded-2xl border p-3 text-left transition ${
                            active
                              ? "border-[#e11d48] bg-[#fff1f2]/70"
                              : "border-[#e2e8f0] bg-[#f8fafc] hover:border-[#fda4af] hover:bg-white"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#0f172a]">{b.name}</span>
                            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#e11d48]">
                              {b.discipline}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-[#64748b]">
                            {b.days.join(", ")} · {b.startTime}–{b.endTime}
                          </div>
                          {b.sessionCode ? (
                            <div className="mt-1.5 font-mono text-[11px] font-bold text-[#334155]">
                              Code: {b.sessionCode}
                            </div>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="md:col-span-7">
                {selectedQrBatch ? (
                  <div className="space-y-4 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-5">
                    <div>
                      <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#e11d48]">
                        {selectedQrBatch.discipline}
                      </span>
                      <h3 className="mt-2 text-base font-black text-[#0f172a]">{selectedQrBatch.name}</h3>
                      <p className="text-xs text-[#64748b]">
                        {selectedQrBatch.days.join(", ")} · {selectedQrBatch.startTime}–{selectedQrBatch.endTime}
                      </p>
                    </div>

                    {selectedQrBatch.sessionCode ? (
                      <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#e2e8f0] bg-white p-4 sm:flex-row">
                        {selectedQrUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={selectedQrUrl} alt={`${selectedQrBatch.name} QR`} className="h-40 w-40 rounded-xl border p-1.5" />
                        ) : null}
                        <div className="flex-1 space-y-2.5 text-xs">
                          <p className="font-bold uppercase tracking-wider text-[#64748b]">Auto Session Code</p>
                          <p className="select-all rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 font-mono text-sm font-black text-[#0f172a]">
                            {selectedQrBatch.sessionCode}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (typeof navigator !== "undefined" && navigator.clipboard) {
                                  navigator.clipboard.writeText(selectedQrBatch.sessionCode || "").catch(() => undefined);
                                }
                                setCopiedCode(true);
                                setTimeout(() => setCopiedCode(false), 1800);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 font-bold text-[#0f172a] hover:bg-[#f8fafc]"
                            >
                              {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                              {copiedCode ? "Copied" : "Copy Code"}
                            </button>
                            {selectedQrUrl ? (
                              <a
                                href={selectedQrUrl}
                                download={`batch-qr-${selectedQrBatch.sessionCode}.png`}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f172a] px-3 py-1.5 font-bold text-white hover:bg-[#1e293b]"
                              >
                                <Download className="h-3.5 w-3.5" /> Download QR
                              </a>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="rounded-xl border border-[#e2e8f0] bg-white p-4 text-xs text-[#64748b]">
                        No standing session code on this batch.
                      </p>
                    )}

                    <div className="border-t border-[#e2e8f0] pt-3">
                      <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                        Timed Live Session QR (Optional)
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-semibold"
                          value={minutes}
                          onChange={(e) => setMinutes(Number(e.target.value))}
                        >
                          <option value={15}>15 minutes</option>
                          <option value={30}>30 minutes</option>
                          <option value={60}>60 minutes</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void generateLiveQr(selectedQrBatch.id)}
                          className="rounded-xl bg-[#e11d48] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#be123c]"
                        >
                          Generate Live QR
                        </button>
                      </div>
                      {liveQr ? (
                        <div className="mt-3 flex flex-wrap items-center gap-4 rounded-xl border border-[#fecdd3] bg-white p-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img alt="Timed Live QR" src={liveQr.dataUrl} className="h-28 w-28 rounded-lg border p-1" />
                          <div className="space-y-1 text-xs">
                            <p className="font-mono font-bold text-[#0f172a]">{liveQr.token}</p>
                            <p className="text-[#64748b]">Expires: {new Date(liveQr.expiresAt).toLocaleTimeString()}</p>
                            <button
                              type="button"
                              onClick={() => void closeLiveQr()}
                              className="rounded-lg border border-[#fecdd3] px-2.5 py-1 text-[11px] font-bold text-[#e11d48]"
                            >
                              End session
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full min-h-60 items-center justify-center rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-6 text-center text-xs text-[#64748b]">
                    Click any batch on the left to open its QR code and Session Code.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function GradingBoard({ trainees }: { trainees: { id: string; name: string; rank: string; discipline: string; attendanceCount?: number; attendanceRate?: number | null }[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<Array<{ id: string; discipline: string; currentRank: string; targetRank: string; overallScore: number | null; status: string; enrollment: { member: { name: string } }; certificate: { id: string; reference?: string; fileId?: string } | null }>>([]);
  const [form, setForm] = useState({ enrollmentId: trainees[0]?.id || "", discipline: trainees[0]?.discipline || "Karate", targetRank: "Yellow", examDate: "", examinerName: "", notes: "" });
  const [todayStr, setTodayStr] = useState("");
  const [scores, setScores] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setRows(await api("/api/martial-arts/centre/grading"));
  }
  useEffect(() => {
    const t = new Date().toISOString().slice(0, 10);
    setTodayStr(t);
    setForm((prev) => (prev.examDate ? prev : { ...prev, examDate: t }));
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load exams."));
  }, []);

  const selectedTrainee = trainees.find((t) => t.id === form.enrollmentId);
  const lowAttendance = selectedTrainee && (selectedTrainee.attendanceRate === null || (selectedTrainee.attendanceRate ?? 0) < 60);

  async function handleSchedule(event: React.FormEvent) {
    event.preventDefault();
    if (!form.enrollmentId) return;
    setError("");
    setStatusMsg("");
    setBusy(true);
    try {
      await api("/api/martial-arts/centre/grading", { method: "POST", body: JSON.stringify(form) });
      await load();
      router.refresh();
      setStatusMsg("Belt examination scheduled.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not schedule examination.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAssignBelt() {
    if (!form.enrollmentId) return;
    setError("");
    setStatusMsg("");
    setBusy(true);
    try {
      await api("/api/martial-arts/centre/grading/assign", {
        method: "POST",
        body: JSON.stringify({
          enrollmentId: form.enrollmentId,
          discipline: form.discipline,
          targetRank: form.targetRank,
          examinerName: form.examinerName || undefined,
          notes: form.notes || undefined,
        }),
      });
      await load();
      router.refresh();
      setStatusMsg(`Assigned ${form.targetRank} belt (${form.discipline}) to ${selectedTrainee?.name || "trainee"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not assign belt.");
    } finally {
      setBusy(false);
    }
  }

  async function handleScore(examId: string, promote: boolean) {
    setError("");
    setStatusMsg("");
    setBusy(true);
    try {
      const picked = Object.fromEntries(GRADING_CRITERIA.map((criterion) => [criterion, scores[`${examId}:${criterion}`] ?? 0]));
      await api(`/api/martial-arts/centre/grading/${examId}`, { method: "POST", body: JSON.stringify({ action: "score", scores: picked, promote }) });
      await load();
      router.refresh();
      setStatusMsg(promote ? "Exam scored and belt promotion + PDF certificate recorded." : "Exam scores recorded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit exam scores.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-[#0f172a]">Belt Grading & Skills</h1>
        <p className="text-sm text-[#64748b]">Promotion at 60% is this platform&apos;s grading threshold. It is not an official federation standard.</p>
      </div>
      {error ? (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-3 text-sm font-semibold text-[#e11d48]">
          <AlertCircle className="h-4 w-4 shrink-0" /> <span>{error}</span>
        </div>
      ) : null}
      {statusMsg ? (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> <span>{statusMsg}</span>
        </div>
      ) : null}
      {trainees.length === 0 ? (
        <p className="rounded-2xl border border-[#e2e8f0] bg-white p-4 text-sm text-[#64748b]">
          No active trainees yet. Belt exams can be scheduled after a paid enrollment or an approved free trial is confirmed.
        </p>
      ) : (
        <form className="grid gap-3 rounded-2xl border border-[#e2e8f0] bg-white p-4 md:grid-cols-3" onSubmit={handleSchedule}>
          <select
            className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm"
            value={form.enrollmentId}
            onChange={(event) => {
              const t = trainees.find((item) => item.id === event.target.value);
              const disc = t?.discipline || form.discipline;
              const nextRanks = ranksFor(disc);
              setForm({ ...form, enrollmentId: event.target.value, discipline: disc, targetRank: nextRanks[1] || nextRanks[0] });
            }}
          >
            {trainees.map((trainee) => (
              <option key={trainee.id} value={trainee.id}>
                {trainee.name} · {trainee.rank} ({trainee.attendanceRate === undefined || trainee.attendanceRate === null ? "0 sessions" : `${trainee.attendanceRate}% att.`})
              </option>
            ))}
          </select>
          <select className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" value={form.discipline} onChange={(event) => setForm({ ...form, discipline: event.target.value, targetRank: ranksFor(event.target.value)[1] || ranksFor(event.target.value)[0] })}>
            {MARTIAL_DISCIPLINES.filter((item) => item !== "Other").map((item) => <option key={item}>{item}</option>)}
          </select>
          <select className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" value={form.targetRank} onChange={(event) => setForm({ ...form, targetRank: event.target.value })}>
            {ranksFor(form.discipline).map((rank) => <option key={rank}>{rank}</option>)}
          </select>
          <input type="date" className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" min={todayStr || undefined} value={form.examDate} onChange={(event) => setForm({ ...form, examDate: event.target.value })} />
          <input className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" placeholder="Examiner / Trainer Name" value={form.examinerName} onChange={(event) => setForm({ ...form, examinerName: event.target.value })} />
          <input className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" placeholder="Belt assignment note (optional)" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          <div className="flex flex-wrap gap-2 md:col-span-3">
            <button disabled={busy} className="rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#e11d48] disabled:opacity-50" type="submit">
              Schedule exam
            </button>
            <button disabled={busy} className="rounded-xl bg-[#0f172a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1e293b] disabled:opacity-50" type="button" onClick={handleAssignBelt}>
              Assign Belt Directly
            </button>
          </div>
          {lowAttendance ? (
            <p className="md:col-span-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Advisory: Selected trainee currently has {selectedTrainee?.attendanceRate ?? 0}% recorded attendance ({selectedTrainee?.attendanceCount ?? 0} sessions). Typically trainees reach at least 60% attendance before promotion.
            </p>
          ) : null}
        </form>
      )}
      {rows.map((row) => (
        <article key={row.id} className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-[#0f172a]">{row.enrollment.member.name} · {row.currentRank} → {row.targetRank}</h2>
              <p className="text-sm text-[#64748b]">{row.discipline} · Status: {row.status} · Score: {row.overallScore !== null ? `${row.overallScore}%` : "Not scored yet"}</p>
            </div>
            {row.certificate?.fileId ? (
              <a
                href={`/api/files/${row.certificate.fileId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
              >
                <FileCheck2 className="h-3.5 w-3.5" /> Download Certificate ({row.certificate.reference || "PDF"})
              </a>
            ) : null}
          </div>
          {row.status !== "PROMOTED" && row.status !== "FAILED" ? (
            <>
              <div className="mt-3 grid gap-2 md:grid-cols-3">
                {GRADING_CRITERIA.map((criterion) => (
                  <label key={criterion} className="text-xs font-semibold text-[#334155]">
                    {criterion} (0–10)
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={scores[`${row.id}:${criterion}`] ?? ""}
                      placeholder="0–10"
                      className="mt-1 w-full rounded-lg border border-[#e2e8f0] px-2 py-1 text-sm"
                      onChange={(event) => {
                        const val = Number(event.target.value);
                        setScores((prev) => ({ ...prev, [`${row.id}:${criterion}`]: val }));
                      }}
                    />
                  </label>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="rounded-xl border border-[#e2e8f0] px-3 py-1.5 text-xs font-semibold" type="button" onClick={() => handleScore(row.id, false)}>
                  Save scores
                </button>
                <button className="rounded-xl bg-[#f43f5e] px-3 py-1.5 text-xs font-semibold text-white" type="button" onClick={() => handleScore(row.id, true)}>
                  Score & promote if 60%+
                </button>
              </div>
            </>
          ) : null}
        </article>
      ))}
    </div>
  );
}

type FinanceRow = {
  id: string;
  student: string;
  email?: string;
  phone?: string | null;
  batch: string;
  discipline?: string;
  trainingMode?: string;
  monthlyFeeMinor?: number;
  admissionFeeMinor?: number;
  totalMinor: number;
  rateBps: number;
  commissionMinor: number;
  centreShareMinor: number;
  status: string;
  provider?: string;
  providerOrderId?: string | null;
  providerPaymentId?: string | null;
  paidAt?: string | null;
  reference: string | null;
  invoiceFileId?: string | null;
  createdAt?: string;
};

export function FinanceBoard() {
  const [data, setData] = useState<{
    grossMinor: number;
    commissionMinor: number;
    centreShareMinor: number;
    refundMinor: number;
    sandbox?: boolean;
    centreName?: string;
    payout: { status: string; note: string };
    rows: FinanceRow[];
  } | null>(null);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [invoiceRow, setInvoiceRow] = useState<FinanceRow | null>(null);

  const loadFinance = useCallback(async () => {
    const res = await api<NonNullable<typeof data>>("/api/martial-arts/centre/finance");
    setData(res);
  }, []);

  useEffect(() => {
    loadFinance().catch(() => undefined);
    const interval = setInterval(() => loadFinance().catch(() => undefined), 25_000);
    return () => clearInterval(interval);
  }, [loadFinance]);

  if (!data) return <p className="text-sm text-[#64748b]">Loading finance…</p>;
  const filteredRows = data.rows.filter((row) => {
    if (statusFilter !== "ALL" && row.status !== statusFilter) return false;
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      return (
        row.student.toLowerCase().includes(needle) ||
        (row.batch || "").toLowerCase().includes(needle) ||
        (row.reference || "").toLowerCase().includes(needle)
      );
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#0f172a]">Finance & Invoices</h1>
          <p className="text-sm text-[#64748b]">
            {data.sandbox
              ? "Figures are calculated from recorded payments."
              : "Live Razorpay collections & settlement breakdown for approved batch enrollments."}{" "}
            {data.payout.note}
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadFinance().catch(() => undefined)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc]"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh ledger
        </button>
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <p className="text-xs uppercase text-[#64748b]">{data.sandbox ? "Gross (Sandbox)" : "Gross Collections"}</p>
          <p className="text-xl font-black text-[#0f172a]">{formatPaise(data.grossMinor)}</p>
        </article>
        <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <p className="text-xs uppercase text-[#64748b]">Commission Snapshot</p>
          <p className="text-xl font-black text-[#0f172a]">{formatPaise(data.commissionMinor)}</p>
        </article>
        <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <p className="text-xs uppercase text-[#64748b]">Calculated Centre Share</p>
          <p className="text-xl font-black text-emerald-700">{formatPaise(data.centreShareMinor)}</p>
        </article>
        <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <p className="text-xs uppercase text-[#64748b]">Refunds</p>
          <p className="text-xl font-black text-[#0f172a]">{formatPaise(data.refundMinor)}</p>
        </article>
      </div>
      <div className="flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search trainee, batch, or ref" className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs">
          <option value="ALL">All statuses</option>
          <option value="PAID">Paid</option>
          <option value="PENDING">Pending</option>
          <option value="FAILED">Failed</option>
          <option value="REFUNDED">Refunded</option>
        </select>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-[#e2e8f0] bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="bg-[#f8fafc] text-xs uppercase text-[#64748b]">
              <th className="p-3">Student</th>
              <th className="p-3">Batch & Ref</th>
              <th className="p-3">Paid</th>
              <th className="p-3">Rate Snapshot</th>
              <th className="p-3">Commission</th>
              <th className="p-3">Centre Share</th>
              <th className="p-3">Status</th>
              <th className="p-3">Invoice</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td className="p-6 text-[#64748b]" colSpan={8}>
                  No matching enrollment payments recorded yet. Payments & downloadable invoices appear here after members pay for approved batches.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => {
                const isPaid = row.status === "PAID" || row.status === "PARTIALLY_REFUNDED";
                return (
                  <tr key={row.id} className="border-t border-[#e2e8f0]">
                    <td className="p-3 font-semibold text-[#0f172a]">{row.student}</td>
                    <td className="p-3">
                      {row.batch}
                      <br />
                      <span className="text-xs text-[#64748b]">
                        {row.reference || "—"}
                        {row.provider ? ` · ${row.provider}` : ""}
                      </span>
                    </td>
                    <td className="p-3 font-semibold">{formatPaise(row.totalMinor)}</td>
                    <td className="p-3">{row.rateBps ? `${row.rateBps / 100}%` : "0%"}</td>
                    <td className="p-3">{formatPaise(row.commissionMinor)}</td>
                    <td className="p-3 font-semibold text-emerald-700">{formatPaise(row.centreShareMinor)}</td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          isPaid
                            ? "bg-emerald-50 text-emerald-700"
                            : row.status === "PENDING"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="p-3">
                      {isPaid ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInvoiceRow(row)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
                          >
                            <Eye className="h-3.5 w-3.5" /> Invoice
                          </button>
                          <a
                            href={`/api/payments/orders/${row.id}/invoice`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0f172a] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#1e293b]"
                          >
                            <Download className="h-3.5 w-3.5" /> Download
                          </a>
                        </div>
                      ) : (
                        <span className="text-xs text-[#64748b]">Pending payment</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {invoiceRow ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/50 p-4 backdrop-blur-xs"
          onClick={() => setInvoiceRow(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#e2e8f0] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#fff1f2] text-[#e11d48]">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-[#0f172a]">Enrollment Invoice</h2>
                  <p className="text-xs text-[#64748b]">
                    {data.centreName || "Martial Arts Centre"} · Ref {invoiceRow.reference || invoiceRow.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close invoice"
                onClick={() => setInvoiceRow(null)}
                className="rounded-lg p-1.5 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 text-xs">
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#64748b]">Student</p>
                  <p className="mt-0.5 font-bold text-[#0f172a]">{invoiceRow.student}</p>
                  {invoiceRow.email ? <p className="text-[#64748b]">{invoiceRow.email}</p> : null}
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#64748b]">Payment Gateway</p>
                  <p className="mt-0.5 inline-flex items-center gap-1 font-bold text-[#0f172a]">
                    <CreditCard className="h-3.5 w-3.5 text-[#e11d48]" />
                    {invoiceRow.provider || "RAZORPAY"} · {invoiceRow.status}
                  </p>
                  {invoiceRow.providerPaymentId ? (
                    <p className="truncate font-mono text-[11px] text-[#64748b]">{invoiceRow.providerPaymentId}</p>
                  ) : null}
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#64748b]">Batch</p>
                  <p className="mt-0.5 font-bold text-[#0f172a]">{invoiceRow.batch}</p>
                  <p className="text-[#64748b]">
                    {invoiceRow.discipline || "Martial Arts"} · {invoiceRow.trainingMode || "OFFLINE"}
                  </p>
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#64748b]">Paid Date</p>
                  <p className="mt-0.5 font-bold text-[#0f172a]">
                    {invoiceRow.paidAt || invoiceRow.createdAt
                      ? new Date(invoiceRow.paidAt || invoiceRow.createdAt || "").toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "—"}
                  </p>
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-[#e2e8f0] p-4 text-xs">
                {typeof invoiceRow.monthlyFeeMinor === "number" ? (
                  <div className="flex justify-between text-[#334155]">
                    <span>Monthly training fee</span>
                    <span className="font-semibold">{formatPaise(invoiceRow.monthlyFeeMinor)}</span>
                  </div>
                ) : null}
                {typeof invoiceRow.admissionFeeMinor === "number" ? (
                  <div className="flex justify-between text-[#334155]">
                    <span>Admission / registration fee</span>
                    <span className="font-semibold">{formatPaise(invoiceRow.admissionFeeMinor)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t border-[#e2e8f0] pt-2 text-sm font-black text-[#0f172a]">
                  <span>Total paid</span>
                  <span>{formatPaise(invoiceRow.totalMinor)}</span>
                </div>
                <div className="flex justify-between text-[#64748b]">
                  <span>Platform commission ({invoiceRow.rateBps ? `${invoiceRow.rateBps / 100}%` : "0%"})</span>
                  <span>− {formatPaise(invoiceRow.commissionMinor)}</span>
                </div>
                <div className="flex justify-between font-bold text-emerald-700">
                  <span>Net centre share</span>
                  <span>{formatPaise(invoiceRow.centreShareMinor)}</span>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setInvoiceRow(null)}
                className="rounded-xl border border-[#e2e8f0] px-4 py-2 text-xs font-bold text-[#334155] hover:bg-[#f8fafc]"
              >
                Close
              </button>
              <a
                href={`/api/payments/orders/${invoiceRow.id}/invoice`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white hover:bg-[#e11d48]"
              >
                <Download className="h-3.5 w-3.5" /> Download PDF Invoice
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function CentreReviewsBoard({
  initialReviews,
  rating,
  reviewCount,
}: {
  initialReviews: Array<{
    id: string;
    rating: number;
    title: string | null;
    comment: string;
    reply?: string | null;
    authorName: string;
    createdAt: string;
  }>;
  rating?: number | null;
  reviewCount?: number;
}) {
  const [reviews, setReviews] = useState(initialReviews);
  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function publishReply(reviewId: string) {
    const response = (drafts[reviewId] || "").trim();
    if (response.length < 2 || savingId) return;
    setSavingId(reviewId);
    setError("");
    try {
      const updated = await api<{ id: string; reply: string }>(`/api/martial-arts/centre/reviews/${reviewId}`, {
        method: "POST",
        body: JSON.stringify({ response }),
      });
      setReviews((prev) => prev.map((r) => (r.id === reviewId ? { ...r, reply: updated.reply } : r)));
      setReplyOpenId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish reply.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section id="reviews" className="rounded-3xl border border-[#e2e8f0] bg-white p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Star className="h-5 w-5 text-amber-500" />
          <h2 className="text-base font-extrabold text-[#0f172a]">Reviews &amp; Feedback</h2>
        </div>
        {rating !== null && rating !== undefined ? (
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
            {rating} ★ ({reviewCount || 0})
          </span>
        ) : null}
      </div>
      {error ? <p className="mt-2 text-xs font-semibold text-[#e11d48]">{error}</p> : null}
      {reviews.length ? (
        <div className="mt-4 space-y-3">
          {reviews.map((rev) => (
            <article key={rev.id} className="space-y-2 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#0f172a]">{rev.authorName}</span>
                <span className="font-bold text-amber-600">{rev.rating} ★</span>
              </div>
              {rev.title ? <p className="text-xs font-semibold text-[#334155]">{rev.title}</p> : null}
              <p className="text-xs text-[#64748b]">{rev.comment}</p>
              {rev.reply ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950">
                  <p className="font-bold text-emerald-800">Centre Reply:</p>
                  <p className="mt-0.5">{rev.reply}</p>
                </div>
              ) : replyOpenId === rev.id ? (
                <div className="space-y-2 pt-1">
                  <textarea
                    rows={2}
                    value={drafts[rev.id] || ""}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                    placeholder="Write your public reply to this student…"
                    className="w-full rounded-xl border border-[#e2e8f0] bg-white p-2 text-xs"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={savingId === rev.id}
                      onClick={() => void publishReply(rev.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#f43f5e] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <Send className="h-3 w-3" /> {savingId === rev.id ? "Sending…" : "Send Reply"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplyOpenId(null)}
                      className="rounded-lg border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setReplyOpenId(rev.id)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#e11d48] hover:underline"
                >
                  <MessageSquare className="h-3 w-3" /> Reply to student
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-6 text-center text-xs text-[#64748b]">
          No student reviews yet. Verified reviews from enrolled members will appear here.
        </div>
      )}
    </section>
  );
}

export function CentreLogoAvatar({
  src,
  alt,
  initials,
}: {
  src: string | null;
  alt: string;
  initials: string;
}) {
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth === 0) {
      setFailed(true);
    }
  }, [src]);

  return (
    <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-[#fecdd3] bg-[#fff1f2] text-xl font-black text-[#e11d48] shadow-xs sm:h-20 sm:w-20">
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}
