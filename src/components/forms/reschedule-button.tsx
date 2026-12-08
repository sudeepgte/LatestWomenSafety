"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Loader2, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type SlotItem = {
  start: string;
  end: string;
};

function dateKeyIst(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function formatDateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(Date.UTC(y, (m || 1) - 1, d || 1, 6, 0, 0)));
}

function formatTimeIst(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export function RescheduleButton({
  bookingId,
  providerId,
  lawyerName,
}: {
  bookingId: string;
  providerId: string;
  lawyerName: string;
}) {
  const [open, setOpen] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedSlot, setSelectedSlot] = useState<SlotItem | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { push } = useToasts();
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadingSlots(true);
    setErrorMsg(null);
    setSelectedSlot(null);

    api<SlotItem[]>(`/api/marketplace/providers/${providerId}/slots`)
      .then((res) => {
        if (!active) return;
        const future = (res || []).filter((s) => new Date(s.start).getTime() > Date.now());
        setSlots(future);
        if (future.length > 0) {
          setSelectedDate(dateKeyIst(future[0].start));
        }
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : "Could not load available slots.");
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [open, providerId]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, SlotItem[]>();
    for (const s of slots) {
      const k = dateKeyIst(s.start);
      const list = map.get(k) || [];
      list.push(s);
      map.set(k, list);
    }
    return map;
  }, [slots]);

  const dates = useMemo(() => Array.from(groupedByDate.keys()), [groupedByDate]);
  const daySlots = useMemo(
    () => (selectedDate ? groupedByDate.get(selectedDate) || [] : []),
    [groupedByDate, selectedDate]
  );

  async function confirmReschedule() {
    if (!selectedSlot) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await api(`/api/bookings/${bookingId}/reschedule`, {
        method: "POST",
        body: JSON.stringify({
          startsAt: selectedSlot.start,
          endsAt: selectedSlot.end,
        }),
      });
      push("Appointment rescheduled successfully.", "ok");
      setOpen(false);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to reschedule appointment.";
      setErrorMsg(msg);
      push(msg, "err");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0F172A] transition hover:bg-slate-50"
      >
        <CalendarClock className="h-3.5 w-3.5 text-[#E11D48]" />
        <span>Reschedule</span>
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#E11D48]">
                  <CalendarClock className="h-5 w-5" />
                </span>
                <div>
                  <h3 id="reschedule-modal-title" className="text-base font-extrabold text-[#0F172A]">
                    Reschedule Appointment
                  </h3>
                  <p className="text-xs text-slate-600">{lawyerName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {loadingSlots ? (
                <div className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-[#E11D48]" />
                  <span>Loading available slots...</span>
                </div>
              ) : dates.length === 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                  No upcoming open slots are available for this advocate right now.
                </div>
              ) : (
                <>
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Select New Date
                    </p>
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {dates.slice(0, 7).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            setSelectedDate(d);
                            setSelectedSlot(null);
                          }}
                          className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                            selectedDate === d
                              ? "border-[#E11D48] bg-[#E11D48] text-white"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:border-rose-200"
                          }`}
                        >
                          {formatDateLabel(d)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Select New Time
                    </p>
                    <div className="grid max-h-44 grid-cols-3 gap-2 overflow-y-auto pr-1">
                      {daySlots.map((slot) => {
                        const active = selectedSlot?.start === slot.start;
                        return (
                          <button
                            key={slot.start}
                            type="button"
                            onClick={() => setSelectedSlot(slot)}
                            className={`rounded-lg border px-2 py-2 text-xs font-bold transition ${
                              active
                                ? "border-[#E11D48] bg-[#FFF1F2] text-[#E11D48] ring-1 ring-[#E11D48]"
                                : "border-slate-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50/40"
                            }`}
                          >
                            {formatTimeIst(slot.start)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {errorMsg ? (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {errorMsg}
                </p>
              ) : null}
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={submitting}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Keep Current Slot
              </button>
              <button
                type="button"
                onClick={confirmReschedule}
                disabled={submitting || !selectedSlot}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#E11D48] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#BE123C] disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                <span>{submitting ? "Rescheduling..." : "Confirm Reschedule"}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
