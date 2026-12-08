"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Upload,
  Video,
  X,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { localDateParts } from "@/lib/time";
import { formatPaise } from "@/lib/money";
import { safeRandomUUID } from "@/lib/id";

type Slot = { start: string; end: string };

function periodOf(date: Date) {
  const minute = localDateParts(date).minute;
  if (minute < 12 * 60) return "Morning";
  if (minute < 17 * 60) return "Afternoon";
  return "Evening";
}

function dayKey(date: Date) {
  const parts = localDateParts(date);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function dayLabel(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

function timeLabel(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function LawyerSlotBooker({
  slotsUrl,
  bookUrl,
  modes,
  initialSlots,
  lawyerName,
  lawyerUserId,
  feeOnlineMinor = 0,
  feeInPersonMinor = 0,
  practiceAreas = [],
  initialPracticeArea,
  durationMinutes = 45,
  currentUser,
}: {
  slotsUrl: string;
  bookUrl: string;
  modes: string[];
  initialSlots?: Slot[];
  lawyerName?: string;
  lawyerUserId?: string;
  feeOnlineMinor?: number;
  feeInPersonMinor?: number;
  practiceAreas?: string[];
  initialPracticeArea?: string;
  durationMinutes?: number;
  currentUser?: { name: string; email: string; phone?: string | null } | null;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const categoryOptions = useMemo(() => {
    const base = practiceAreas.length > 0 ? practiceAreas : ["General Consultation"];
    return Array.from(new Set(base));
  }, [practiceAreas]);

  const resolvedInitialCategory = useMemo(() => {
    if (initialPracticeArea) {
      const match = categoryOptions.find((c) => c.toLowerCase() === initialPracticeArea.toLowerCase());
      if (match) return match;
    }
    return categoryOptions[0] || "General Consultation";
  }, [categoryOptions, initialPracticeArea]);

  const [mode, setMode] = useState(modes[0] || "ONLINE");
  const [selected, setSelected] = useState<string | null>(null);
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [legalCategory, setLegalCategory] = useState(resolvedInitialCategory);
  const [matterDescription, setMatterDescription] = useState("");
  const [clientNotes, setClientNotes] = useState("");
  const [opposingParty, setOpposingParty] = useState("");
  const [uploadedDocs, setUploadedDocs] = useState<Array<{ id: string; name: string }>>([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [pending, setPending] = useState(false);

  // Mandatory modals
  const [confirmedModal, setConfirmedModal] = useState<{
    bookingId: string;
    startsAt: string;
    mode: string;
    category: string;
    amountMinor: number;
  } | null>(null);
  const [slotUnavailableModal, setSlotUnavailableModal] = useState(false);
  const [authRequiredModal, setAuthRequiredModal] = useState(false);

  const activeFeeMinor = mode === "IN_PERSON" ? feeInPersonMinor : feeOnlineMinor;

  const slots = useQuery({
    queryKey: ["slots", slotsUrl],
    queryFn: () => api<Slot[]>(slotsUrl),
    initialData: initialSlots,
  });

  const groups = useMemo(() => {
    const map = new Map<string, { key: string; label: string; periods: Map<string, Slot[]> }>();
    for (const slot of slots.data || []) {
      const start = new Date(slot.start);
      const key = dayKey(start);
      const group = map.get(key) || { key, label: dayLabel(start), periods: new Map<string, Slot[]>() };
      const period = periodOf(start);
      group.periods.set(period, [...(group.periods.get(period) || []), slot]);
      map.set(key, group);
    }
    return [...map.values()];
  }, [slots.data]);

  const safeDayIdx = Math.min(activeDayIdx, Math.max(0, groups.length - 1));
  const currentDayGroup = groups[safeDayIdx] || null;

  async function book() {
    if (!currentUser) {
      setAuthRequiredModal(true);
      return;
    }
    if (!selected) {
      push("Please select an available appointment date and time slot.", "err");
      return;
    }
    if (!matterDescription.trim() || matterDescription.trim().length < 10) {
      push("Please provide a brief consultation reason (at least 10 characters).", "err");
      return;
    }

    setPending(true);
    try {
      const result = await api<{
        id?: string;
        paymentOrder?: { id: string } | null;
        payment?: { id: string } | null;
      }>(bookUrl, {
        method: "POST",
        headers: { "idempotency-key": safeRandomUUID() },
        body: JSON.stringify({
          startsAt: selected,
          mode,
          legalCategory,
          matterDescription: matterDescription.trim(),
          clientNotes: clientNotes.trim() || undefined,
          opposingParty: opposingParty.trim() || undefined,
          documentFileIds: uploadedDocs.map((d) => d.id),
        }),
      });

      const orderId = result.paymentOrder?.id || result.payment?.id;
      if (orderId) {
        router.push(`/payments/checkout?orderId=${orderId}`);
      } else {
        setConfirmedModal({
          bookingId: result.id || "CONFIRMED",
          startsAt: selected,
          mode,
          category: legalCategory,
          amountMinor: activeFeeMinor,
        });
      }
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.status === 401) {
          setAuthRequiredModal(true);
          return;
        }
        if (error.status === 409 || error.code === "SLOT_UNAVAILABLE") {
          setSelected(null);
          setSlotUnavailableModal(true);
          void slots.refetch();
          return;
        }
      }
      push(error instanceof Error ? error.message : "Could not complete booking.", "err");
    } finally {
      setPending(false);
    }
  }

  const selectedDate = selected ? new Date(selected) : null;

  return (
    <div className="space-y-4">
      {/* 1. CONSULTATION MODE SELECTOR */}
      <div>
        <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider block mb-2">
          Consultation Mode
        </label>
        <div className={`grid gap-2 ${modes.length > 1 ? "grid-cols-2" : "grid-cols-1"}`} role="group" aria-label="Consultation mode">
          {modes.map((item) => {
            const active = mode === item;
            const isOnline = item === "ONLINE";
            const fee = isOnline ? feeOnlineMinor : feeInPersonMinor;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => setMode(item)}
                className={`min-h-12 rounded-xl border p-3 text-left transition flex items-center justify-between gap-2 ${
                  active
                    ? isOnline
                      ? "border-[#2563EB] bg-blue-50/70 text-[#1E40AF] shadow-xs"
                      : "border-[#9333EA] bg-purple-50/70 text-[#6B21A8] shadow-xs"
                    : "border-[#E2E8F0] bg-white text-[#334155] hover:bg-slate-50"
                }`}
              >
                <span className="inline-flex items-center gap-2 text-xs font-bold">
                  {isOnline ? <Video className="h-4 w-4 shrink-0" /> : <MapPin className="h-4 w-4 shrink-0" />}
                  <span>{isOnline ? "Online" : "In-Person"}</span>
                </span>
                <span className="text-xs font-extrabold text-[#059669]">
                  {fee === 0 ? "Free" : formatPaise(fee)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. DATE & SLOT PICKER */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
            Select Date &amp; Time ({durationMinutes} min)
          </label>
          {groups.length > 1 ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous date"
                disabled={safeDayIdx <= 0}
                onClick={() => setActiveDayIdx((i) => Math.max(0, i - 1))}
                className="grid h-7 w-7 place-items-center rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Next date"
                disabled={safeDayIdx >= groups.length - 1}
                onClick={() => setActiveDayIdx((i) => Math.min(groups.length - 1, i + 1))}
                className="grid h-7 w-7 place-items-center rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}
        </div>

        {slots.isLoading ? (
          <p className="text-xs text-[#64748B] flex items-center gap-1.5">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F43F5E]" /> Loading available slots…
          </p>
        ) : null}
        {slots.isError ? (
          <button
            className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-[#0F172A] hover:bg-slate-200"
            type="button"
            onClick={() => void slots.refetch()}
          >
            Could not load slots. Retry
          </button>
        ) : null}
        {slots.data?.length === 0 ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-center text-xs text-[#64748B]">
            No open appointment slots in the next 14 days.
          </div>
        ) : null}

        {groups.length > 0 ? (
          <>
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {groups.map((g, idx) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setActiveDayIdx(idx)}
                  className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    idx === safeDayIdx
                      ? "border-[#4F46E5] bg-indigo-50 text-[#4338CA]"
                      : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-indigo-200"
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {currentDayGroup ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-3">
                {[...currentDayGroup.periods.entries()].map(([period, items]) => (
                  <div key={period} className="space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <span>{period}</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {items.map((slot) => (
                        <button
                          key={slot.start}
                          type="button"
                          aria-pressed={selected === slot.start}
                          onClick={() => setSelected(slot.start)}
                          className={`min-h-9 rounded-lg border px-2.5 text-xs font-bold transition ${
                            selected === slot.start
                              ? "border-[#F43F5E] bg-[#F43F5E] text-white shadow-xs"
                              : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#FECDD3]"
                          }`}
                        >
                          {timeLabel(new Date(slot.start))}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </>
        ) : null}
      </div>

      {/* 3. PRACTICE AREA & CONSULTATION REASON */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3 text-xs">
        <div className="flex items-center gap-1.5 text-[#F43F5E] font-bold">
          <ShieldCheck className="h-4 w-4" />
          <span>Confidential Legal Intake</span>
        </div>

        <div>
          <label className="block font-semibold text-[#0F172A] mb-1">Legal Practice Area *</label>
          <select
            value={legalCategory}
            onChange={(e) => setLegalCategory(e.target.value)}
            className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A]"
          >
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-[#0F172A] mb-1">Consultation Reason / Brief Summary *</label>
          <textarea
            rows={2}
            value={matterDescription}
            onChange={(e) => setMatterDescription(e.target.value)}
            placeholder="Briefly describe your legal concern for confidential pre-consultation review..."
            className="w-full rounded-xl border border-[#E2E8F0] bg-white p-2.5 text-xs text-[#0F172A]"
          />
        </div>

        <details className="text-[11px]">
          <summary className="cursor-pointer font-semibold text-[#64748B] hover:text-[#0F172A]">
            Optional: Opposing party check &amp; supporting documents
          </summary>
          <div className="mt-2.5 space-y-2.5">
            <input
              type="text"
              value={opposingParty}
              onChange={(e) => setOpposingParty(e.target.value)}
              placeholder="Opposing party name (for conflict-of-interest screening)"
              className="h-9 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs"
            />
            <input
              type="text"
              value={clientNotes}
              onChange={(e) => setClientNotes(e.target.value)}
              placeholder="Additional notes for the advocate"
              className="h-9 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs"
            />
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5 text-[#F43F5E]" />
              <span>{uploadingDoc ? "Uploading…" : "Attach Supporting Document (PDF/Image)"}</span>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.currentTarget.value = "";
                  if (!file) return;
                  setUploadingDoc(true);
                  try {
                    const fd = new FormData();
                    fd.append("file", file);
                    fd.append("purpose", "verification");
                    fd.append("visibility", "PRIVATE");
                    const res = await api<{ id: string; fileName: string }>("/api/uploads", { method: "POST", body: fd });
                    setUploadedDocs((prev) => [...prev, { id: res.id, name: res.fileName }]);
                    push("Document attached securely.", "ok");
                  } catch (err) {
                    push(err instanceof Error ? err.message : "Upload failed.", "err");
                  } finally {
                    setUploadingDoc(false);
                  }
                }}
              />
            </label>
            {uploadedDocs.length > 0 ? (
              <p className="text-[11px] text-[#059669] font-semibold">
                {uploadedDocs.length} document(s) attached
              </p>
            ) : null}
          </div>
        </details>
      </div>

      {/* 4. BOOKING SUMMARY & CTA */}
      <div className="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2]/60 p-4 space-y-3 text-xs">
        <div className="space-y-1.5">
          <div className="flex justify-between gap-2">
            <span className="text-[#64748B]">Practice Area</span>
            <span className="font-bold text-[#0F172A] text-right">{legalCategory}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#64748B]">Selected Slot</span>
            <span className="font-bold text-[#0F172A] text-right">
              {selectedDate ? `${dayLabel(selectedDate)}, ${timeLabel(selectedDate)}` : "Select a time slot"}
            </span>
          </div>
          <div className="flex justify-between gap-2 border-t border-[#FECDD3] pt-2">
            <span className="font-semibold text-[#0F172A]">Total Payable</span>
            <span className="text-base font-black text-[#059669]">
              {activeFeeMinor === 0 ? "Free (₹0)" : formatPaise(activeFeeMinor)}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={pending}
          onClick={() => void book()}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-4 text-sm font-bold text-white shadow-sm hover:bg-[#E11D48] transition disabled:opacity-60"
        >
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Processing Booking…</span>
            </>
          ) : (
            <span>{activeFeeMinor > 0 ? "Proceed to Payment & Confirm" : "Confirm Appointment"}</span>
          )}
        </button>
      </div>

      {/* BOOKING CONFIRMATION MODAL (Free / Immediately Confirmed) */}
      {confirmedModal ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-emerald-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-[#059669]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-xl font-black text-[#0F172A]">Appointment Booked Successfully!</h3>
              <p className="text-xs leading-relaxed text-[#64748B]">
                Your legal consultation has been confirmed. You can view your appointment details and securely communicate with your lawyer.
              </p>
            </div>
            <dl className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Lawyer</dt>
                <dd className="font-bold text-[#0F172A]">{lawyerName || "Verified Advocate"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Practice Area</dt>
                <dd className="font-bold text-[#0F172A]">{confirmedModal.category}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Date &amp; Time</dt>
                <dd className="font-bold text-[#0F172A]">
                  {dayLabel(new Date(confirmedModal.startsAt))} · {timeLabel(new Date(confirmedModal.startsAt))}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Mode</dt>
                <dd className="font-bold text-[#0F172A]">
                  {confirmedModal.mode === "IN_PERSON" ? "In-Person Consultation" : "Online Consultation"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Amount</dt>
                <dd className="font-bold text-[#059669]">
                  {confirmedModal.amountMinor === 0 ? "Free (₹0)" : formatPaise(confirmedModal.amountMinor)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Booking Reference</dt>
                <dd className="font-mono font-bold text-[#0F172A]">{confirmedModal.bookingId}</dd>
              </div>
            </dl>
            <div className="grid gap-2">
              {lawyerUserId ? (
                <Link
                  href={`/messages?with=${lawyerUserId}`}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F43F5E] text-xs font-bold text-white hover:bg-[#E11D48]"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span>Chat With Lawyer</span>
                </Link>
              ) : null}
              <Link
                href="/lawyers/consultations"
                className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-xs font-bold text-[#0F172A] hover:bg-slate-50"
              >
                View My Appointments
              </Link>
              <button
                type="button"
                onClick={() => setConfirmedModal(null)}
                className="h-9 w-full text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* SLOT UNAVAILABLE MODAL */}
      {slotUnavailableModal ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-amber-200 bg-white p-6 shadow-2xl space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-extrabold text-[#0F172A]">Selected Slot Is No Longer Available</h3>
              <p className="text-xs text-[#64748B]">Please select another available appointment time.</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSlotUnavailableModal(false);
                  void slots.refetch();
                }}
                className="h-10 rounded-xl bg-[#F43F5E] text-xs font-bold text-white hover:bg-[#E11D48]"
              >
                Choose Another Slot
              </button>
              <button
                type="button"
                onClick={() => setSlotUnavailableModal(false)}
                className="h-10 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* AUTH REQUIRED MODAL */}
      {authRequiredModal ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-sm rounded-2xl border border-[#FECDD3] bg-white p-6 shadow-2xl space-y-4 text-center">
            <button
              type="button"
              onClick={() => setAuthRequiredModal(false)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg p-1 text-[#64748B] hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF1F2] text-[#F43F5E]">
              <Calendar className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-extrabold text-[#0F172A]">Sign In to Book Appointment</h3>
              <p className="text-xs text-[#64748B]">
                Please sign in with your Fight D Fear member account to schedule this confidential consultation.
              </p>
            </div>
            <Link
              href={`/login?next=${encodeURIComponent(`/lawyers/view/${lawyerUserId || ""}#book`)}`}
              className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#F43F5E] text-xs font-bold text-white hover:bg-[#E11D48]"
            >
              Sign In to Continue
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
