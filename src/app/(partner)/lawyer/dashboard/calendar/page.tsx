import Link from "next/link";
import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { lawyerPracticeSummary } from "@/server/services/lawyer-service";
import { prisma } from "@/server/database/prisma";
import { localDateParts, fromLocal } from "@/lib/time";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const dynamic = "force-dynamic";

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

export default async function LawyerCalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; month?: string }> }) {
  const user = await requireCompletedLawyerProfile();
  const params = await searchParams;
  const view = params.view === "day" || params.view === "week" ? params.view : "month";
  const summary = await lawyerPracticeSummary(user.id);
  const profile = await prisma.lawyerProfile.findUnique({ where: { userId: user.id } });
  const rules = profile ? await prisma.availabilityRule.findMany({ where: { ownerId: user.id, resourceId: profile.id } }) : [];
  const workingDays = new Set(rules.map((rule) => rule.dayOfWeek));
  const today = localDateParts(new Date());
  const [yearText, monthText] = (params.month || `${today.year}-${today.month}`).split("-");
  const year = Number(yearText) || today.year;
  const month = Number(monthText) || today.month;
  const first = fromLocal(year, month, 1, 0);
  const firstParts = localDateParts(first);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = Array.from({ length: firstParts.dayOfWeek + daysInMonth }, (_, index) => {
    const day = index - firstParts.dayOfWeek + 1;
    return day > 0 ? day : null;
  });
  const byDay = new Map<number, typeof summary.consultations>();
  for (const item of summary.consultations) {
    const parts = localDateParts(item.startsAt);
    if (parts.year === year && parts.month === month) byDay.set(parts.day, [...(byDay.get(parts.day) || []), item]);
  }
  const label = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1)));
  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);

  return (
    <DashboardShell
      homeHref="/lawyer/dashboard"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      links={lawyerNav}
      groups={lawyerNavGroups}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Consultation Schedule</p>
            <h1 className="mt-1 text-3xl font-black text-[var(--navy)]">Practice Calendar</h1>
            <p className="mt-1 text-xs text-muted">Manage your daily, weekly, and monthly consultation diary.</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/lawyer/dashboard/calendar?month=${prev.year}-${prev.month}&view=${view}`}
              className="rounded-xl border border-line bg-white p-2 text-xs font-bold text-[var(--navy)] hover:bg-slate-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <span className="text-sm font-bold text-[var(--navy)] px-2">{label}</span>
            <Link
              href={`/lawyer/dashboard/calendar?month=${next.year}-${next.month}&view=${view}`}
              className="rounded-xl border border-line bg-white p-2 text-xs font-bold text-[var(--navy)] hover:bg-slate-50"
            >
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="surface rounded-2xl border border-line p-5">
          <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold text-muted border-b border-line pb-3 mb-3">
            {dayNames.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2 text-xs">
            {cells.map((day, idx) => {
              if (day === null) return <div key={idx} className="min-h-[80px] rounded-xl bg-slate-50/50" />;
              const dayOfWeek = (firstParts.dayOfWeek + day - 1) % 7;
              const isWorkDay = workingDays.has(dayOfWeek);
              const items = byDay.get(day) || [];
              const isToday = day === today.day && month === today.month && year === today.year;

              return (
                <div
                  key={idx}
                  className={`min-h-[80px] rounded-xl border p-2 flex flex-col justify-between ${
                    isToday
                      ? "border-[var(--primary-button)] bg-[var(--rose-soft)]/30"
                      : isWorkDay
                      ? "border-line bg-white"
                      : "border-slate-100 bg-slate-50/70 opacity-60"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`font-bold ${isToday ? "text-[var(--primary-button)] font-black" : "text-[var(--navy)]"}`}>
                      {day}
                    </span>
                    {isToday && <span className="text-[9px] font-bold text-[var(--primary-button)] uppercase">Today</span>}
                  </div>
                  {items.length > 0 && (
                    <div className="mt-1 space-y-1">
                      {items.slice(0, 2).map((item) => (
                        <div key={item.id} className="rounded bg-rose-100/70 px-1.5 py-0.5 text-[10px] font-semibold text-rose-900 truncate">
                          {item.member.name}
                        </div>
                      ))}
                      {items.length > 2 && <p className="text-[9px] text-muted font-bold">+{items.length - 2} more</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
