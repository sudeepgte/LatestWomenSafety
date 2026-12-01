"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Camera, CheckCircle2, QrCode, StopCircle, XCircle } from "lucide-react";
import { api } from "@/lib/api-client";

type ScanResponse = {
  outcome: "SUCCESS" | "WARNING" | "ERROR";
  code: string;
  message: string;
  attendee?: {
    name: string;
    email: string;
    ticketCode: string;
    bookingId: string;
    ticketType: string;
    quantity: number;
    checkedInAt: string;
  };
};

export function QrScannerPanel({
  events,
  defaultEventId,
}: {
  events: { id: string; title: string }[];
  defaultEventId?: string;
}) {
  const router = useRouter();
  const [selectedEventId, setSelectedEventId] = useState(defaultEventId || events[0]?.id || "");
  const [tokenInput, setTokenInput] = useState("");
  const [scanning, setScanning] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResponse | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  function stopCamera() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  async function verifyToken(rawToken: string) {
    if (!selectedEventId || !rawToken.trim() || scanning) return;
    setScanning(true);
    try {
      const res = await api<ScanResponse>("/api/women-events/host/scan", {
        method: "POST",
        body: JSON.stringify({ eventId: selectedEventId, token: rawToken.trim() }),
      });
      setResult(res);
      if (res.outcome === "SUCCESS") {
        router.refresh();
      }
    } catch (error) {
      setResult({
        outcome: "ERROR",
        code: "REQUEST_FAILED",
        message: error instanceof Error ? error.message : "ERROR – Invalid Ticket",
      });
    } finally {
      setScanning(false);
    }
  }

  async function startCamera() {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is not supported in this browser. Use manual ticket token entry below.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (el: HTMLVideoElement) => Promise<{ rawValue?: string }[]> } }).BarcodeDetector;
      if (Detector && videoRef.current) {
        const detector = new Detector({ formats: ["qr_code"] });
        const tick = async () => {
          if (!videoRef.current || !streamRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              const val = codes[0].rawValue;
              setTokenInput(val);
              stopCamera();
              await verifyToken(val);
              return;
            }
          } catch {
            // Continue scanning
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }
    } catch {
      setCameraError("Camera permission denied or unavailable. Enter the ticket QR token manually below.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="surface rounded-2xl border border-line p-6 space-y-4">
        <div>
          <label className="block text-xs font-bold text-[var(--navy)]">Select Approved Event</label>
          <select
            value={selectedEventId}
            onChange={(e) => {
              setSelectedEventId(e.target.value);
              setResult(null);
            }}
            className="mt-1.5 min-h-[42px] w-full sm:max-w-md rounded-xl border border-line bg-white px-3 text-sm"
          >
            {events.length === 0 ? <option value="">No approved events available</option> : null}
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!cameraActive ? (
            <button
              type="button"
              disabled={!selectedEventId}
              onClick={startCamera}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--navy)] px-4 py-2.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              <Camera className="h-4 w-4" /> Start Camera Scanner
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700"
            >
              <StopCircle className="h-4 w-4" /> Stop Camera
            </button>
          )}
        </div>

        {cameraError ? <p className="text-xs font-medium text-amber-700">{cameraError}</p> : null}

        {cameraActive ? (
          <div className="overflow-hidden rounded-xl border border-line bg-black max-w-md">
            <video ref={videoRef} className="w-full h-64 object-cover" muted playsInline />
          </div>
        ) : null}

        <form
          className="border-t border-line pt-4 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void verifyToken(tokenInput);
          }}
        >
          <label htmlFor="qr-token-input" className="block text-xs font-bold text-[var(--navy)]">
            QR Ticket Verification Token
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="qr-token-input"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Paste or scan QR token (e.g. FDF-...)"
              className="min-h-[42px] flex-1 rounded-xl border border-line bg-white px-3 text-sm font-mono"
            />
            <button
              type="submit"
              disabled={scanning || !selectedEventId || !tokenInput.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-5 py-2.5 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] disabled:opacity-50"
            >
              <QrCode className="h-4 w-4" />
              {scanning ? "Verifying..." : "Verify & Check In"}
            </button>
          </div>
        </form>
      </div>

      {result ? (
        <div
          role="status"
          className={`rounded-2xl border p-5 space-y-2 ${
            result.outcome === "SUCCESS"
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : result.outcome === "WARNING"
                ? "border-amber-300 bg-amber-50 text-amber-900"
                : "border-rose-300 bg-rose-50 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-2 font-black text-base">
            {result.outcome === "SUCCESS" ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            ) : result.outcome === "WARNING" ? (
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            ) : (
              <XCircle className="h-5 w-5 text-rose-600" />
            )}
            <span>{result.message}</span>
          </div>
          {result.attendee ? (
            <div className="grid gap-1 text-xs pt-1 sm:grid-cols-2">
              <div><strong>Attendee:</strong> {result.attendee.name} ({result.attendee.email})</div>
              <div><strong>Ticket ID:</strong> <span className="font-mono">{result.attendee.ticketCode}</span></div>
              <div><strong>Booking ID:</strong> <span className="font-mono">{result.attendee.bookingId}</span></div>
              <div><strong>Pass:</strong> {result.attendee.ticketType} × {result.attendee.quantity}</div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
