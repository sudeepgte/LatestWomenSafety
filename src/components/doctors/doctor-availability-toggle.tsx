"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiClientError } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import type { DoctorAvailabilitySnapshot } from "@/server/services/doctor-availability-service";

const CHANNEL_NAME = "fdf-doctor-availability";

export function DoctorAvailabilityToggle({
  initialSnapshot,
}: {
  initialSnapshot: DoctorAvailabilitySnapshot;
}) {
  const pushToast = useToasts((s) => s.push);
  const [snapshot, setSnapshot] = useState<DoctorAvailabilitySnapshot>(initialSnapshot);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);

  const broadcastLocal = useCallback((next: DoctorAvailabilitySnapshot) => {
    try {
      if (typeof BroadcastChannel !== "undefined") {
        const ch = new BroadcastChannel(CHANNEL_NAME);
        ch.postMessage(next);
        ch.close();
      }
    } catch {
      // ignore BroadcastChannel errors
    }
  }, []);

  // Multi-tab BroadcastChannel sync + heartbeat tracking
  useEffect(() => {
    let ch: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        ch = new BroadcastChannel(CHANNEL_NAME);
        ch.onmessage = (event) => {
          const incoming = event.data as DoctorAvailabilitySnapshot | undefined;
          if (incoming?.doctorUserId === initialSnapshot.doctorUserId) {
            setSnapshot(incoming);
          }
        };
      }
    } catch {
      // ignore
    }

    const sendHeartbeat = async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      try {
        const next = await api<DoctorAvailabilitySnapshot>("/api/doctors/provider/heartbeat", {
          method: "POST",
          body: JSON.stringify({ active: true }),
        });
        setSnapshot(next);
      } catch {
        // silent heartbeat failure
      }
    };

    void sendHeartbeat();
    const interval = setInterval(() => {
      void sendHeartbeat();
    }, 20_000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void sendHeartbeat();
      }
    };
    const onUnload = () => {
      try {
        if (typeof navigator !== "undefined" && navigator.sendBeacon) {
          navigator.sendBeacon(
            "/api/doctors/provider/heartbeat",
            new Blob([JSON.stringify({ active: false })], { type: "application/json" }),
          );
        }
      } catch {
        // ignore
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onUnload);
    window.addEventListener("beforeunload", onUnload);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onUnload);
      window.removeEventListener("beforeunload", onUnload);
      ch?.close();
    };
  }, [initialSnapshot.doctorUserId]);

  async function handleToggle() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);

    const prevSnapshot = snapshot;
    const nextOnline = !snapshot.manualOnline;

    // Optimistic update
    setSnapshot((prev) => ({
      ...prev,
      manualOnline: nextOnline,
      effectiveStatus: nextOnline && !prev.isBlockedToday && prev.withinWorkingHours ? (prev.inActiveConsultation ? "BUSY" : "ONLINE") : "OFFLINE",
    }));

    try {
      const updated = await api<DoctorAvailabilitySnapshot>("/api/doctors/provider/online-status", {
        method: "POST",
        body: JSON.stringify({ online: nextOnline }),
      });
      setSnapshot(updated);
      broadcastLocal(updated);

      if (nextOnline) {
        pushToast(
          "You are now online. Eligible members can request immediate consultations during your available hours.",
          "ok",
        );
      } else {
        pushToast(
          "You are now offline. Your existing scheduled appointments remain unaffected.",
          "ok",
        );
      }
    } catch (err) {
      setSnapshot(prevSnapshot);
      if (err instanceof ApiClientError && err.status === 401) {
        pushToast("Your Doctor Portal session has expired. Please sign in again.", "err");
        window.location.href = "/doctors/login";
        return;
      }
      const msg = err instanceof Error ? err.message : "Could not update your availability status. Previous status restored.";
      pushToast(msg, "err");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  const isManualOnline = snapshot.manualOnline;
  const isBusy = isManualOnline && snapshot.effectiveStatus === "BUSY";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isManualOnline}
      aria-label={
        isManualOnline
          ? "Online — Accepting Consultations. Click to switch offline."
          : "Offline — Not Accepting Instant Consultations. Click to switch online."
      }
      title={snapshot.reason}
      disabled={pending}
      onClick={() => void handleToggle()}
      className={`group inline-flex max-w-full shrink-0 items-center gap-2 rounded-full border px-2.5 py-1 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F43F5E] disabled:cursor-wait disabled:opacity-75 sm:px-3 sm:py-1.5 ${
        isManualOnline
          ? isBusy
            ? "border-amber-200 bg-amber-50/90 text-amber-800 hover:bg-amber-100/80"
            : "border-emerald-200 bg-emerald-50/90 text-emerald-800 hover:bg-emerald-100/80"
          : "border-slate-200 bg-slate-100/90 text-slate-700 hover:bg-slate-200/70"
      }`}
    >
      {/* Status indicator dot */}
      <span className="relative flex h-2 w-2 shrink-0">
        {isManualOnline ? (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${
              isBusy ? "bg-amber-400" : "bg-emerald-400"
            }`}
          />
        ) : null}
        <span
          className={`relative inline-flex h-2 w-2 rounded-full ${
            isManualOnline ? (isBusy ? "bg-amber-500" : "bg-emerald-500") : "bg-slate-400"
          }`}
        />
      </span>

      {/* Responsive Label */}
      <span className="hidden text-[11px] font-semibold tracking-tight lg:inline">
        {isManualOnline
          ? isBusy
            ? "Busy — In Consultation"
            : "Online — Accepting Consultations"
          : "Offline — Not Accepting Instant Consultations"}
      </span>
      <span className="inline text-[11px] font-semibold lg:hidden">
        {isManualOnline ? (isBusy ? "Busy" : "Online") : "Offline"}
      </span>

      {/* Interactive Toggle Switch */}
      <span
        aria-hidden="true"
        className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${
          isManualOnline ? (isBusy ? "bg-amber-500" : "bg-emerald-500") : "bg-slate-300"
        }`}
      >
        <span
          className={`inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform duration-200 ${
            isManualOnline ? "translate-x-3" : "translate-x-0"
          }`}
        />
      </span>
    </button>
  );
}
