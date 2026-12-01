"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Download, FileCheck2, QrCode, Search } from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { AGE_GROUPS, GRADING_CRITERIA, MARTIAL_DISCIPLINES, SKILL_LEVELS, WEEKDAYS, ranksFor } from "@/lib/martial-arts";
import { formatPaise } from "@/lib/money";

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
  const [todayStr, setTodayStr] = useState("");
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
  };
  const [form, setForm] = useState({ ...blank });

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
            setForm({ ...blank, discipline: disciplines[0] || "Karate" });
            setOpen(true);
          }}
        >
          Add program / batch
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {Object.entries(counts).map(([key, value]) => (
          <article key={key} className="rounded-2xl border border-[#e2e8f0] bg-white p-3">
            <p className="text-xs uppercase text-[#64748b]">{key}</p>
            <p className="text-xl font-black text-[#0f172a]">{value}</p>
          </article>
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
      <div className="grid gap-3">
        {batches.map((batch) => (
          <article key={batch.id} className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#e11d48]">{batch.discipline}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    batch.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-700"
                      : batch.status === "UPCOMING"
                        ? "bg-amber-50 text-amber-800"
                        : "bg-slate-100 text-slate-700"
                  }`}>
                    {batch.status === "ACTIVE" ? "Published / Active" : batch.status === "UPCOMING" ? "Upcoming" : batch.status === "FULL" ? "Full" : "Closed"}
                  </span>
                  <span className="text-xs text-[#64748b]">{batch.trainingMode === "ONLINE" ? "Live Virtual" : "Offline Studio"}</span>
                </div>
                <h2 className="mt-1 text-lg font-bold text-[#0f172a]">{batch.name}</h2>
                <p className="text-sm text-[#64748b]">
                  {batch.instructorName} · {batch.days.join(", ")} · {batch.startTime}–{batch.endTime}
                  {batch.startDate ? ` · Starts ${batch.startDate}` : ""}
                </p>
                <p className="text-sm text-[#334155]">
                  {batch.held}/{batch.capacity} seats held · {formatPaise(batch.monthlyFeeMinor)} monthly · {formatPaise(batch.admissionFeeMinor)} admission
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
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
                    });
                    setOpen(true);
                  }}
                >
                  Edit
                </button>
                {batch.status === "ACTIVE" ? (
                  <button className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800" type="button" onClick={() => changeStatus(batch.id, "UPCOMING")}>
                    Set Upcoming
                  </button>
                ) : batch.status === "UPCOMING" ? (
                  <button className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700" type="button" onClick={() => changeStatus(batch.id, "ACTIVE")}>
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
              </div>
            </div>
            <div className="mt-3 h-2 rounded-full bg-[#ffe4e6]">
              <div className="h-full rounded-full bg-[#f43f5e]" style={{ width: `${Math.min(100, (batch.held / Math.max(1, batch.capacity)) * 100)}%` }} />
            </div>
          </article>
        ))}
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
            <p className="mt-2 text-sm font-semibold text-[#0f172a]">Initial payable: {formatPaise((Number(form.monthlyFee || 0) + Number(form.admissionFee || 0)) * 100)}</p>
            <div className="mt-4 flex gap-2">
              <button disabled={pending} className="rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" type="submit">
                {pending ? "Saving…" : form.id ? "Update batch" : "Save batch"}
              </button>
              <button type="button" className="rounded-xl border px-4 py-2 text-sm" onClick={() => setOpen(false)}>Cancel</button>
            </div>
          </div>
        </form>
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
  const [tab, setTab] = useState("pending");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Array<{ id: string; reference: string | null; member: { name: string; email: string; phone: string | null }; batchName: string; discipline: string; applicationStatus: string; enrollmentStatus: string; paymentStatus: string }>>([]);
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  async function load(next = tab, query = q) {
    setError("");
    const params = new URLSearchParams({ tab: next });
    if (query.trim()) params.set("q", query.trim());
    setRows(await api(`/api/martial-arts/centre/students?${params.toString()}`));
  }
  useEffect(() => {
    load().catch((err) => {
      setRows([]);
      setError(err instanceof Error ? err.message : "Could not load students.");
    });
  }, [tab]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black text-[#0f172a]">Students / Trainees</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[["pending", "Pending applications"], ["awaiting", "Awaiting payment"], ["active", "Active students"], ["rejected", "Rejected"], ["all", "All"]].map(([item, label]) => (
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
      {error ? <p className="text-sm text-[#e11d48]">{error}</p> : null}
      <div className="overflow-x-auto rounded-2xl border border-[#e2e8f0] bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="bg-[#f8fafc] text-xs uppercase text-[#64748b]">
              <th className="p-3">Student</th>
              <th className="p-3">Batch</th>
              <th className="p-3">Application</th>
              <th className="p-3">Enrollment</th>
              <th className="p-3">Payment</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td className="p-6 text-[#64748b]" colSpan={6}>No trainees in this view. Applications appear here after a member applies for a batch.</td></tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="border-t border-[#e2e8f0]">
                  <td className="p-3"><p className="font-semibold text-[#0f172a]">{row.member.name}</p><p className="text-xs text-[#64748b]">{row.member.email}</p></td>
                  <td className="p-3"><p className="font-semibold">{row.batchName}</p><p className="text-xs text-[#64748b]">{row.discipline}</p></td>
                  <td className="p-3"><span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-xs font-semibold text-[#9f1239]">{APP_STATUS_LABELS[row.applicationStatus] || row.applicationStatus}</span></td>
                  <td className="p-3"><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-[#0f172a]">{ENROLL_STATUS_LABELS[row.enrollmentStatus] || row.enrollmentStatus}</span></td>
                  <td className="p-3 font-semibold">{row.paymentStatus}</td>
                  <td className="p-3"><button type="button" className="font-bold text-[#e11d48] hover:underline" onClick={async () => { setReason(""); setSelected(await api(`/api/martial-arts/centre/students/${row.id}`)); }}>Review</button></td>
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

function ReviewDrawer({ data, reason, setReason, onClose, onDone }: { data: Record<string, unknown>; reason: string; setReason: (value: string) => void; onClose: () => void; onDone: () => Promise<void> }) {
  const id = String(data.id);
  const student = data.student as { name: string; email: string; phone: string | null };
  const goals = data.goals as Record<string, string>;
  const health = data.health as Record<string, string>;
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
    <div className="fixed inset-0 z-50 grid justify-end bg-[#0f172a]/40">
      <aside className="h-full w-full max-w-lg overflow-y-auto bg-white p-6 shadow-xl">
        <h2 className="text-xl font-bold text-[#0f172a]">{student.name}</h2>
        <p className="text-sm text-[#64748b]">{student.email} · {student.phone || "No phone"}</p>
        {drawerError ? (
          <div role="alert" className="mt-3 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-3 text-xs font-semibold text-[#e11d48]">
            {drawerError}
          </div>
        ) : null}
        <h3 className="mt-4 font-bold text-[#0f172a]">Goals & Background</h3>
        <p className="text-sm text-[#334155]">{goals.goal || "Not provided"} · {goals.experience || "No prior experience noted"}</p>
        <h3 className="mt-4 font-bold text-[#0f172a]">Health Notes</h3>
        <p className="text-sm text-[#334155]">{health.medical || "None noted"} · Allergies: {health.allergies || "None noted"}</p>
        <p className="mt-4 text-sm text-[#334155]">Payment is collected only after approval. Seats remaining: <strong>{String(data.seatsRemaining)}</strong></p>
        <textarea className="mt-3 w-full rounded-xl border p-2.5 text-sm" placeholder="Decision reason (required when rejecting)" value={reason} onChange={(event) => setReason(event.target.value)} />
        <div className="mt-4 flex flex-wrap gap-2">
          <button disabled={busy} className="rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" type="button" onClick={() => act("approve")}>Approve</button>
          <button disabled={busy} className="rounded-xl border border-[#fecdd3] px-4 py-2 text-sm font-semibold text-[#e11d48] disabled:opacity-60" type="button" onClick={() => act("reject")}>Reject</button>
          <button disabled={busy} className="rounded-xl border px-4 py-2 text-sm" type="button" onClick={onClose}>Close</button>
        </div>
      </aside>
    </div>
  );
}

export function AttendanceBoard({ batches }: { batches: { id: string; name: string }[] }) {
  const [batchId, setBatchId] = useState(batches[0]?.id || "");
  const [date, setDate] = useState("");
  const [todayStr, setTodayStr] = useState("");
  const [roster, setRoster] = useState<{ trainees: { enrollmentId: string; name: string; rate: number | null; status: string; notes: string }[] } | null>(null);
  const [minutes, setMinutes] = useState(15);
  const [qr, setQr] = useState<{ id: string; dataUrl: string; token: string; expiresAt: string; batchName: string } | null>(null);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const t = new Date().toISOString().slice(0, 10);
    setTodayStr(t);
    setDate(t);
  }, []);

  async function load() {
    if (!batchId || !date) return;
    setError("");
    setStatusMsg("");
    try {
      setRoster(await api(`/api/martial-arts/centre/attendance?batchId=${batchId}&date=${date}`));
    } catch (err) {
      setRoster(null);
      setError(err instanceof Error ? err.message : "Could not load roster.");
    }
  }

  async function saveAttendance() {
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
          marks: roster.trainees.filter((item) => item.status).map((item) => ({ enrollmentId: item.enrollmentId, status: item.status, notes: item.notes })),
        }),
      });
      setRoster(updated);
      setStatusMsg("Attendance saved successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save attendance.");
    } finally {
      setSaving(false);
    }
  }

  async function generateQr() {
    if (!batchId) return;
    setError("");
    setStatusMsg("");
    try {
      const next = await api<NonNullable<typeof qr>>("/api/martial-arts/centre/qr", {
        method: "POST",
        body: JSON.stringify({ batchId, minutes }),
      });
      setQr(next);
      setStatusMsg("Session QR code generated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate session QR code.");
    }
  }

  async function closeQrSession() {
    if (!qr) return;
    setError("");
    setStatusMsg("");
    try {
      await api("/api/martial-arts/centre/qr/end", { method: "POST", body: JSON.stringify({ sessionId: qr.id }) });
      setQr(null);
      setStatusMsg("Session QR code closed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not close session QR.");
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black text-[#0f172a]">Attendance Tracking</h1>
      <div className="flex flex-wrap gap-2">
        <select className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm" value={batchId} onChange={(event) => setBatchId(event.target.value)}>
          {batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
        </select>
        <input type="date" max={todayStr || undefined} className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm" value={date} onChange={(event) => setDate(event.target.value)} />
        <button className="rounded-xl bg-[#0f172a] px-4 py-2 text-sm font-semibold text-white" type="button" onClick={load}>Load Roster</button>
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
      {roster ? (
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          {roster.trainees.length === 0 ? (
            <p className="text-sm text-[#64748b]">No confirmed or active trainees enrolled in this batch yet.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] text-left text-xs uppercase text-[#64748b]">
                      <th className="py-2">Trainee</th>
                      <th className="py-2">Recorded Rate</th>
                      <th className="py-2">Status</th>
                      <th className="py-2">Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roster.trainees.map((trainee, index) => (
                      <tr key={trainee.enrollmentId} className="border-t border-[#e2e8f0]">
                        <td className="py-2.5 font-semibold text-[#0f172a]">{trainee.name}</td>
                        <td className="py-2.5 text-[#334155]">{trainee.rate === null ? "No recorded sessions" : `${trainee.rate}%`}</td>
                        <td className="py-2.5">
                          <select
                            className="rounded-lg border border-[#e2e8f0] px-2 py-1 text-xs font-semibold"
                            value={trainee.status}
                            onChange={(event) => setRoster({ trainees: roster.trainees.map((item, itemIndex) => itemIndex === index ? { ...item, status: event.target.value } : item) })}
                          >
                            <option value="">Select</option>
                            <option value="PRESENT">P Present</option>
                            <option value="ABSENT">A Absent</option>
                            <option value="LATE">L Late</option>
                            <option value="EXCUSED">E Excused</option>
                          </select>
                        </td>
                        <td className="py-2.5">
                          <input
                            className="rounded-lg border border-[#e2e8f0] px-2 py-1 text-xs"
                            value={trainee.notes}
                            placeholder="Optional note"
                            onChange={(event) => setRoster({ trainees: roster.trainees.map((item, itemIndex) => itemIndex === index ? { ...item, notes: event.target.value } : item) })}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button disabled={saving} className="mt-3 rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" type="button" onClick={saveAttendance}>
                {saving ? "Saving…" : "Save attendance"}
              </button>
            </>
          )}
        </div>
      ) : (
        <p className="rounded-2xl border border-[#e2e8f0] bg-white p-4 text-sm text-[#64748b]">
          {error ? "The roster was not loaded." : "Choose a batch and date, then click Load Roster. Students are never marked present automatically."}
        </p>
      )}
      <section className="rounded-2xl border border-[#e2e8f0] bg-white p-5">
        <div className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-[#e11d48]" />
          <h2 className="font-bold text-[#0f172a]">Live Session QR Check-In</h2>
        </div>
        <p className="mt-1 text-xs text-[#64748b]">Only trainees with a confirmed enrollment or approved trial in this batch can redeem the active QR or manual token.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>
            <option value={15}>15 minutes</option>
            <option value={30}>30 minutes</option>
            <option value={60}>60 minutes</option>
          </select>
          <button className="rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white" type="button" onClick={generateQr}>
            Generate active session QR
          </button>
        </div>
        {qr ? (
          <div className="mt-4 rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/50 p-4">
            <div className="flex flex-wrap items-center gap-5">
              <img alt="Session QR" src={qr.dataUrl} className="h-48 w-48 rounded-xl border bg-white p-2" />
              <div className="space-y-2">
                <p className="text-sm font-bold text-[#0f172a]">{qr.batchName}</p>
                <p className="text-xs text-[#64748b]">Session token (share verbally or display on screen):</p>
                <p className="select-all rounded-lg border bg-white px-3 py-1.5 font-mono text-xs text-[#0f172a]">{qr.token}</p>
                <p className="text-xs text-[#64748b]">Expires: {new Date(qr.expiresAt).toLocaleTimeString()}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={qr.dataUrl}
                    download={`session-qr-${batchId}.png`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f172a] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Download className="h-3.5 w-3.5" /> Download QR PNG
                  </a>
                  <button className="rounded-xl border border-[#fecdd3] bg-white px-3 py-1.5 text-xs font-bold text-[#e11d48]" type="button" onClick={closeQrSession}>
                    End session
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

export function GradingBoard({ trainees }: { trainees: { id: string; name: string; rank: string; discipline: string; attendanceCount?: number; attendanceRate?: number | null }[] }) {
  const [rows, setRows] = useState<Array<{ id: string; discipline: string; currentRank: string; targetRank: string; overallScore: number | null; status: string; enrollment: { member: { name: string } }; certificate: { id: string; reference?: string; fileId?: string } | null }>>([]);
  const [form, setForm] = useState({ enrollmentId: trainees[0]?.id || "", discipline: trainees[0]?.discipline || "Karate", targetRank: "Yellow", examDate: "", examinerName: "" });
  const [todayStr, setTodayStr] = useState("");
  const [scores, setScores] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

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
    try {
      await api("/api/martial-arts/centre/grading", { method: "POST", body: JSON.stringify(form) });
      await load();
      setStatusMsg("Belt examination scheduled.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not schedule examination.");
    }
  }

  async function handleScore(examId: string, promote: boolean) {
    setError("");
    setStatusMsg("");
    try {
      const picked = Object.fromEntries(GRADING_CRITERIA.map((criterion) => [criterion, scores[`${examId}:${criterion}`] ?? 0]));
      await api(`/api/martial-arts/centre/grading/${examId}`, { method: "POST", body: JSON.stringify({ action: "score", scores: picked, promote }) });
      await load();
      setStatusMsg(promote ? "Exam scored and belt promotion + PDF certificate recorded." : "Exam scores recorded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit exam scores.");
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
          <input className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" placeholder="Examiner Name" value={form.examinerName} onChange={(event) => setForm({ ...form, examinerName: event.target.value })} />
          <button className="rounded-xl bg-[#f43f5e] px-3 py-2 text-sm font-semibold text-white" type="submit">Schedule exam</button>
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

export function FinanceBoard() {
  const [data, setData] = useState<{ grossMinor: number; commissionMinor: number; centreShareMinor: number; refundMinor: number; payout: { status: string; note: string }; rows: Array<{ id: string; student: string; batch: string; totalMinor: number; rateBps: number; commissionMinor: number; centreShareMinor: number; status: string; reference: string | null }> } | null>(null);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  useEffect(() => { api<NonNullable<typeof data>>("/api/martial-arts/centre/finance").then(setData).catch(() => undefined); }, []);
  if (!data) return <p className="text-sm text-[#64748b]">Loading finance…</p>;
  const filteredRows = data.rows.filter((row) => {
    if (statusFilter !== "ALL" && row.status !== statusFilter) return false;
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      return row.student.toLowerCase().includes(needle) || (row.batch || "").toLowerCase().includes(needle) || (row.reference || "").toLowerCase().includes(needle);
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-[#0f172a]">Finance & Payouts</h1>
        <p className="text-sm text-[#64748b]">Figures are calculated from recorded sandbox payments. They are not live bank settlements. {data.payout.note}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4"><p className="text-xs uppercase text-[#64748b]">Gross (Sandbox)</p><p className="text-xl font-black">{formatPaise(data.grossMinor)}</p></article>
        <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4"><p className="text-xs uppercase text-[#64748b]">Commission Snapshot</p><p className="text-xl font-black">{formatPaise(data.commissionMinor)}</p></article>
        <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4"><p className="text-xs uppercase text-[#64748b]">Calculated Centre Share</p><p className="text-xl font-black">{formatPaise(data.centreShareMinor)}</p></article>
        <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4"><p className="text-xs uppercase text-[#64748b]">Refunds</p><p className="text-xl font-black">{formatPaise(data.refundMinor)}</p></article>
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
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr><td className="p-6 text-[#64748b]" colSpan={7}>No matching sandbox payments recorded yet. Centre share is calculated only after a verified enrollment payment.</td></tr>
            ) : (
              filteredRows.map((row) => (
                <tr key={row.id} className="border-t border-[#e2e8f0]">
                  <td className="p-3 font-semibold text-[#0f172a]">{row.student}</td>
                  <td className="p-3">{row.batch}<br /><span className="text-xs text-[#64748b]">{row.reference || "—"}</span></td>
                  <td className="p-3">{formatPaise(row.totalMinor)}</td>
                  <td className="p-3">{row.rateBps ? `${row.rateBps / 100}%` : "0%"}</td>
                  <td className="p-3">{formatPaise(row.commissionMinor)}</td>
                  <td className="p-3 font-semibold text-emerald-700">{formatPaise(row.centreShareMinor)}</td>
                  <td className="p-3"><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold">{row.status}</span></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
