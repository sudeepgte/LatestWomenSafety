"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { useRouter } from "next/navigation";
import { AlertCircle, Camera, CheckCircle2, KeyRound, MessageSquareWarning, QrCode, Upload, VideoOff, X } from "lucide-react";
import { api } from "@/lib/api-client";
import type { BatchUpcomingSlot } from "@/lib/martial-arts";

type ScannerMode = "CODE" | "UPLOAD" | "CAMERA";

async function decodeQrFromImageBitmap(bitmap: ImageBitmap): Promise<string | null> {
  if (typeof window !== "undefined" && "BarcodeDetector" in window) {
    try {
      const Detector = (
        window as unknown as {
          BarcodeDetector: new (opts: { formats: string[] }) => {
            detect: (source: ImageBitmap) => Promise<{ rawValue?: string }[]>;
          };
        }
      ).BarcodeDetector;
      const detector = new Detector({ formats: ["qr_code"] });
      const codes = await detector.detect(bitmap);
      if (codes[0]?.rawValue) return codes[0].rawValue;
    } catch {
      // Fall back to jsQR canvas decode
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const decoded = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: "attemptBoth" });
  return decoded?.data ?? null;
}

export function ReviewForm({ centreId }: { centreId: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="mt-4 space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending) return;
        if (comment.trim().length < 10) {
          setIsError(true);
          setMessage("Please write at least 10 characters in your review.");
          return;
        }
        setPending(true);
        setIsError(false);
        setMessage("");
        try {
          await api("/api/martial-arts/reviews", { method: "POST", body: JSON.stringify({ centreId, rating, comment }) });
          setMessage("Review submitted. Thank you for sharing your experience.");
          setComment("");
          router.refresh();
        } catch (error) {
          setIsError(true);
          setMessage(error instanceof Error ? error.message : "Review was not saved.");
        } finally {
          setPending(false);
        }
      }}
    >
      <p className="text-sm font-semibold text-[#0f172a]">Write a review after you have attended</p>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            type="button"
            key={value}
            className={`h-8 w-8 rounded-full text-xs font-bold ${rating >= value ? "bg-[#f43f5e] text-white" : "bg-[#ffe4e6] text-[#9f1239]"}`}
            onClick={() => setRating(value)}
          >
            {value}
          </button>
        ))}
      </div>
      <textarea
        className="w-full rounded-xl border border-[#e2e8f0] p-2.5 text-sm"
        minLength={10}
        maxLength={1000}
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        placeholder="Share your feedback about instruction quality, safety, and discipline training…"
      />
      <p className="text-xs text-[#64748b]">{comment.length}/1000</p>
      <button disabled={pending} className="rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" type="submit">
        {pending ? "Submitting…" : "Submit review"}
      </button>
      {message ? (
        <p role={isError ? "alert" : "status"} className={`text-sm font-semibold ${isError ? "text-[#e11d48]" : "text-emerald-700"}`}>
          {message}
        </p>
      ) : null}
    </form>
  );
}

