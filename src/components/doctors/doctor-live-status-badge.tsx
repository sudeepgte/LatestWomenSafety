"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api-client";
import { useRealtimeCall, type DoctorLiveAvailability } from "@/components/chat/realtime-call-provider";

const CHANNEL_NAME = "fdf-doctor-availability";

export function useDoctorLiveAvailability(
  doctorUserId?: string | null,
  initialStatus?: DoctorLiveAvailability | null,
): DoctorLiveAvailability | null {
  const { doctorAvailability } = useRealtimeCall();
  const [polled, setPolled] = useState<DoctorLiveAvailability | null>(initialStatus ?? null);

  useEffect(() => {
    if (initialStatus) setPolled(initialStatus);
  }, [initialStatus]);

  useEffect(() => {
    if (!doctorUserId) return;

    let ch: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        ch = new BroadcastChannel(CHANNEL_NAME);
        ch.onmessage = (event) => {
          const incoming = event.data as DoctorLiveAvailability | undefined;
          if (incoming?.doctorUserId === doctorUserId) {
            setPolled(incoming);
          }
        };
      }
    } catch {
      // ignore
    }

    const refresh = async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      try {
        const res = await api<Record<string, DoctorLiveAvailability>>(
          `/api/doctors/availability?ids=${encodeURIComponent(doctorUserId)}`,
        );
        if (res?.[doctorUserId]) {
          setPolled(res[doctorUserId]);
        }
      } catch {
        // silent refresh error
      }
    };

    const interval = setInterval(() => void refresh(), 15_000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      ch?.close();
    };
  }, [doctorUserId]);

  if (!doctorUserId) return null;
  const socketItem = doctorAvailability[doctorUserId];
  if (!socketItem) return polled;
  if (!polled) return socketItem;
  return new Date(socketItem.updatedAt).getTime() >= new Date(polled.updatedAt).getTime()
    ? socketItem
    : polled;
}

export function useDoctorsLiveAvailabilityMap(
  doctorUserIds: string[],
  initialMap?: Record<string, DoctorLiveAvailability>,
): Record<string, DoctorLiveAvailability> {
  const { doctorAvailability } = useRealtimeCall();
  const [polledMap, setPolledMap] = useState<Record<string, DoctorLiveAvailability>>(initialMap || {});

  const idsKey = useMemo(
    () => Array.from(new Set(doctorUserIds.filter(Boolean))).sort().join(","),
    [doctorUserIds],
  );

  useEffect(() => {
    if (initialMap) setPolledMap((prev) => ({ ...prev, ...initialMap }));
  }, [initialMap]);

  useEffect(() => {
    if (!idsKey) return;

    let ch: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        ch = new BroadcastChannel(CHANNEL_NAME);
        ch.onmessage = (event) => {
          const incoming = event.data as DoctorLiveAvailability | undefined;
          if (incoming?.doctorUserId) {
            setPolledMap((prev) => ({ ...prev, [incoming.doctorUserId]: incoming }));
          }
        };
      }
    } catch {
      // ignore
    }

    const refresh = async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      try {
        const res = await api<Record<string, DoctorLiveAvailability>>(
          `/api/doctors/availability?ids=${encodeURIComponent(idsKey)}`,
        );
        if (res) {
          setPolledMap((prev) => ({ ...prev, ...res }));
        }
      } catch {
        // silent
      }
    };

    const interval = setInterval(() => void refresh(), 15_000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      ch?.close();
    };
  }, [idsKey]);

  return useMemo(() => {
    const merged: Record<string, DoctorLiveAvailability> = { ...polledMap };
    for (const [id, item] of Object.entries(doctorAvailability)) {
      const existing = merged[id];
      if (!existing || new Date(item.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()) {
        merged[id] = item;
      }
    }
    return merged;
  }, [polledMap, doctorAvailability]);
}

export function DoctorLiveStatusBadge({
  doctorUserId,
  initialStatus,
  liveStatus,
  variant = "pill",
}: {
  doctorUserId?: string | null;
  initialStatus?: DoctorLiveAvailability | null;
  liveStatus?: DoctorLiveAvailability | null;
  variant?: "pill" | "banner" | "inline";
}) {
  const hookStatus = useDoctorLiveAvailability(liveStatus ? null : doctorUserId, initialStatus);
  const status = liveStatus ?? hookStatus;

  if (!status) return null;

  const isOnline = status.effectiveStatus === "ONLINE";
  const isBusy = status.effectiveStatus === "BUSY";

  const tone = isOnline
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : isBusy
      ? "border-amber-200 bg-amber-50 text-amber-800"
      : "border-slate-200 bg-slate-100 text-slate-600";

  const dotTone = isOnline ? "bg-emerald-500" : isBusy ? "bg-amber-500" : "bg-slate-400";

  const shortLabel = isOnline ? "Online Now" : isBusy ? "In Consultation" : "Offline";
  const fullLabel = isOnline
    ? "Online — Accepting Instant Consultations"
    : isBusy
      ? "Busy — Attending Another Consultation"
      : status.reason || "Offline — Scheduled Booking Available";

  if (variant === "banner") {
    return (
      <div
        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${tone}`}
        title={status.reason}
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${dotTone}`} />
        <span>{fullLabel}</span>
      </div>
    );
  }

  if (variant === "inline") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
          isOnline ? "text-emerald-700" : isBusy ? "text-amber-700" : "text-slate-500"
        }`}
        title={status.reason}
      >
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotTone}`} />
        <span>{shortLabel}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tone}`}
      title={status.reason}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotTone}`} />
      <span>{shortLabel}</span>
    </span>
  );
}
