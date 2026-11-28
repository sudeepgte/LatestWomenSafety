"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { localDateParts } from "@/lib/time";
import { ShieldCheck, Video, MapPin, Loader2 } from "lucide-react";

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

export function LawyerSlotBooker({
  slotsUrl,
  bookUrl,
  modes,
  initialSlots,
}: {
  slotsUrl: string;
  bookUrl: string;
  modes: string[];
  initialSlots?: Slot[];
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [mode, setMode] = useState(modes[0] || "ONLINE");
  const [selected, setSelected] = useState<string | null>(null);
  const [legalCategory, setLegalCategory] = useState("Family Law");
  const [matterDescription, setMatterDescription] = useState("");
  const [opposingParty, setOpposingParty] = useState("");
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
    if (!selected) {
      push("Please select an available appointment slot.", "err");
      return;
    }
    if (!matterDescription.trim() || matterDescription.trim().length < 10) {
      push("Please provide a brief legal matter description (at least 10 characters).", "err");
      return;
    }

    setPending(true);
    try {
      const result = await api<{ id?: string; paymentOrder?: { id: string } | null; payment?: { id: string } | null }>(bookUrl, {
        method: "POST",
        headers: { "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({
          startsAt: selected,
          mode,
          legalCategory,
          matterDescription: matterDescription.trim(),
          opposingParty: opposingParty.trim() || undefined,
        }),
      });

      const orderId = result.paymentOrder?.id || result.payment?.id;
      if (orderId) {
        router.push(`/payments/checkout?orderId=${orderId}`);
      } else {
        push("Legal consultation booked successfully.", "ok");
        router.push("/lawyers/consultations");
      }
    } catch (error) {
      push(error instanceof Error ? error.message : "Booking failed.", "err");
    } finally {
      setPending(false);
    }
  }

  const selectedDate = selected ? new Date(selected) : null;

  return (
    <div className="space-y-4">
      {/* 1. CONSULTATION MODE SELECTOR */}
      <div>
        <label className="text-xs font-bold text-[var(--navy)] uppercase tracking-wider block mb-2">
          Consultation Mode
        </label>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Consultation mode">
          {modes.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={mode === item}
              onClick={() => setMode(item)}
              className={`min-h-11 rounded-xl border p-2.5 text-xs font-bold transition flex items-center justify-center gap-2 ${
                mode === item
                  ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)] shadow-xs"
                  : "border-line bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {item === "ONLINE" ? (
                <>
                  <Video className="h-4 w-4" /> Online Consultation
                </>
              ) : (
                <>
                  <MapPin className="h-4 w-4" /> Chamber In-Person
                </>
              )}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-muted">
          {mode === "ONLINE"
            ? "Live encrypted consultation with your advocate. Messaging and case room enabled."
            : "Direct face-to-face counsel at advocate chambers."}
        </p>
      </div>

      {/* 2. DATE & SLOT PICKER */}
      <div>
        <label className="text-xs font-bold text-[var(--navy)] uppercase tracking-wider block mb-2">
          Select Appointment Slot
        </label>
        {slots.isLoading ? <p className="text-xs text-muted">Loading advocate calendar...</p> : null}
        {slots.isError ? (
          <button className="rounded-xl bg-slate-100 p-2 text-xs font-bold text-slate-700 hover:bg-slate-200" type="button" onClick={() => void slots.refetch()}>
            Could not load slots. Retry
          </button>
        ) : null}
        {slots.data?.length === 0 ? (
          <div className="rounded-xl border border-line bg-slate-50 p-4 text-center text-xs text-muted">
            No open appointment times in the next 14 days. Advocate schedule updating shortly.
          </div>
        ) : null}

        <div className="grid max-h-[16rem] gap-3 overflow-y-auto pr-1 scrollbar-thin">
          {groups.map((group) => (
            <div key={group.label} className="rounded-xl border border-line p-3 bg-white">
              <p className="text-xs font-bold text-[var(--navy)]">{group.label}</p>
              {[...group.periods.entries()].map(([period, items]) => (
                <div key={period} className="mt-1.5">
                  <p className="text-[10px] uppercase font-bold text-muted tracking-wider">{period}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {items.map((slot) => (
                      <button
                        key={slot.start}
                        type="button"
                        aria-pressed={selected === slot.start}
                        onClick={() => setSelected(slot.start)}
                        className={`min-h-9 rounded-lg border px-2.5 text-xs font-bold transition ${
                          selected === slot.start
                            ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white shadow-xs"
                            : "border-line bg-white text-slate-700 hover:border-rose-300"
                        }`}
                      >
                        {timeLabel(new Date(slot.start))}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* 3. CONFIDENTIAL LEGAL INTAKE & CONFLICT PRE-SCREENING */}
      <div className="surface rounded-2xl border border-line p-4 space-y-3 text-xs">
        <div className="flex items-center gap-1.5 text-[var(--primary-button)] font-bold">
          <ShieldCheck className="h-4 w-4" />
          <span>Privileged Legal Intake</span>
        </div>

        <div>
          <label className="font-semibold text-slate-700 block mb-1">Legal Domain / Category *</label>
          <select
            value={legalCategory}
            onChange={(e) => setLegalCategory(e.target.value)}
            className="w-full rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
          >
            <option value="Family Law">Family Law</option>
            <option value="Matrimonial Law & Divorce">Matrimonial Law & Divorce</option>
            <option value="Domestic Violence & Protection">Domestic Violence & Protection</option>
            <option value="Women Rights & Gender Justice">Women Rights & Gender Justice</option>
            <option value="Workplace Harassment (POSH)">Workplace Harassment (POSH)</option>
            <option value="Criminal Law & Bail">Criminal Law & Bail</option>
            <option value="Property & Succession">Property & Succession</option>
            <option value="Cyber Crime & Harassment">Cyber Crime & Harassment</option>
            <option value="General Legal Consultation">General Legal Consultation</option>
          </select>
        </div>

        <div>
          <label className="font-semibold text-slate-700 block mb-1">Brief Matter Description *</label>
          <textarea
            rows={2}
            value={matterDescription}
            onChange={(e) => setMatterDescription(e.target.value)}
            placeholder="Briefly state your key legal question or issue (min 10 characters)..."
            className="w-full rounded-xl border border-line p-2 text-xs text-[var(--navy)] placeholder:text-muted"
          />
        </div>

        <div>
          <label className="font-semibold text-slate-700 block mb-1">
            Opposing Party / Adverse Individuals (For Conflict Screening)
          </label>
          <input
            type="text"
            value={opposingParty}
            onChange={(e) => setOpposingParty(e.target.value)}
            placeholder="E.g. Full name of spouse, employer, or opposing entity"
            className="w-full rounded-xl border border-line px-3 py-2 text-xs text-[var(--navy)] placeholder:text-muted"
          />
          <p className="mt-1 text-[10px] text-muted">
            Used strictly for conflict-of-interest verification prior to formal engagement.
          </p>
        </div>
      </div>

      {/* 4. SUMMARY & ACTION BUTTON */}
      <div className="rounded-xl bg-slate-50 border border-line p-3 text-xs space-y-1">
        <span className="font-bold text-[var(--navy)] block">Consultation Summary</span>
        <p className="text-muted">
          {mode === "ONLINE" ? "Online Consultation" : "In-Person Chamber Counsel"}
          {selectedDate ? ` · ${dayLabel(selectedDate)} at ${timeLabel(selectedDate)}` : " · Select an open slot above"}
        </p>
      </div>

      <button
        type="button"
        disabled={pending || !selected}
        onClick={() => void book()}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-[var(--primary-button)] py-3 text-xs font-bold text-white shadow-md hover:bg-[var(--primary-hover)] transition disabled:opacity-50"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {pending ? "Securing Appointment..." : "Proceed to Secure Consultation"}
      </button>
    </div>
  );
}
