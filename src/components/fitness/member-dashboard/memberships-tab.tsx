"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Check,
  ChevronRight,
  Copy,
  CreditCard,
  ExternalLink,
  FileDown,
  QrCode,
  Receipt,
  Sparkles,
  Star,
} from "lucide-react";
import {
  evaluateMembershipEligibility,
  type FitnessTabKey,
  type MemberFitnessDashboardPayload,
  type SerializedMembership,
} from "@/lib/fitness-member-dashboard";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { useToasts } from "@/components/ui/toast";
import { MembershipStatusPill, TrainerAvatar } from "@/components/fitness/member-dashboard/shared-badges";

export function MembershipsTab({
  data,
  onOpenQrPass,
  onSelectTab,
}: {
  data: MemberFitnessDashboardPayload;
  onOpenQrPass: (membership: SerializedMembership) => void;
  onSelectTab: (tab: FitnessTabKey) => void;
}) {
  const push = useToasts((s) => s.push);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  function copyCode(m: SerializedMembership) {
    void navigator.clipboard?.writeText(m.reference);
    setCopiedId(m.id);
    push(`Package code ${m.reference} copied!`, "ok");
    setTimeout(() => setCopiedId(null), 1800);
  }

  if (data.memberships.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--rose-soft)] text-[var(--primary-button)]">
          <Sparkles className="h-6 w-6" />
        </div>
        <h3 className="mt-3 text-base font-bold text-[var(--navy)]">No Fitness Memberships Yet</h3>
        <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
          Enroll in a verified coach&apos;s training package to unlock session credits, downloadable PDF receipts, and your Digital Studio Pass.
        </p>
        <Link
          href="/fitness"
          className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)]"
        >
          Find a Fitness Coach <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-5 md:grid-cols-2">
      {data.memberships.map((m) => {
        const elig = evaluateMembershipEligibility(m);
        const remainingPct = elig.isUnlimited
          ? 100
          : m.sessionsTotal > 0
            ? Math.max(0, Math.min(100, Math.round(((elig.remainingSessions ?? 0) / m.sessionsTotal) * 100)))
            : 0;

        const linkedBooking = m.linkedBookingId
          ? data.bookings.find((b) => b.id === m.linkedBookingId)
          : undefined;
        const canWriteReview = Boolean(linkedBooking && linkedBooking.status === "COMPLETED" && !linkedBooking.hasReviewed);

        return (
          <article
            key={m.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs hover:shadow-sm transition-shadow"
          >
            <div className="space-y-4">
              {/* Top status & category */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <MembershipStatusPill membership={m} />
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                  {m.category}
                </span>
              </div>

              {/* Package & Coach Info */}
              <div className="flex items-start gap-3">
                <TrainerAvatar name={m.trainerName} photoUrl={m.trainerPhotoUrl} />
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-black text-[var(--navy)] truncate">{m.packageName}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Coach <strong className="text-slate-700">{m.trainerName}</strong> ·{" "}
                    {m.deliveryMode.replaceAll("_", " ")}
                  </p>
                  {m.linkedBookingId ? (
                    <p className="mt-1 font-mono text-[10px] text-slate-400">
                      Booking Ref: {m.linkedBookingId.slice(0, 12)} ({m.linkedBookingStatus})
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Session Utilization Progress */}
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 space-y-2.5 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Purchased</span>
                    <span className="font-bold text-[var(--navy)] tabular-nums">
                      {elig.isUnlimited ? "Unlimited" : `${m.sessionsTotal} Credits`}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Used</span>
                    <span className="font-bold text-[var(--navy)] tabular-nums">{m.sessionsUsed}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Remaining</span>
                    <span className="font-black text-[var(--primary-button)] tabular-nums">
                      {elig.isUnlimited ? "Unlimited Sessions" : elig.remainingSessions}
                    </span>
                  </div>
                </div>

                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      elig.eligible ? "bg-[var(--primary-button)]" : m.status === "PAID_PENDING_ACCEPTANCE" ? "bg-amber-500" : "bg-slate-400"
                    }`}
                    style={{ width: `${elig.isUnlimited ? 100 : remainingPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-slate-500">
                  <div>
                    <span className="font-semibold text-slate-600">Start Date:</span>{" "}
                    {m.startsAt ? new Date(m.startsAt).toLocaleDateString("en-IN") : "Upon approval"}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-600">Expires:</span>{" "}
                    {m.expiresAt ? new Date(m.expiresAt).toLocaleDateString("en-IN") : `${m.validityDays}d post-start`}
                  </div>
                </div>
              </div>

              {/* Digital Pass Code Box */}
              {elig.eligible ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3.5 py-2.5">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      Official Membership Code
                    </span>
                    <span className="font-mono text-xs font-black text-[var(--navy)]">{m.reference}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyCode(m)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[var(--navy)] hover:bg-slate-50"
                    >
                      {copiedId === m.id ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenQrPass(m)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-[var(--primary-button)] hover:bg-rose-50"
                    >
                      <QrCode className="h-3 w-3" /> Show QR Pass
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                  {elig.reasonMessage}
                </div>
              )}

              {/* Payment & Invoice Box */}
              <div className="rounded-xl border border-slate-200/70 bg-white px-3.5 py-2.5 text-[11px] text-slate-600 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-bold text-[var(--navy)]">
                    <CreditCard className="h-3.5 w-3.5 text-slate-500" />
                    {formatPaise(m.paymentOrder?.amountMinor ?? m.priceMinor)} ·{" "}
                    {m.paymentOrder?.status || "PENDING"}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                    {m.paymentOrder?.provider === "SANDBOX" ? "Sandbox Payment" : m.paymentOrder?.provider || "SANDBOX"}
                  </span>
                </div>
                {m.paymentOrder ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500">
                    <span className="font-mono">Order: {m.paymentOrder.id.slice(0, 12)}…</span>
                    {m.invoice ? (
                      <span className="inline-flex items-center gap-1 font-mono text-[var(--navy)]">
                        <Receipt className="h-3 w-3 text-[var(--primary-button)]" /> {m.invoice.invoiceNumber}
                      </span>
                    ) : m.paymentOrder.paidAt ? (
                      <span>Paid {formatWhen(m.paymentOrder.paidAt)}</span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Footer Action Row — Only valid actions rendered */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/fitness/trainer/${m.trainerUserId}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
                >
                  Trainer Profile <ExternalLink className="h-3 w-3" />
                </Link>
                {m.paymentOrder && m.invoice ? (
                  <a
                    href={`/api/payments/orders/${m.paymentOrder.id}/invoice`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
                  >
                    <FileDown className="h-3.5 w-3.5 text-[var(--primary-button)]" /> Download Invoice
                  </a>
                ) : null}
                <button
                  type="button"
                  onClick={() => onSelectTab("attendance")}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
                >
                  View Attendance
                </button>
              </div>

              {canWriteReview ? (
                <button
                  type="button"
                  onClick={() => onSelectTab("reviews")}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--primary-button)] hover:underline"
                >
                  <Star className="h-3.5 w-3.5" /> Write a Review
                </button>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
