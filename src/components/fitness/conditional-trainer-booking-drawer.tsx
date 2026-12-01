"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dumbbell,
  Calendar,
  Clock,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  X,
  CreditCard,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { api } from "@/lib/api-client";

export type PackageItem = {
  id: string;
  name: string;
  category: string;
  description: string;
  priceMinor: number;
  sessions: number;
  validityDays: number;
  deliveryMode: string;
  benefits?: string;
  cancellationPolicy?: string;
  refundPolicy?: string;
};

export type SessionItem = {
  id: string;
  title: string;
  startsAt: string;
  endsAt?: string;
  capacity: number;
  bookedCount: number;
  priceMinor?: number;
};

export type ClassItem = {
  id: string;
  title: string;
  startsAt: string;
  feeMinor: number;
  capacity?: number;
};

export type MemberMembershipItem = {
  id: string;
  packageName: string;
  remainingCredits: number;
  expiresAt: string | null;
};

export function ConditionalTrainerBookingDrawer({
  trainerUserId,
  trainerName,
  sessionFeeMinor,
  packages,
  sessions,
  classes,
  initialPackageId,
  initialType = "PACKAGE",
  isOpen,
  onClose,
}: {
  trainerUserId: string;
  trainerName: string;
  sessionFeeMinor: number;
  packages: PackageItem[];
  sessions: SessionItem[];
  classes: ClassItem[];
  initialPackageId?: string;
  initialType?: "PACKAGE" | "PERSONAL" | "SESSION" | "CLASS";
  isOpen: boolean;
  onClose: () => void;
}) {
  const router = useRouter();

  const [bookingType, setBookingType] = useState<"PACKAGE" | "PERSONAL" | "SESSION" | "CLASS">(
    initialType
  );
  const [selectedPackageId, setSelectedPackageId] = useState<string>(
    initialPackageId || packages[0]?.id || ""
  );
  const [selectedSessionId, setSelectedSessionId] = useState<string>(sessions[0]?.id || "");
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id || "");

  // Personal session fields
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [mode, setMode] = useState<"ONLINE" | "IN_PERSON">("IN_PERSON");

  // Optional goals & terms
  const [goals, setGoals] = useState("");
  const [requirements, setRequirements] = useState("");
  const [acknowledged, setAcknowledged] = useState(true);

  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  if (!isOpen) return null;

  // Selected package details
  const currentPackage = packages.find((p) => p.id === selectedPackageId);
  const currentSession = sessions.find((s) => s.id === selectedSessionId);
  const currentClass = classes.find((c) => c.id === selectedClassId);

  // Price calculations
  const payableAmountMinor =
    bookingType === "PACKAGE"
      ? currentPackage?.priceMinor || 0
      : bookingType === "PERSONAL"
      ? sessionFeeMinor
      : bookingType === "SESSION"
      ? currentSession?.priceMinor || sessionFeeMinor
      : currentClass?.feeMinor || 0;

  async function handleConfirmBooking() {
    if (!acknowledged) {
      setError("Please accept the terms and cancellation policy to proceed.");
      return;
    }

    if (bookingType === "PACKAGE" && !selectedPackageId) {
      setError("Please select a valid fitness membership package.");
      return;
    }

    if (bookingType === "PERSONAL" && (!date || !time)) {
      setError("Please choose a preferred appointment date and time for your personal session.");
      return;
    }

    setError("");
    setPending(true);

    try {
      const payload: Record<string, unknown> = {
        trainerUserId,
        kind: bookingType,
        goals: goals.trim(),
        requirements: requirements.trim(),
        acknowledgements: acknowledged,
      };

      if (bookingType === "PACKAGE") {
        payload.packageId = selectedPackageId;
      } else if (bookingType === "PERSONAL") {
        payload.date = date;
        payload.time = time;
        payload.mode = mode;
      } else if (bookingType === "SESSION") {
        payload.sessionId = selectedSessionId;
      } else if (bookingType === "CLASS") {
        payload.classId = selectedClassId;
      }

      const res = await api<{ payment?: { id: string } | null; booking?: { id: string } }>(
        "/api/fitness/member/book",
        {
          method: "POST",
          headers: { "idempotency-key": crypto.randomUUID() },
          body: JSON.stringify(payload),
        }
      );

      if (res.payment?.id) {
        router.push(`/payments/checkout?orderId=${res.payment.id}`);
      } else {
        router.push("/fitness/my-bookings");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking could not be created.");
      setPending(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/60 p-4 backdrop-blur-sm animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-xl max-h-[92vh] flex flex-col rounded-3xl border border-[#fecdd3] bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#f1f5f9] px-6 py-4.5 bg-gradient-to-r from-white via-white to-[#fff1f2]/50 shrink-0">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#f43f5e] uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" />
              <span>CONFIDENTIAL MEMBER BOOKING</span>
            </div>
            <h2 className="text-lg font-black text-[#0f172a] mt-0.5">
              Book with {trainerName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-2 text-[#64748b] hover:bg-[#f8fafc] hover:text-[#0f172a] transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 scrollbar-thin scrollbar-thumb-slate-200">
          {/* 1. Service Type Selector Tabs */}
          <div>
            <label className="block text-xs font-bold text-[#0f172a] mb-2">
              Select Booking Type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { type: "PACKAGE", label: "Membership Pass" },
                { type: "PERSONAL", label: "1-on-1 Session" },
                { type: "SESSION", label: "Upcoming Session" },
                { type: "CLASS", label: "Group Class" },
              ].map((tab) => (
                <button
                  key={tab.type}
                  type="button"
                  onClick={() => {
                    setBookingType(tab.type as "PACKAGE" | "PERSONAL" | "SESSION" | "CLASS");
                    setError("");
                  }}
                  className={`rounded-xl px-3 py-2 text-xs font-bold border transition ${
                    bookingType === tab.type
                      ? "border-[#f43f5e] bg-[#fff1f2] text-[#f43f5e] shadow-2xs"
                      : "border-[#e2e8f0] bg-white text-[#334155] hover:bg-[#f8fafc]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Conditional Form Section A: MEMBERSHIP PACKAGE */}
          {bookingType === "PACKAGE" && (
            <div className="space-y-4 rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/30 p-4.5">
              <label className="block text-xs font-bold text-[#0f172a]">
                Choose Membership Package
              </label>

              {packages.length === 0 ? (
                <p className="text-xs text-[#64748b]">No active packages available right now.</p>
              ) : (
                <div className="space-y-2">
                  {packages.map((pack) => (
                    <div
                      key={pack.id}
                      onClick={() => setSelectedPackageId(pack.id)}
                      className={`cursor-pointer rounded-xl border p-3.5 transition flex items-center justify-between ${
                        selectedPackageId === pack.id
                          ? "border-[#f43f5e] bg-white shadow-xs"
                          : "border-[#e2e8f0] bg-white/70 hover:bg-white"
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-[#0f172a]">{pack.name}</span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {pack.sessions} Sessions
                          </span>
                        </div>
                        <p className="text-[11px] text-[#64748b] mt-0.5">
                          {pack.category} · Valid for {pack.validityDays} days · Mode: {pack.deliveryMode}
                        </p>
                      </div>
                      <span className="text-sm font-extrabold text-[#0f172a]">
                        {formatPaise(pack.priceMinor)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 2. Conditional Form Section B: PERSONAL 1-ON-1 COACHING */}
          {bookingType === "PERSONAL" && (
            <div className="space-y-4 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4.5">
              <p className="text-xs font-bold text-[#0f172a]">Schedule 1-on-1 Personal Session</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-bold text-[#475569] mb-1">
                    Preferred Date *
                  </label>
                  <input
                    type="date"
                    value={date}
                    min={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#475569] mb-1">
                    Preferred Time *
                  </label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">
                  Training Delivery Mode *
                </label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="radio"
                      name="coachingMode"
                      checked={mode === "IN_PERSON"}
                      onChange={() => setMode("IN_PERSON")}
                    />
                    <span>Studio / In Person</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="radio"
                      name="coachingMode"
                      checked={mode === "ONLINE"}
                      onChange={() => setMode("ONLINE")}
                    />
                    <span>Online Virtual Session</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* 2. Conditional Form Section C: UPCOMING COACHING SESSION */}
          {bookingType === "SESSION" && (
            <div className="space-y-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4.5">
              <label className="block text-xs font-bold text-[#0f172a]">
                Choose Upcoming Scheduled Session
              </label>
              {sessions.length === 0 ? (
                <p className="text-xs text-[#64748b]">No scheduled upcoming sessions right now.</p>
              ) : (
                <select
                  value={selectedSessionId}
                  onChange={(e) => setSelectedSessionId(e.target.value)}
                  className="w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-xs font-semibold"
                >
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} · {new Date(s.startsAt).toLocaleDateString("en-IN")}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* 2. Conditional Form Section D: GROUP CLASS */}
          {bookingType === "CLASS" && (
            <div className="space-y-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4.5">
              <label className="block text-xs font-bold text-[#0f172a]">
                Choose Group Fitness Class
              </label>
              {classes.length === 0 ? (
                <p className="text-xs text-[#64748b]">No group classes published currently.</p>
              ) : (
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-xs font-semibold"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} · {formatPaise(c.feeMinor)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* 3. Optional Goals & Notes */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-[#0f172a] mb-1">
                Your Fitness Goals (Optional)
              </label>
              <textarea
                value={goals}
                onChange={(e) => setGoals(e.target.value)}
                placeholder="e.g. Core strength, postnatal fitness, posture correction..."
                className="w-full min-h-[60px] rounded-xl border border-[#cbd5e1] bg-white p-2.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0f172a] mb-1">
                Special Requirements or Health Considerations (Optional)
              </label>
              <textarea
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                placeholder="e.g. Lower back pain, prior injury, dietary restrictions..."
                className="w-full min-h-[60px] rounded-xl border border-[#cbd5e1] bg-white p-2.5 text-xs"
              />
            </div>
          </div>

          {/* 4. Terms and Agreement */}
          <div className="rounded-xl bg-[#f8fafc] p-3 border border-[#e2e8f0]">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#475569]">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="mt-0.5 rounded"
              />
              <span>
                I accept the displayed price, cancellation policy, and understand that paid booking
                requests stay pending until verified and accepted by the coach.
              </span>
            </label>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer Order Summary & Primary CTA */}
        <div className="border-t border-[#e2e8f0] bg-white p-4.5 sm:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
          <div>
            <span className="text-[11px] text-[#64748b] block">Total Payable:</span>
            <span className="text-xl font-black text-[#0f172a]">
              {formatPaise(payableAmountMinor)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={pending}
              className="rounded-xl border border-[#cbd5e1] px-4 py-2.5 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc] transition"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => void handleConfirmBooking()}
              className="rounded-xl bg-[#f43f5e] px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-[#e11d48] transition disabled:opacity-50"
            >
              {pending ? "Creating Booking…" : "Proceed to Checkout →"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
