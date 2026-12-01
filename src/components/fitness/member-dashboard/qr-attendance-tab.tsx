"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import jsQR from "jsqr";
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  KeyRound,
  QrCode,
  ShieldAlert,
  Sparkles,
  Upload,
  VideoOff,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import {
  computeDashboardStats,
  evaluateMembershipEligibility,
  type MemberFitnessDashboardPayload,
} from "@/lib/fitness-member-dashboard";
import { formatWhen } from "@/lib/time";
import { useToasts } from "@/components/ui/toast";
import { AttendanceStatusPill } from "@/components/fitness/member-dashboard/shared-badges";

type ScannerMode = "CAMERA" | "UPLOAD" | "CODE";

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
      // Fall through cleanly to jsQR canvas decoder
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

export function QrAttendanceTab({ data }: { data: MemberFitnessDashboardPayload }) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const stats = useMemo(() => computeDashboardStats(data), [data]);

  // Scanner & Check-In Console state
  const [mode, setMode] = useState<ScannerMode>("CODE");
  const [token, setToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [resultError, setResultError] = useState<string | null>(null);

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStatus, setCameraStatus] = useState<string | null>(null);

  // Attendance log filters & pagination
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const submitCheckIn = useCallback(
    async (rawCode?: string) => {
      const value = (rawCode ?? token).trim();
      if (value.length < 6) {
        setResultError("Enter or scan a valid check-in QR code or package code (e.g. PKG-FIT-XXXXXX).");
        return;
      }
      setResultError(null);
      setResultMessage(null);
      setSubmitting(true);
      try {
        const res = await api<{ checkedIn: boolean; remaining: number; isUnlimited: boolean }>(
          "/api/fitness/member/check-in",
          {
            method: "POST",
            body: JSON.stringify({ token: value }),
          },
        );
        const msg = res.isUnlimited
          ? "Check-in verified! Your Unlimited membership remains active."
          : `Check-in verified! 1 credit applied — ${res.remaining} session credit${res.remaining === 1 ? "" : "s"} remaining.`;
        setResultMessage(msg);
        push(msg, "ok");
        setToken("");
        router.refresh();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Check-in could not be completed.";
        setResultError(msg);
      } finally {
        setSubmitting(false);
      }
    },
    [push, router, token],
  );

  async function startCamera() {
    setResultError(null);
    setResultMessage(null);
    setCameraStatus(null);

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraStatus("Camera scanning is unavailable in this browser/device. Upload a QR image or enter your package code below.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setCameraStatus("Point your camera at the studio check-in QR code.");

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
        const scanCanvas = document.createElement("canvas");
        const scanTick = () => {
          const video = videoRef.current;
          if (!streamRef.current || !video) return;
          if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
            scanCanvas.width = video.videoWidth;
            scanCanvas.height = video.videoHeight;
            const ctx = scanCanvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(video, 0, 0, scanCanvas.width, scanCanvas.height);
              const imgData = ctx.getImageData(0, 0, scanCanvas.width, scanCanvas.height);
              const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
                inversionAttempts: "dontInvert",
              });
              if (decoded?.data) {
                stopCamera();
                setToken(decoded.data);
                push("QR code scanned cleanly!", "ok");
                void submitCheckIn(decoded.data);
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanTick);
        };
        rafRef.current = requestAnimationFrame(scanTick);
      });
    } catch {
      stopCamera();
      setCameraStatus(
        "Camera permission was declined or no camera is connected. You can upload a QR screenshot or type your package code instead.",
      );
    }
  }

  async function handleFileUpload(file: File) {
    setResultError(null);
    setResultMessage(null);
    try {
      const bitmap = await createImageBitmap(file);
      const raw = await decodeQrFromImageBitmap(bitmap);
      bitmap.close?.();
      if (!raw) {
        setResultError("No QR code could be detected in that image. Try a clearer photo or enter the package code manually.");
        return;
      }
      setToken(raw);
      push(`Decoded QR code: ${raw}`, "ok");
    } catch {
      setResultError("Could not read that image file. Please try PNG/JPG or enter your code manually.");
    }
  }

  const filteredAttendance = useMemo(() => {
    return data.attendance.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      const dateStr = (item.checkInAt || item.createdAt).slice(0, 10);
      if (fromDate && dateStr < fromDate) return false;
      if (toDate && dateStr > toDate) return false;
      return true;
    });
  }, [data.attendance, statusFilter, fromDate, toDate]);

  const pageCount = Math.max(1, Math.ceil(filteredAttendance.length / pageSize));
  const pagedRows = useMemo(
    () => filteredAttendance.slice((page - 1) * pageSize, page * pageSize),
    [filteredAttendance, page],
  );

  const quickCodePasses = useMemo(() => data.memberships.slice(0, 4), [data.memberships]);

  return (
    <div className="space-y-6">
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Left 5 cols: Multi-mode Check-In Scanner */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
          <div>
            <h2 className="text-base font-black text-[var(--navy)]">Studio QR & Code Check-In</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Scan your coach&apos;s live QR screen or check in using your saved package reference code.
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 text-[11px] font-bold">
            {(
              [
                { key: "CODE", label: "Code", icon: KeyRound },
                { key: "CAMERA", label: "Camera", icon: Camera },
                { key: "UPLOAD", label: "Upload QR", icon: Upload },
              ] as const
            ).map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (key !== "CAMERA") stopCamera();
                  setMode(key);
                  setResultError(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition-colors ${
                  mode === key
                    ? "bg-white text-[var(--navy)] shadow-2xs"
                    : "text-slate-600 hover:text-[var(--navy)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                {label}
              </button>
            ))}
          </div>

          {mode === "CAMERA" ? (
            <div className="space-y-3">
              {cameraActive ? (
                <div className="relative overflow-hidden rounded-2xl border border-rose-200 bg-slate-950 aspect-[4/3]">
                  <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
                  <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-rose-400/80" />
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-slate-900/80 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-600"
                  >
                    <VideoOff className="h-3.5 w-3.5" /> Stop Camera
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center space-y-3">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--rose-soft)] text-[var(--primary-button)]">
                    <Camera className="h-5 w-5" />
                  </div>
                  <p className="text-xs text-slate-600">
                    Camera permission is requested only when you start scanning. Rear camera is preferred on mobile devices.
                  </p>
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    <Camera className="h-3.5 w-3.5" /> Start Camera Scanner
                  </button>
                </div>
              )}
              {cameraStatus ? <p className="text-xs text-slate-600">{cameraStatus}</p> : null}
            </div>
          ) : null}

          {mode === "UPLOAD" ? (
            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-6 text-center cursor-pointer hover:border-[var(--rose-border)] hover:bg-[var(--rose-soft)]/40 transition-colors">
              <QrCode className="h-7 w-7 text-[var(--primary-button)] mb-2" />
              <span className="text-xs font-bold text-[var(--navy)]">Choose a QR Image to Scan</span>
              <span className="mt-1 text-[11px] text-slate-500">Supports PNG, JPG, or studio screen screenshots</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileUpload(file);
                }}
              />
            </label>
          ) : null}

          {/* Manual / Decoded Token Submit */}
          <div className="space-y-3 pt-1">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Package or Session Check-In Code
              </label>
              <input
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste session token or PKG-FIT-XXXXXX"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-xs font-semibold text-[var(--navy)]"
              />
            </div>

            {quickCodePasses.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Quick-fill from your memberships
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {quickCodePasses.map((m) => {
                    const elig = evaluateMembershipEligibility(m);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setToken(m.reference);
                          setResultError(null);
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-mono font-bold transition-colors ${
                          elig.eligible
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                            : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                        }`}
                        title={elig.reasonMessage}
                      >
                        {m.reference}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <button
              type="button"
              disabled={submitting || !token.trim()}
              onClick={() => void submitCheckIn()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary-button)] py-2.5 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? "Verifying Check-In..." : "Verify & Check In"}
            </button>

            {resultMessage ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{resultMessage}</span>
              </div>
            ) : null}

            {resultError ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800 flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{resultError}</span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Right 7 cols: Attendance Workspace & Filtered History */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-black text-[var(--navy)]">Attendance Log & Credit Deductions</h2>
              <p className="text-xs text-slate-500">
                Idempotent check-in records — duplicate scans on the same occurrence never double-deduct credits.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
              <span className="whitespace-nowrap rounded-xl bg-slate-100 px-3 py-1.5 font-bold text-[var(--navy)] tabular-nums">
                {stats.verifiedCheckIns} Verified
              </span>
              <span className="whitespace-nowrap rounded-xl bg-[var(--rose-soft)] border border-[var(--rose-border)] px-3 py-1.5 font-bold text-[var(--primary-button)] tabular-nums">
                {stats.hasActiveUnlimited ? "Unlimited Left" : `${stats.usableRemainingCredits} Credits Left`}
              </span>
            </div>
          </div>

          {/* Filter Strip */}
          <div className="flex flex-wrap items-end gap-2.5 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)]"
              >
                <option value="ALL">All Records</option>
                <option value="PRESENT">Present</option>
                <option value="LATE">Late</option>
                <option value="ABSENT">Absent</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500">From</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[var(--navy)]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500">To</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[var(--navy)]"
              />
            </div>
            {statusFilter !== "ALL" || fromDate || toDate ? (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("ALL");
                  setFromDate("");
                  setToDate("");
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <X className="h-3.5 w-3.5" /> Clear
              </button>
            ) : null}
          </div>

          {/* Timeline Rows */}
          {filteredAttendance.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-10 px-4 text-center">
              <Clock className="mx-auto h-7 w-7 text-slate-400 mb-2" />
              <p className="text-sm font-bold text-[var(--navy)]">No Attendance Records Found</p>
              <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
                {data.attendance.length === 0
                  ? "Check in using your coach's session QR or active package code to log your first verified attendance."
                  : "No attendance records match the chosen date or status filter."}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {pagedRows.map((mark) => (
                <div
                  key={mark.id}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[var(--navy)]">{mark.resourceTitle}</span>
                      <AttendanceStatusPill status={mark.status} />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Coach {mark.trainerName} · {formatWhen(mark.checkInAt || mark.createdAt)} · Method:{" "}
                      <span className="font-mono font-semibold text-slate-700">{mark.method}</span>
                    </p>
                    {mark.remarks ? <p className="text-[11px] italic text-slate-500">&ldquo;{mark.remarks}&rdquo;</p> : null}
                  </div>
                  <span
                    className={`self-start sm:self-center rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
                      mark.creditApplied
                        ? "bg-[var(--rose-soft)] border border-[var(--rose-border)] text-[var(--primary-button)]"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {mark.creditApplied ? "1 Credit Deducted" : "No Credit Deducted"}
                  </span>
                </div>
              ))}
            </div>
          )}

          {filteredAttendance.length > pageSize ? (
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
              <span>
                Page <strong className="text-[var(--navy)]">{page}</strong> of{" "}
                <strong className="text-[var(--navy)]">{pageCount}</strong> ({filteredAttendance.length} total)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-[var(--navy)] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </button>
                <button
                  type="button"
                  disabled={page >= pageCount}
                  onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-[var(--navy)] disabled:opacity-40"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-slate-200/70 bg-slate-50 px-3.5 py-2.5 flex items-center gap-2 text-[11px] text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-[var(--primary-button)] shrink-0" />
            <span>
              Your recent attendance date:{" "}
              <strong className="text-[var(--navy)]">
                {data.attendance[0] ? formatWhen(data.attendance[0].checkInAt || data.attendance[0].createdAt) : "Not yet recorded"}
              </strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
