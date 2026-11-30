"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SuccessModal } from "@/components/ui/success-modal";
import { api } from "@/lib/api-client";
import { COACHING_CATEGORIES, DELIVERY_MODES } from "@/lib/fitness-profile";

export function RescheduleForm({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  async function send() {
    try {
      await api(`/api/fitness/trainer/bookings/${bookingId}`, { method: "POST", body: JSON.stringify({ action: "reschedule", date, time, reason }) });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not propose a new time.");
    }
  }
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <input type="date" className="rounded-xl border border-line px-2 py-1 text-xs" value={date} onChange={(event) => setDate(event.target.value)} />
      <input type="time" className="rounded-xl border border-line px-2 py-1 text-xs" value={time} onChange={(event) => setTime(event.target.value)} />
      <input className="rounded-xl border border-line px-2 py-1 text-xs" placeholder="Reason" value={reason} onChange={(event) => setReason(event.target.value)} />
      <button type="button" className="btn-secondary" onClick={() => void send()}>Propose reschedule</button>
      {error ? <p className="w-full text-xs text-red-700">{error}</p> : null}
    </div>
  );
}

export function ConfirmButton({ label, endpoint, body, confirm, success }: { label: string; endpoint: string; body: Record<string, unknown>; confirm: string; success: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const needsReason = /reason|cancel|reject|terminate/i.test(confirm);

  async function run() {
    setPending(true);
    setError("");
    try {
      await api(endpoint, { method: "POST", body: JSON.stringify({ ...body, ...(needsReason ? { reason } : {}) }) });
      setOpen(false);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The action failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button type="button" className="rounded-full border border-line px-3 py-1 text-xs font-semibold" onClick={() => setOpen(true)}>{label}</button>
      {open ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5">
            <p className="font-semibold text-[var(--navy)]">{confirm}</p>
            {needsReason ? <textarea className="mt-3 w-full rounded-xl border border-line p-2 text-sm" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Reason" /> : null}
            {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
            <div className="mt-4 flex gap-2">
              <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Back</button>
              <button type="button" className="bg-brand" disabled={pending} onClick={() => void run()}>{pending ? "Saving…" : "Confirm"}</button>
            </div>
          </div>
        </div>
      ) : null}
      <SuccessModal isOpen={done} heading="Saved" message={success} primaryButtonText="Close" onPrimaryClick={() => { setDone(false); router.refresh(); }} />
    </>
  );
}

export function PackageForm() {
  return (
    <Form endpoint="/api/fitness/trainer/packages/full" success="Package created." fields={[
      ["name", "Package name", "text"],
      ["category", "Category", "category"],
      ["description", "Description", "textarea"],
      ["deliveryMode", "Delivery mode", "delivery"],
      ["price", "Price in INR", "text"],
      ["sessions", "Total sessions", "number"],
      ["validityDays", "Validity in days", "number"],
      ["benefits", "Benefits", "textarea"],
      ["cancellationPolicy", "Cancellation policy", "textarea"],
      ["refundPolicy", "Refund policy", "textarea"],
    ]} extra={<label className="flex gap-2 text-sm"><input name="qrEnabled" type="checkbox" /> QR check-in enabled</label>} />
  );
}

export function SessionForm() {
  return (
    <Form endpoint="/api/fitness/trainer/sessions" success="Upcoming session created." fields={[
      ["title", "Session title", "text"],
      ["category", "Coaching category", "category"],
      ["description", "Description", "textarea"],
      ["sessionType", "Session type", "text"],
      ["deliveryMode", "Delivery mode", "delivery"],
      ["date", "Date", "date"],
      ["startTime", "Start", "time"],
      ["endTime", "End", "time"],
      ["capacity", "Maximum capacity", "number"],
      ["price", "Price in INR if separately bookable", "text"],
      ["location", "Studio location", "text"],
      ["meetingNote", "Private online meeting note", "textarea"],
      ["instructions", "Preparation instructions", "textarea"],
    ]} />
  );
}

export function ClassForm() {
  return (
    <Form endpoint="/api/fitness/trainer/classes" success="Group class schedule created." fields={[
      ["title", "Class name", "text"],
      ["category", "Workout category", "category"],
      ["description", "Description", "textarea"],
      ["difficulty", "Difficulty", "text"],
      ["audience", "Target audience", "text"],
      ["deliveryMode", "Delivery mode", "delivery"],
      ["startDate", "Start date", "date"],
      ["endDate", "End date for a recurring class", "date"],
      ["days", "Days, comma separated", "text"],
      ["startTime", "Start", "time"],
      ["endTime", "End", "time"],
      ["capacity", "Maximum participants", "number"],
      ["price", "Price per seat in INR", "text"],
      ["location", "Studio location", "text"],
      ["meetingNote", "Online configuration", "textarea"],
      ["equipment", "Equipment", "text"],
      ["instructions", "Participant instructions", "textarea"],
    ]} />
  );
}

export function MetricForm({ clients }: { clients: { id: string; name: string }[] }) {
  return (
    <Form endpoint="/api/fitness/trainer/metrics" success="Client metric recorded." fields={[
      ["memberId", "Trainee", "clients"],
      ["assessedAt", "Assessment date", "date"],
      ["weightKg", "Weight (kg)", "number"],
      ["bodyFatPercent", "Body fat %", "number"],
      ["chestCm", "Chest (cm)", "number"],
      ["waistCm", "Waist (cm)", "number"],
      ["hipCm", "Hip (cm)", "number"],
      ["muscleMassKg", "Muscle mass (kg)", "number"],
      ["notes", "Trainer notes", "textarea"],
    ]} clients={clients} />
  );
}

function Form({ endpoint, fields, success, extra, clients = [] }: {
  endpoint: string;
  fields: [string, string, string][];
  success: string;
  extra?: React.ReactNode;
  clients?: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const body: Record<string, unknown> = {};
    for (const [name, , type] of fields) {
      const value = String(form.get(name) || "");
      if (!value && type !== "number") continue;
      if (name === "days") body.days = value.split(",").map((item) => item.trim()).filter(Boolean);
      else if (type === "number") body[name] = value ? Number(value) : undefined;
      else body[name] = value;
    }
    if (form.get("qrEnabled")) body.qrEnabled = true;
    try {
      await api(endpoint, { method: "POST", body: JSON.stringify(body) });
      setDone(true);
      event.currentTarget.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="grid gap-3 md:grid-cols-2" onSubmit={onSubmit}>
      {fields.map(([name, label, type]) => (
        <label key={name} className="grid gap-1 text-sm font-semibold text-[var(--navy)]">
          {label}
          {type === "textarea" ? <textarea name={name} className="rounded-xl border border-line px-3 py-2 font-normal" /> : type === "category" ? (
            <select name={name} className="rounded-xl border border-line px-3 py-2 font-normal">{COACHING_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select>
          ) : type === "delivery" ? (
            <select name={name} className="rounded-xl border border-line px-3 py-2 font-normal">{DELIVERY_MODES.map((item) => <option key={item}>{item}</option>)}</select>
          ) : type === "clients" ? (
            <select name={name} className="rounded-xl border border-line px-3 py-2 font-normal">{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select>
          ) : <input name={name} type={type === "text" ? "text" : type} className="rounded-xl border border-line px-3 py-2 font-normal" />}
        </label>
      ))}
      {extra}
      {error ? <p className="text-sm text-red-700 md:col-span-2">{error}</p> : null}
      <button className="bg-brand md:col-span-2" disabled={pending} type="submit">{pending ? "Saving…" : "Save"}</button>
      <SuccessModal isOpen={done} heading="Saved" message={success} primaryButtonText="Close" onPrimaryClick={() => { setDone(false); router.refresh(); }} />
    </form>
  );
}

export function AttendancePanel({ options }: { options: { id: string; label: string; type: string }[] }) {
  const [resource, setResource] = useState(options[0]?.id || "");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState<Roster | null>(null);
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [qr, setQr] = useState<{ qrDataUrl: string; expiresAt: string; occurrenceKey: string } | null>(null);
  const [done, setDone] = useState(false);
  const selected = options.find((option) => option.id === resource);

  async function load() {
    if (!selected) return;
    setError("");
    try {
      const result = await api<Roster>(`/api/fitness/trainer/roster?resourceType=${selected.type}&resourceId=${selected.id}&date=${date}`);
      setRoster(result);
      const next: Record<string, string> = {};
      for (const trainee of result.trainees) next[trainee.id] = trainee.mark?.status || "ABSENT";
      setStatuses(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the roster.");
    }
  }

  async function save() {
    if (!roster || !selected) return;
    try {
      await api("/api/fitness/trainer/attendance", {
        method: "POST",
        body: JSON.stringify({
          occurrenceKey: roster.occurrenceKey,
          resourceType: selected.type,
          resourceId: selected.id,
          rows: roster.trainees.map((trainee) => ({ memberId: trainee.id, status: statuses[trainee.id] || "ABSENT", purchaseId: trainee.memberships[0]?.id })),
        }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save attendance.");
    }
  }

  async function makeQr() {
    if (!selected) return;
    const result = await api<{ qrDataUrl: string; expiresAt: string; occurrenceKey: string }>("/api/fitness/trainer/qr", {
      method: "POST",
      body: JSON.stringify({ resourceType: selected.type, resourceId: selected.id, date }),
    });
    setQr(result);
  }

  const counts = roster?.trainees.reduce((sum, trainee) => {
    const status = statuses[trainee.id] || "ABSENT";
    sum.total += 1;
    if (status === "PRESENT") sum.present += 1;
    else if (status === "LATE") sum.late += 1;
    else if (status === "EXCUSED") sum.excused += 1;
    else sum.absent += 1;
    return sum;
  }, { total: 0, present: 0, absent: 0, late: 0, excused: 0 }) || { total: 0, present: 0, absent: 0, late: 0, excused: 0 };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select className="rounded-xl border border-line px-3 py-2" value={resource} onChange={(event) => setResource(event.target.value)}>
          {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
        </select>
        <input className="rounded-xl border border-line px-3 py-2" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        <button type="button" className="bg-brand" onClick={() => void load()}>Load roster</button>
        <button type="button" className="btn-secondary" onClick={() => void makeQr()}>Generate QR</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Total trainees" value={counts.total} />
        <Stat label="Present" value={counts.present} />
        <Stat label="Absent" value={counts.absent} />
        <Stat label="Late / Excused" value={counts.late + counts.excused} />
      </div>
      <p className="text-xs text-muted">Present and Late use one session credit. Absent and Excused do not. Saving the same status again does not deduct twice.</p>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {roster ? (
        <div className="grid gap-2">
          {roster.trainees.length === 0 ? <p className="text-sm text-muted">No enrolled trainees for this selection.</p> : roster.trainees.map((trainee) => (
            <div key={trainee.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
              <div>
                <p className="font-semibold">{trainee.name}</p>
                <p className="text-xs text-muted">{trainee.memberships[0] ? `${trainee.memberships[0].name} · ${trainee.memberships[0].remaining} remaining` : "No active package credit"}</p>
              </div>
              <select className="rounded-xl border border-line px-2 py-1 text-sm" value={statuses[trainee.id] || "ABSENT"} onChange={(event) => setStatuses((current) => ({ ...current, [trainee.id]: event.target.value }))}>
                <option value="PRESENT">P Present</option>
                <option value="ABSENT">A Absent</option>
                <option value="LATE">L Late</option>
                <option value="EXCUSED">E Excused</option>
              </select>
            </div>
          ))}
          <button type="button" className="bg-brand w-max" onClick={() => void save()}>Save Attendance</button>
        </div>
      ) : null}
      {qr ? (
        <div className="surface w-max p-4 text-center">
          <img src={qr.qrDataUrl} alt="Attendance QR code" className="h-64 w-64" />
          <p className="text-xs text-muted">Expires {new Date(qr.expiresAt).toLocaleTimeString("en-IN")}. One code works for every eligible member.</p>
          <button type="button" className="btn-secondary mt-2" onClick={() => void api("/api/fitness/trainer/qr/close", { method: "POST", body: JSON.stringify({ occurrenceKey: qr.occurrenceKey }) })}>End check-in window</button>
        </div>
      ) : null}
      <SuccessModal isOpen={done} heading="Attendance saved" message="Attendance and any eligible credit changes were saved." primaryButtonText="Close" onPrimaryClick={() => setDone(false)} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <article className="surface p-3"><p className="text-xs text-muted">{label}</p><p className="text-2xl font-black">{value}</p></article>;
}

type Roster = {
  occurrenceKey: string;
  trainees: { id: string; name: string; mark: { status: string } | null; memberships: { id: string; name: string; remaining: number }[] }[];
};

export function ReviewReply({ reviewId }: { reviewId: string }) {
  const router = useRouter();
  const [response, setResponse] = useState("");
  const [error, setError] = useState("");
  async function send() {
    try {
      await api(`/api/fitness/trainer/reviews/${reviewId}`, { method: "POST", body: JSON.stringify({ response }) });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the response.");
    }
  }
  return (
    <div className="mt-2 grid gap-2">
      <textarea className="rounded-xl border border-line p-2 text-sm" value={response} onChange={(event) => setResponse(event.target.value)} placeholder="Reply without changing the member's rating" />
      {error ? <p className="text-xs text-red-700">{error}</p> : null}
      <button type="button" className="btn-secondary w-max" onClick={() => void send()}>Submit response</button>
    </div>
  );
}

export function MemberBookForm({ trainerUserId, packages, sessions, classes }: {
  trainerUserId: string;
  packages: { id: string; name: string; priceMinor: number }[];
  sessions: { id: string; title: string }[];
  classes: { id: string; title: string }[];
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const kind = String(form.get("kind"));
    try {
      const result = await api<{ payment?: { id: string } | null; booking?: { id: string } }>("/api/fitness/member/book", {
        method: "POST",
        headers: { "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({
          trainerUserId,
          kind,
          packageId: String(form.get("packageId") || "") || undefined,
          sessionId: String(form.get("sessionId") || "") || undefined,
          classId: String(form.get("classId") || "") || undefined,
          date: String(form.get("date") || "") || undefined,
          time: String(form.get("time") || "") || undefined,
          mode: String(form.get("mode") || "") || undefined,
          membershipId: String(form.get("membershipId") || "") || undefined,
          goals: String(form.get("goals") || ""),
          requirements: String(form.get("requirements") || ""),
          acknowledgements: form.get("acknowledgements") === "on",
        }),
      });
      if (result.payment?.id) router.push(`/payments/checkout?orderId=${result.payment.id}`);
      else router.push("/fitness/my-bookings");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed.");
      setPending(false);
    }
  }

  return (
    <form className="grid gap-3" onSubmit={onSubmit}>
      <select name="kind" className="rounded-xl border border-line px-3 py-2" defaultValue="PACKAGE">
        <option value="PACKAGE">Fitness package</option>
        <option value="PERSONAL">Personal training session</option>
        <option value="SESSION">Upcoming coaching session</option>
        <option value="CLASS">Group fitness class</option>
      </select>
      <select name="packageId" className="rounded-xl border border-line px-3 py-2"><option value="">Package</option>{packages.map((item) => <option key={item.id} value={item.id}>{item.name} · ₹{(item.priceMinor / 100).toFixed(0)}</option>)}</select>
      <select name="sessionId" className="rounded-xl border border-line px-3 py-2"><option value="">Upcoming session</option>{sessions.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
      <select name="classId" className="rounded-xl border border-line px-3 py-2"><option value="">Group class</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
      <input name="date" type="date" className="rounded-xl border border-line px-3 py-2" />
      <input name="time" type="time" className="rounded-xl border border-line px-3 py-2" />
      <select name="mode" className="rounded-xl border border-line px-3 py-2"><option value="">Personal session mode</option><option value="ONLINE">Online</option><option value="IN_PERSON">In person</option></select>
      <input name="membershipId" className="rounded-xl border border-line px-3 py-2" placeholder="Membership id for a credit booking" />
      <textarea name="goals" className="rounded-xl border border-line px-3 py-2" placeholder="Fitness goal, optional" />
      <textarea name="requirements" className="rounded-xl border border-line px-3 py-2" placeholder="Special requirements, optional" />
      <label className="flex gap-2 text-sm"><input name="acknowledgements" type="checkbox" /> I accept the displayed price, schedule, and the coach&apos;s cancellation and refund policy.</label>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button className="bg-brand" disabled={pending} type="submit">{pending ? "Submitting…" : "Continue"}</button>
    </form>
  );
}

export function CheckInForm() {
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function scanFile(file: File) {
    const detector = "BarcodeDetector" in window ? new (window as unknown as { BarcodeDetector: new (opts: { formats: string[] }) => { detect: (source: ImageBitmap) => Promise<{ rawValue: string }[]> } }).BarcodeDetector({ formats: ["qr_code"] }) : null;
    if (!detector) {
      setError("Camera scanning is not available in this browser. Paste the check-in code instead.");
      return;
    }
    const bitmap = await createImageBitmap(file);
    const codes = await detector.detect(bitmap);
    if (!codes[0]?.rawValue) {
      setError("No QR code was found in that image.");
      return;
    }
    setToken(codes[0].rawValue);
  }

  async function submit() {
    setError("");
    try {
      const result = await api<{ remaining: number }>("/api/fitness/member/check-in", { method: "POST", body: JSON.stringify({ token }) });
      setMessage(`Check-in recorded. Remaining sessions: ${result.remaining}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check-in failed.");
    }
  }

  return (
    <div className="grid gap-3">
      <input className="rounded-xl border border-line px-3 py-2" value={token} onChange={(event) => setToken(event.target.value)} placeholder="Paste the check-in code" />
      <input type="file" accept="image/*" capture="environment" onChange={(event) => { const file = event.target.files?.[0]; if (file) void scanFile(file); }} />
      <button type="button" className="bg-brand w-max" onClick={() => void submit()}>Check in</button>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}

export function MemberBookingActions({ bookingId, proposed }: { bookingId: string; proposed: boolean }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  async function call(path: string, body: Record<string, unknown>) {
    try {
      await api(path, { method: "POST", body: JSON.stringify(body) });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the booking.");
    }
  }
  return (
    <div className="mt-2 grid gap-2">
      {proposed ? (
        <div className="flex gap-2">
          <button type="button" className="bg-brand" onClick={() => void call(`/api/fitness/member/bookings/${bookingId}/reschedule`, { accept: true })}>Accept new time</button>
          <button type="button" className="btn-secondary" onClick={() => void call(`/api/fitness/member/bookings/${bookingId}/reschedule`, { accept: false })}>Decline</button>
        </div>
      ) : null}
      <div className="flex gap-2">
        <input className="rounded-xl border border-line px-2 py-1 text-sm" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Cancellation reason" />
        <button type="button" className="btn-secondary" onClick={() => void call(`/api/fitness/member/bookings/${bookingId}/cancel`, { reason })}>Cancel</button>
      </div>
      {error ? <p className="text-xs text-red-700">{error}</p> : null}
    </div>
  );
}

export function ReviewComposer({ bookingId }: { bookingId: string }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  async function send() {
    try {
      await api("/api/fitness/member/reviews", { method: "POST", body: JSON.stringify({ bookingId, rating, comment }) });
      setMessage("Review submitted.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not submit the review.");
    }
  }
  return (
    <div className="mt-2 grid gap-2">
      <select className="rounded-xl border border-line px-2 py-1" value={rating} onChange={(event) => setRating(Number(event.target.value))}>{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value}</option>)}</select>
      <textarea className="rounded-xl border border-line p-2 text-sm" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Written feedback" />
      <button type="button" className="btn-secondary w-max" onClick={() => void send()}>Submit review</button>
      {message ? <p className="text-xs">{message}</p> : null}
    </div>
  );
}
