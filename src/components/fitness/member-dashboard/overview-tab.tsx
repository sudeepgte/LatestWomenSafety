"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  FileDown,
  QrCode,
  Sparkles,
} from "lucide-react";
import {
  computeMetricSummaries,
  evaluateMembershipEligibility,
  type FitnessTabKey,
  type MemberFitnessDashboardPayload,
  type SerializedMembership,
} from "@/lib/fitness-member-dashboard";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { useToasts } from "@/components/ui/toast";
import {
  AttendanceStatusPill,
  BookingStatusPill,
  MembershipStatusPill,
  TrainerAvatar,
} from "@/components/fitness/member-dashboard/shared-badges";

export function OverviewTab({
  data,
  onSelectTab,
  onOpenQrPass,
}: {
  data: MemberFitnessDashboardPayload;
  onSelectTab: (tab: FitnessTabKey) => void;
  onOpenQrPass: (membership: SerializedMembership) => void;
}) {
  const push = useToasts((s) => s.push);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [featuredQrUrl, setFeaturedQrUrl] = useState<string>("");

  const activePass =
    data.memberships.find((m) => evaluateMembershipEligibility(m).eligible) ??
    data.memberships[0] ??
    null;

  const metricCards = computeMetricSummaries(data.metrics).filter((m) => m.latestValue !== null).slice(0, 4);
  const latestNote = [...data.metrics].reverse().find((m) => m.notes.trim().length > 0);

  useEffect(() => {
    if (!activePass) {
      setFeaturedQrUrl("");
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(activePass.reference, {
      width: 220,
      margin: 1,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    }).then((url) => {
      if (!cancelled) setFeaturedQrUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [activePass]);

  function copyReference(m: SerializedMembership) {
    void navigator.clipboard?.writeText(m.reference);
    setCopiedId(m.id);
    push(`Copied code ${m.reference}`, "ok");
    setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <div className="space-y-6">
      {/* Row 1: Balanced Membership Summary (Left 7 cols) + Digital Fitness Pass Spotlight (Right 5 cols) */}
      <div className="grid gap-5 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-black text-[var(--navy)]">Membership Summary</h2>
                <p className="text-xs text-slate-500">Your current training plan, utilization, and billing status.</p>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab("memberships")}
                className="inline-flex items-center gap-1 text-xs font-bold text-[var(--primary-button)] hover:underline"
              >
                All Memberships ({data.memberships.length}) <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {!activePass ? (
              <div className="py-8 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--rose-soft)] text-[var(--primary-button)]">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h3 className="mt-3 text-sm font-bold text-[var(--navy)]">Start Your Fitness Membership</h3>
                <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                  Choose a verified Fight D Fear coach to unlock 1-on-1 training packages, group sessions, Digital QR passes, and progress tracking.
                </p>
                <Link
                  href="/fitness"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)]"
                >
                  Browse Coaches & Packages <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              (() => {
                const elig = evaluateMembershipEligibility(activePass);
                const pct =
                  elig.isUnlimited || activePass.sessionsTotal === 0
                    ? 100
                    : Math.min(100, Math.round((activePass.sessionsUsed / activePass.sessionsTotal) * 100));

                return (
                  <div className="mt-4 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <TrainerAvatar name={activePass.trainerName} photoUrl={activePass.trainerPhotoUrl} />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-black text-[var(--navy)]">{activePass.packageName}</h3>
                            <MembershipStatusPill membership={activePass} />
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Coach <strong className="text-slate-700">{activePass.trainerName}</strong> · {activePass.category} ·{" "}
                            {activePass.deliveryMode.replaceAll("_", " ")}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-[var(--navy)] tabular-nums">
                        {formatPaise(activePass.priceMinor)}
                      </span>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-600">Session Credits Utilization</span>
                        <span className="font-black text-[var(--navy)] tabular-nums">
                          {elig.isUnlimited
                            ? `Unlimited (${activePass.sessionsUsed} attended)`
                            : `${elig.remainingSessions} of ${activePass.sessionsTotal} remaining`}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            elig.eligible ? "bg-[var(--primary-button)]" : "bg-amber-500"
                          }`}
                          style={{ width: `${elig.isUnlimited ? 100 : Math.max(8, 100 - pct)}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
                        <span>
                          Valid:{" "}
                          {activePass.startsAt && activePass.expiresAt
                            ? `${new Date(activePass.startsAt).toLocaleDateString("en-IN")} → ${new Date(activePass.expiresAt).toLocaleDateString("en-IN")}`
                            : "Starts once Coach confirms"}
                        </span>
                        {activePass.linkedBookingStatus ? (
                          <span>
                            Booking Status: <strong className="text-[var(--navy)]">{activePass.linkedBookingStatus}</strong>
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {!elig.eligible ? (
                      <p className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs font-medium text-amber-900">
                        {elig.reasonMessage}
                      </p>
                    ) : null}
                  </div>
                );
              })()
            )}
          </div>

          {activePass ? (
            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenQrPass(activePass)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--navy)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <QrCode className="h-3.5 w-3.5" /> Show QR Pass
                </button>
                <Link
                  href={`/fitness/trainer/${activePass.trainerUserId}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
                >
                  View Coach
                </Link>
                {activePass.paymentOrder && activePass.invoice ? (
                  <a
                    href={`/api/payments/orders/${activePass.paymentOrder.id}/invoice`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
                  >
                    <FileDown className="h-3.5 w-3.5 text-[var(--primary-button)]" /> Download Invoice
                  </a>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => onSelectTab("attendance")}
                className="text-xs font-bold text-[var(--primary-button)] hover:underline"
              >
                Open Check-In & Attendance →
              </button>
            </div>
          ) : null}
        </div>

        {/* Right 5 cols: Digital Pass Preview */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-[var(--navy)] text-white p-5 shadow-xs flex flex-col justify-between relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-rose-500/15 blur-2xl"
          />
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-rose-300">
                Digital Studio Pass
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-slate-200">
                {activePass ? (evaluateMembershipEligibility(activePass).eligible ? "Check-In Ready" : "Locked") : "No Pass"}
              </span>
            </div>
            <h2 className="mt-1.5 text-lg font-black text-white">{activePass ? activePass.packageName : "Scan & Check-In Ready"}</h2>
            <p className="text-xs text-slate-300">
              {activePass
                ? `Official saved pass code for Coach ${activePass.trainerName}`
                : "Enroll in a package to unlock your personal QR pass and instant check-in."}
            </p>
          </div>

          {activePass ? (
            <div className="my-4 flex items-center gap-4 rounded-2xl bg-white/10 border border-white/15 p-3.5 backdrop-blur-xs">
              <div className="shrink-0 rounded-xl bg-white p-2">
                {featuredQrUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={featuredQrUrl} alt={activePass.reference} className="h-20 w-20 object-contain" />
                ) : (
                  <div className="h-20 w-20 flex items-center justify-center text-[10px] text-slate-400">QR</div>
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Package Code</p>
                  <p className="font-mono text-sm font-black tracking-wider text-white truncate">
                    {activePass.reference}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyReference(activePass)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[var(--navy)] hover:bg-rose-50"
                  >
                    {copiedId === activePass.id ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenQrPass(activePass)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-600"
                  >
                    Enlarge
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="my-5 rounded-xl border border-white/15 bg-white/5 p-4 text-xs text-slate-300">
              Already have a session QR code from your coach? Use the Check-In Scanner tab anytime during live training.
            </div>
          )}

          <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-white/10">
            <span className="text-slate-300">
              {activePass ? evaluateMembershipEligibility(activePass).checkInStatusLabel : "Quick scanner available"}
            </span>
            <button
              type="button"
              onClick={() => onSelectTab("attendance")}
              className="font-bold text-rose-300 hover:text-white transition-colors"
            >
              Launch Scanner →
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Balanced Bookings Preview (Left 6 cols) + Recent Attendance & Progress Highlights (Right 6 cols) */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[var(--primary-button)]" />
              <h2 className="text-sm font-black uppercase tracking-wider text-[var(--navy)]">
                Recent & Upcoming Bookings
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab("bookings")}
              className="text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              View All ({data.bookings.length}) →
            </button>
          </div>

          {data.bookings.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No session or class bookings recorded yet.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {data.bookings.slice(0, 4).map((b) => (
                <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--navy)] truncate">{b.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {b.providerName} · {formatWhen(b.startsAt)} · {formatPaise(b.amountMinor)}
                    </p>
                  </div>
                  <BookingStatusPill status={b.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <h2 className="text-sm font-black uppercase tracking-wider text-[var(--navy)]">
                  Recent Check-Ins
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab("attendance")}
                className="text-xs font-bold text-[var(--primary-button)] hover:underline"
              >
                Full Log ({data.attendance.length}) →
              </button>
            </div>
            {data.attendance.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">No attendance check-ins recorded yet.</p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {data.attendance.slice(0, 3).map((mark) => (
                  <div key={mark.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-[var(--navy)] truncate">{mark.resourceTitle}</p>
                      <p className="text-[11px] text-slate-500">
                        Coach {mark.trainerName} · {formatWhen(mark.checkInAt || mark.createdAt)}
                      </p>
                    </div>
                    <AttendanceStatusPill status={mark.status} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[var(--primary-button)]" />
                <h2 className="text-sm font-black uppercase tracking-wider text-[var(--navy)]">
                  Latest Body Metrics & Coach Note
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab("progress")}
                className="text-xs font-bold text-[var(--primary-button)] hover:underline"
              >
                Progress & Charts →
              </button>
            </div>
            {metricCards.length === 0 && !latestNote ? (
              <p className="py-4 text-xs text-slate-500">
                Your coach has not recorded body measurements yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {metricCards.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {metricCards.map((mc) => (
                      <div key={mc.key} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5">
                        <p className="text-[10px] font-bold uppercase text-slate-500">{mc.label}</p>
                        <p className="mt-0.5 text-sm font-black text-[var(--navy)] tabular-nums">
                          {mc.latestValue} {mc.unit}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}
                {latestNote ? (
                  <p className="rounded-xl border border-rose-200/70 bg-[var(--rose-soft)] px-3 py-2 text-xs text-slate-700">
                    <strong className="text-[var(--navy)]">Coach {latestNote.trainerName}:</strong> &ldquo;{latestNote.notes}&rdquo;
                  </p>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
