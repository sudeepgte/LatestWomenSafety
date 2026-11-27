"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { localDateParts } from "@/lib/time";

type Slot = { start: string; end: string };

function periodOf(date: Date) {
  const minute = localDateParts(date).minute;
  if (minute < 12 * 60) return "Morning";
  if (minute < 17 * 60) return "Afternoon";
  return "Evening";
}

function dayKey(date: Date) {
  const parts = localDateParts(date);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function dayLabel(date: Date) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" }).format(date);
}

function timeLabel(date: Date) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }).format(date);
}

export function SlotBooker({ slotsUrl, bookUrl, modes, initialSlots }: { slotsUrl: string; bookUrl: string; modes: string[]; initialSlots?: Slot[] }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [mode, setMode] = useState(modes[0] || "IN_PERSON");
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const slots = useQuery({
    queryKey: ["slots", slotsUrl],
    queryFn: () => api<Slot[]>(slotsUrl),
    initialData: initialSlots,
  });
  const groups = useMemo(() => {
    const map = new Map<string, { label: string; periods: Map<string, Slot[]> }>();
    for (const slot of slots.data || []) {
      const start = new Date(slot.start);
      const key = dayKey(start);
      const group = map.get(key) || { label: dayLabel(start), periods: new Map<string, Slot[]>() };
      const period = periodOf(start);
      group.periods.set(period, [...(group.periods.get(period) || []), slot]);
      map.set(key, group);
    }
    return [...map.values()];
  }, [slots.data]);

  async function book() {
    if (!selected) return;
    setPending(true);
    try {
      const result = await api<{ id?: string; paymentOrder?: { id: string } | null; payment?: { id: string } | null }>(bookUrl, {
        method: "POST",
        headers: { "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({ startsAt: selected, mode }),
      });
      const orderId = result.paymentOrder?.id || result.payment?.id;
      if (orderId) router.push(`/payments/checkout?orderId=${orderId}`);
      else {
        push("Booking confirmed.");
        router.push("/doctors/myAppointments");
      }
    } catch (error) {
      push(error instanceof Error ? error.message : "Booking failed.", "err");
    } finally {
      setPending(false);
    }
  }

  const selectedDate = selected ? new Date(selected) : null;

  return (
    <div className="surface p-5">
      <p className="text-xs font-bold tracking-[0.14em] text-[var(--primary-button)]">BOOK A VISIT</p>
      <h2 className="mt-2 text-xl font-bold text-[var(--navy)]">Choose a time</h2>
      <div className="mt-4 grid grid-cols-2 gap-2" role="group" aria-label="Consultation mode">
        {modes.map((item) => (
          <button key={item} className={`min-h-11 rounded-xl border text-sm font-semibold ${mode === item ? "border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--primary-button)]" : "border-line bg-white"}`} type="button" aria-pressed={mode === item} onClick={() => setMode(item)}>
            {item === "ONLINE" ? "Online" : "In person"}
          </button>
        ))}
      </div>
      {slots.isLoading ? <p className="mt-4 text-sm text-muted">Loading open times…</p> : null}
      {slots.isError ? <button className="btn-secondary mt-4" type="button" onClick={() => void slots.refetch()}>Could not load times. Retry</button> : null}
      {slots.data?.length === 0 ? <p className="mt-4 text-sm text-muted">No open times in the next two weeks. The doctor may not have saved a weekly schedule.</p> : null}
      <div className="mt-4 grid max-h-[28rem] gap-4 overflow-y-auto pr-1 scrollbar-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="text-sm font-semibold text-[var(--navy)]">{group.label}</p>
            {[...group.periods.entries()].map(([period, items]) => (
              <div key={period} className="mt-2">
                <p className="text-xs font-medium text-muted">{period}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {items.map((slot) => (
                    <button key={slot.start} className={`min-h-11 rounded-xl border px-3 text-sm font-semibold ${selected === slot.start ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white" : "border-line bg-white hover:border-[var(--rose-border)]"}`} type="button" aria-label={`${dayLabel(new Date(slot.start))} ${timeLabel(new Date(slot.start))}`} aria-pressed={selected === slot.start} onClick={() => setSelected(slot.start)}>
                      {timeLabel(new Date(slot.start))}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-4 rounded-xl bg-[var(--bg-page)] p-4 text-sm">
        <p className="font-semibold text-[var(--navy)]">Appointment summary</p>
        <p className="mt-1 text-muted">{mode === "ONLINE" ? "Online consultation" : "In-person consultation"}{selectedDate ? ` · ${dayLabel(selectedDate)} · ${timeLabel(selectedDate)}` : " · Select a time"}</p>
      </div>
      <button className="bg-brand mt-4 w-full" disabled={pending || !selected} type="button" onClick={() => void book()}>{pending ? "Booking…" : "Book appointment"}</button>
      <p className="mt-3 text-xs leading-5 text-muted">Fees are confirmed on the server. Sign in as a member before booking. Past and reserved times are rejected.</p>
    </div>
  );
}