export function ApplyForm({
  batchId,
  trial,
  upcomingSlots = [],
}: {
  batchId: string;
  trial: boolean;
  upcomingSlots?: BatchUpcomingSlot[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [declarations, setDeclarations] = useState(false);
  const [today, setToday] = useState("");
  const [proposedStart, setProposedStart] = useState("");
  useEffect(() => {
    setToday(new Date().toISOString().slice(0, 10));
  }, []);

  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending) return;
        const form = new FormData(event.currentTarget);
        const emergencyPhone = String(form.get("emergencyPhone") || "").trim();
        if (emergencyPhone && !/^(?:\+91|91)?[6789]\d{9}$/.test(emergencyPhone.replace(/[\s()-]/g, ""))) {
          setError("Enter a valid 10-digit emergency phone number (or leave blank).");
          return;
        }
        setPending(true);
        setError("");
        try {
          await api("/api/martial-arts/applications", {
            method: "POST",
            body: JSON.stringify({
              batchId,
              proposedStart: String(form.get("proposedStart") || proposedStart),
              experience: form.get("experience"),
              goal: form.get("goal"),
              motivation: form.get("motivation"),
              medical: form.get("medical"),
              allergies: form.get("allergies"),
              injuryNotes: form.get("injuryNotes"),
              emergencyName: form.get("emergencyName"),
              emergencyPhone,
              declarations,
              trial: form.get("trial") === "on",
            }),
          });
          router.push("/centres/my-enrollments?tab=bookings");
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Application was not submitted.");
        } finally {
          setPending(false);
        }
      }}
    >
      {upcomingSlots.length > 0 ? (
        <div className="space-y-1.5 rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/50 p-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#9f1239]">
            Available Live Slots (click to pick date)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {upcomingSlots.map((slot) => {
              const selected = proposedStart === slot.date;
              return (
                <button
                  key={slot.date}
                  type="button"
                  onClick={() => setProposedStart(slot.date)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? "border-[#f43f5e] bg-[#f43f5e] text-white"
                      : "border-[#fecdd3] bg-white text-[#9f1239] hover:bg-[#fff1f2]"
                  }`}
                >
                  {slot.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      <label className="block text-sm font-semibold">
        Proposed start date <span className="text-[#f43f5e]">*</span>
        <input
          type="date"
          name="proposedStart"
          min={today || undefined}
          value={proposedStart}
          onChange={(e) => setProposedStart(e.target.value)}
          required
          className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm"
        />
      </label>
      <label className="block text-sm font-semibold">Previous experience<textarea name="experience" className="mt-1 w-full rounded-xl border border-[#e2e8f0] p-2 text-sm" /></label>
      <label className="block text-sm font-semibold">Training goal<textarea name="goal" className="mt-1 w-full rounded-xl border border-[#e2e8f0] p-2 text-sm" /></label>
      <label className="block text-sm font-semibold">Motivation<textarea name="motivation" className="mt-1 w-full rounded-xl border border-[#e2e8f0] p-2 text-sm" /></label>
      <label className="block text-sm font-semibold">Relevant medical notes<textarea name="medical" className="mt-1 w-full rounded-xl border border-[#e2e8f0] p-2 text-sm" placeholder="Optional. Share only what the centre needs for safe participation." /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold">Allergies<input name="allergies" className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" /></label>
        <label className="block text-sm font-semibold">Injury notes<input name="injuryNotes" className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" /></label>
        <label className="block text-sm font-semibold">Emergency contact<input name="emergencyName" className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" /></label>
        <label className="block text-sm font-semibold">Emergency phone<input name="emergencyPhone" className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" placeholder="10-digit number" /></label>
      </div>
      {trial ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="trial" /> Request the free demonstration instead of paid enrollment</label> : null}
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={declarations} onChange={(event) => setDeclarations(event.target.checked)} /> I confirm this information is accurate and understand payment is collected only after the centre approves the application. Under-18 enrollment is not available.</label>
      {error ? <p role="alert" className="rounded-xl bg-[#fff1f2] px-3 py-2 text-sm font-semibold text-[#e11d48]">{error}</p> : null}
      <button disabled={pending} className="rounded-xl bg-[#f43f5e] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60" type="submit">{pending ? "Submitting…" : "Submit application"}</button>
    </form>
  );
}

export function CheckInForm() {
  const router = useRouter();
  const [mode, setMode] = useState<ScannerMode>("CODE");
  const [token, setToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStatus, setCameraStatus] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const submitToken = useCallback(async (raw: string) => {
    const clean = raw.trim();
    if (!clean) {
      setError("Enter or scan a valid session attendance token first.");
      return;
    }
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      const res = await api<{ recorded: boolean; date: string; batch: string }>("/api/martial-arts/check-in", {
        method: "POST",
        body: JSON.stringify({ token: clean }),
      });
      setMessage(`Attendance recorded for ${res.batch} (${res.date}).`);
      setToken("");
      stopCamera();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check-in failed.");
    } finally {
      setSubmitting(false);
    }
  }, [router, stopCamera]);

  async function startCamera() {
    setError("");
    setMessage("");
    setCameraStatus("Requesting camera access…");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraStatus(null);
      setError("Camera access is not supported in this browser. Upload the QR image or paste the session code instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setCameraActive(true);
      setCameraStatus("Align the centre's session QR code inside the camera preview…");
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      let busy = false;
      const scanFrame = () => {
        if (!streamRef.current || !videoRef.current) return;
        if (videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA && ctx && !busy) {
          canvas.width = videoRef.current.videoWidth;
          canvas.height = videoRef.current.videoHeight;
          ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: "attemptBoth" });
          if (code?.data) {
            busy = true;
            setToken(code.data);
            void submitToken(code.data);
            return;
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      stopCamera();
      setCameraStatus(null);
      setError(
        err instanceof Error && err.name === "NotAllowedError"
          ? "Camera permission was denied. Upload the QR image or enter the session token manually."
          : "No working camera detected. Upload the session QR PNG or paste the session token instead.",
      );
    }
  }

  async function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setMessage("");
    try {
      const bitmap = await createImageBitmap(file);
      const decoded = await decodeQrFromImageBitmap(bitmap);
      bitmap.close();
      if (!decoded) {
        setError("Could not detect a valid QR code in that image. Upload a crisp session QR PNG or paste the token manually.");
        return;
      }
      setToken(decoded);
      await submitToken(decoded);
    } catch {
      setError("Could not read image file. Upload a valid PNG or JPG containing the session QR code.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[
          { id: "CODE", label: "Enter Code", icon: KeyRound },
          { id: "UPLOAD", label: "Upload QR Image", icon: Upload },
          { id: "CAMERA", label: "Scan with Camera", icon: Camera },
        ].map((item) => {
          const Icon = item.icon;
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id !== "CAMERA") stopCamera();
                setError("");
                setMode(item.id as ScannerMode);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                active ? "bg-[#0f172a] text-white" : "border border-[#e2e8f0] bg-white text-[#334155] hover:bg-[#f8fafc]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {error ? (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-3 text-xs font-semibold text-[#e11d48]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> <span>{error}</span>
        </div>
      ) : null}
      {message ? (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> <span>{message}</span>
        </div>
      ) : null}

      {mode === "CODE" ? (
        <form
          className="space-y-2.5"
          onSubmit={(event) => {
            event.preventDefault();
            void submitToken(token);
          }}
        >
          <label className="block text-xs font-bold uppercase tracking-wide text-[#334155]">
            Session Code or QR String
            <textarea
              className="mt-1.5 w-full rounded-xl border border-[#e2e8f0] p-2.5 font-mono text-xs"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              placeholder="Paste the session code (e.g. fdf-ma:... or token) shown by your instructor"
            />
          </label>
          <button disabled={submitting} className="rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white disabled:opacity-60" type="submit">
            {submitting ? "Checking in…" : "Check in now"}
          </button>
        </form>
      ) : null}

      {mode === "UPLOAD" ? (
        <div className="rounded-2xl border border-dashed border-[#fecdd3] bg-[#fff1f2]/40 p-5 text-center">
          <QrCode className="mx-auto h-8 w-8 text-[#e11d48]" />
          <p className="mt-2 text-sm font-semibold text-[#0f172a]">Upload Session QR Code Image</p>
          <p className="mt-1 text-xs text-[#64748b]">Select a PNG or JPG screenshot of your instructor&apos;s active session QR code.</p>
          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white">
            <Upload className="h-3.5 w-3.5" />
            <span>{submitting ? "Verifying QR…" : "Choose QR Image"}</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={handleFileUpload} />
          </label>
        </div>
      ) : null}

      {mode === "CAMERA" ? (
        <div className="space-y-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#334155]">{cameraStatus || "Start your device camera to scan the session QR."}</p>
            {cameraActive ? (
              <button type="button" onClick={stopCamera} className="inline-flex items-center gap-1 rounded-lg border bg-white px-2.5 py-1 text-xs font-bold text-[#e11d48]">
                <X className="h-3.5 w-3.5" /> Stop Camera
              </button>
            ) : (
              <button type="button" onClick={startCamera} className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f172a] px-3.5 py-2 text-xs font-bold text-white">
                <Camera className="h-3.5 w-3.5" /> Start Camera Scanner
              </button>
            )}
          </div>
          {cameraActive ? (
            <video ref={videoRef} muted playsInline className="aspect-video w-full max-w-md rounded-xl border bg-black object-cover" />
          ) : (
            <div className="flex items-center gap-2 text-xs text-[#64748b]">
              <VideoOff className="h-4 w-4" />
              <span>Camera inactive. Use &ldquo;Enter Code&rdquo; or &ldquo;Upload QR Image&rdquo; anytime if camera access is blocked.</span>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function PayButton({ enrollmentId }: { enrollmentId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="inline-flex flex-col gap-1">
      <button
        disabled={pending}
        className="rounded-xl bg-[#f43f5e] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-60"
        type="button"
        onClick={async () => {
          setPending(true);
          setError("");
          try {
            const order = await api<{ id: string }>(`/api/martial-arts/applications/${enrollmentId}/pay`, { method: "POST" });
            router.push(`/payments/checkout?orderId=${order.id}`);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not open checkout.");
            setPending(false);
          }
        }}
      >
        {pending ? "Opening…" : "Complete payment"}
      </button>
      {error ? <p role="alert" className="text-xs font-semibold text-[#e11d48]">{error}</p> : null}
    </div>
  );
}

export function WithdrawApplicationButton({ enrollmentId }: { enrollmentId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      disabled={pending}
      type="button"
      onClick={async () => {
        if (!confirm("Withdraw this pending enrollment application?")) return;
        setPending(true);
        try {
          await api(`/api/martial-arts/applications/${enrollmentId}/withdraw`, { method: "POST" });
          router.refresh();
        } finally {
          setPending(false);
        }
      }}
      className="rounded-xl border border-[#fecdd3] px-3 py-2 text-xs font-bold text-[#e11d48] hover:bg-[#fff1f2] disabled:opacity-60"
    >
      {pending ? "Withdrawing…" : "Withdraw application"}
    </button>
  );
}

type ComplaintItem = {
  id: string;
  subject: string;
  description: string;
  status: string;
  centreName: string | null;
  reference: string | null;
  resolutionNote: string | null;
  createdAt: string;
};

export function MartialComplaintSection({
  enrollments,
  initialComplaints,
}: {
  enrollments: { id: string; reference: string | null; batchName: string; centreName: string }[];
  initialComplaints: ComplaintItem[];
}) {
  const [items, setItems] = useState<ComplaintItem[]>(initialComplaints);
  const [enrollmentId, setEnrollmentId] = useState(enrollments[0]?.id || "");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    setStatusMsg("");
    try {
      const created = await api<ComplaintItem>("/api/martial-arts/complaints", {
        method: "POST",
        body: JSON.stringify({
          enrollmentId: enrollmentId || undefined,
          subject,
          description,
        }),
      });
      setItems((prev) => [created, ...prev]);
      setSubject("");
      setDescription("");
      setStatusMsg("Your Martial Arts complaint was submitted to administrators.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit complaint.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#e2e8f0] bg-white p-5 space-y-4">
      <div className="flex items-center gap-2">
        <MessageSquareWarning className="h-5 w-5 text-[#e11d48]" />
        <div>
          <h2 className="font-bold text-[#0f172a]">Report Issue or Complaint</h2>
          <p className="text-xs text-[#64748b]">Raise safety, scheduling, attendance, or centre concerns directly with Fight D Fear administrators.</p>
        </div>
      </div>

      {error ? <p role="alert" className="rounded-xl bg-[#fff1f2] p-3 text-xs font-semibold text-[#e11d48]">{error}</p> : null}
      {statusMsg ? <p role="status" className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">{statusMsg}</p> : null}

      <form className="grid gap-3 md:grid-cols-2" onSubmit={submit}>
        <label className="block text-xs font-bold uppercase tracking-wide text-[#334155]">
          Related Enrollment (Optional)
          <select value={enrollmentId} onChange={(e) => setEnrollmentId(e.target.value)} className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm font-normal">
            <option value="">General Martial Arts inquiry</option>
            {enrollments.map((en) => (
              <option key={en.id} value={en.id}>{en.centreName} · {en.batchName} ({en.reference || en.id.slice(0, 6)})</option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-bold uppercase tracking-wide text-[#334155]">
          Subject <span className="text-[#f43f5e]">*</span>
          <input required minLength={4} maxLength={100} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Attendance discrepancy or instructor Conduct" className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm font-normal" />
        </label>
        <label className="block text-xs font-bold uppercase tracking-wide text-[#334155] md:col-span-2">
          Details <span className="text-[#f43f5e]">*</span>
          <textarea required minLength={10} maxLength={3000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe dates, session details, and what resolution you need…" className="mt-1 min-h-24 w-full rounded-xl border border-[#e2e8f0] p-3 text-sm font-normal" />
        </label>
        <div className="md:col-span-2">
          <button disabled={pending} type="submit" className="rounded-xl bg-[#0f172a] px-4 py-2 text-xs font-bold text-white disabled:opacity-60">
            {pending ? "Submitting…" : "Submit Complaint"}
          </button>
        </div>
      </form>

      {items.length > 0 ? (
        <div className="space-y-2 border-t border-[#e2e8f0] pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#64748b]">Submitted Complaints ({items.length})</h3>
          {items.map((item) => (
            <article key={item.id} className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-[#0f172a]">{item.subject}</p>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  item.status === "RESOLVED" || item.status === "CLOSED"
                    ? "bg-emerald-50 text-emerald-700"
                    : item.status === "IN_PROGRESS"
                      ? "bg-amber-50 text-amber-800"
                      : "bg-[#fff1f2] text-[#e11d48]"
                }`}>
                  {item.status.replaceAll("_", " ")}
                </span>
              </div>
              {item.centreName ? <p className="text-xs text-[#64748b]">{item.centreName}{item.reference ? ` · Ref ${item.reference}` : ""}</p> : null}
              <p className="mt-1.5 text-xs text-[#334155]">{item.description}</p>
              {item.resolutionNote ? (
                <p className="mt-2 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs text-emerald-800">
                  <strong>Admin Response:</strong> {item.resolutionNote}
                </p>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
