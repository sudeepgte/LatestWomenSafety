import Link from "next/link";
import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorPracticeSummary } from "@/server/services/doctor-service";
import { prisma } from "@/server/database/prisma";
import { localDateParts, fromLocal } from "@/lib/time";
import { BookingPill, PageHeader } from "@/components/doctors/ui";

export const dynamic = "force-dynamic";

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

export default async function DoctorCalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; month?: string }> }) {
  const user = await requireCompletedDoctorProfile();
  const params = await searchParams;
  const view = params.view === "day" || params.view === "week" ? params.view : "month";
  const summary = await doctorPracticeSummary(user.id);
  const profile = await prisma.doctorProfile.findUnique({ where: { userId: user.id } });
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
  const byDay = new Map<number, typeof summary.appointments>();
  for (const item of summary.appointments) {
    const parts = localDateParts(item.startsAt);
    if (parts.year === year && parts.month === month) byDay.set(parts.day, [...(byDay.get(parts.day) || []), item]);
  }
  const label = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1)));
  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);
  const focusDay = year === today.year && month === today.month ? today.day : 1;
  const focusWeekday = localDateParts(fromLocal(year, month, focusDay, 12 * 60)).dayOfWeek;
  const visibleDays = view === "day"
    ? [focusDay]
    : Array.from({ length: 7 }, (_, index) => focusDay - focusWeekday + index).filter((day) => day >= 1 && day <= daysInMonth);
  const href = (nextView: string, nextMonth = `${year}-${month}`) => `/doctors/dashboard/calendar?view=${nextView}&month=${nextMonth}`;

  return (
    <section>
      <PageHeader eyebrow="Practice" title="Calendar" description="Appointments and weekly working days from your saved schedule. Times use Asia/Kolkata." actions={
        <div className="flex gap-2">
          {(["month", "week", "day"] as const).map((item) => (
            <Link key={item} className={view === item ? "bg-brand" : "btn-secondary"} href={href(item)}>{item[0].toUpperCase() + item.slice(1)}</Link>
          ))}
        </div>
      } />
      <div className="mt-4 flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{label}</h2>
        <div className="flex gap-2">
          <Link className="btn-secondary" href={href(view, `${prev.year}-${prev.month}`)}>Previous</Link>
          <Link className="btn-secondary" href={href(view, `${next.year}-${next.month}`)}>Next</Link>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
        <span className="rounded-full border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-1 text-[var(--success)]">Confirmed</span>
        <span className="rounded-full border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3 py-1 text-[var(--warning)]">Pending payment</span>
        <span className="rounded-full border border-line px-3 py-1 text-muted">Working day</span>
      </div>
      {view === "month" ? (
        <div className="surface mt-4 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line bg-[#f8fafc] text-center text-xs font-semibold text-muted">
            {dayNames.map((name) => <div key={name} className="px-2 py-3">{name}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((day, index) => {
              const date = day ? fromLocal(year, month, day, 12 * 60) : null;
              const weekday = date ? localDateParts(date).dayOfWeek : -1;
              const items = day ? byDay.get(day) || [] : [];
              return (
                <div key={index} className="min-h-24 border-b border-r border-line p-2">
                  {day ? (
                    <>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold">{day}</span>
                        {workingDays.has(weekday) ? <span className="text-[var(--text-muted)]">Open</span> : null}
                      </div>
                      <div className="mt-2 grid gap-1">
                        {items.slice(0, 2).map((item) => <p key={item.id} className="truncate text-[11px]">{item.member.name}</p>)}
                        {items.length > 2 ? <p className="text-[11px] text-muted">+{items.length - 2}</p> : null}
                      </div>
                    </>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-4 grid gap-3">
          {visibleDays.map((day) => (
            <article key={day} className="surface p-4">
              <h3 className="font-semibold">{day} {label}</h3>
              {(byDay.get(day) || []).length === 0 ? <p className="mt-2 text-sm text-muted">No appointments.</p> : (byDay.get(day) || []).map((item) => (
                <div key={item.id} className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>{item.member.name}</span>
                  <BookingPill status={item.status} />
                </div>
              ))}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
