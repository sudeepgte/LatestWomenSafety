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
