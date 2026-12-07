import Link from "next/link";
import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorPracticeSummary, extractDoctorSlotConfig } from "@/server/services/doctor-service";
import { generateDayPreviewSlots } from "@/lib/slots";
import { prisma } from "@/server/database/prisma";
import { localDateParts, fromLocal, formatWhen } from "@/lib/time";
import { BookingPill, PageHeader, modeLabel } from "@/components/doctors/ui";
import type { DoctorProfessionalData } from "@/lib/doctor-profile";

export const dynamic = "force-dynamic";

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function formatMinute(m: number) {
  const h24 = Math.floor(m / 60);
  const min = m % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(min).padStart(2, "0")} ${suffix}`;
}

export default async function DoctorCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; month?: string }>;
}) {
  const user = await requireCompletedDoctorProfile();
  const params = await searchParams;
  const view = params.view === "day" || params.view === "month" ? params.view : "week";
  const [summary, profile] = await Promise.all([
    doctorPracticeSummary(user.id),
    prisma.doctorProfile.findUnique({ where: { userId: user.id } }),
  ]);
  const rules = profile
    ? await prisma.availabilityRule.findMany({
        where: { ownerId: user.id, resourceId: profile.id },
        orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }],
      })
    : [];

  const pData = profile?.professionalData as DoctorProfessionalData | null;
  const blockedDates = new Set(pData?.consultation?.blockedDates || []);
  const breakStart = pData?.consultation?.breakStart || "";
  const breakEnd = pData?.consultation?.breakEnd || "";
  const slotConfig = extractDoctorSlotConfig(pData);

  const rulesByDay = new Map<number, typeof rules>();
  for (const rule of rules) {
    rulesByDay.set(rule.dayOfWeek, [...(rulesByDay.get(rule.dayOfWeek) || []), rule]);
  }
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
    if (parts.year === year && parts.month === month) {
      byDay.set(parts.day, [...(byDay.get(parts.day) || []), item]);
    }
  }

  const label = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);
  const focusDay = year === today.year && month === today.month ? today.day : 1;
  const focusWeekday = localDateParts(fromLocal(year, month, focusDay, 12 * 60)).dayOfWeek;
  const visibleDays =
    view === "day"
      ? [focusDay]
      : Array.from({ length: 7 }, (_, index) => focusDay - focusWeekday + index).filter(
          (day) => day >= 1 && day <= daysInMonth,
        );

  const href = (nextView: string, nextMonth = `${year}-${month}`) =>
    `/doctors/dashboard/calendar?view=${nextView}&month=${nextMonth}`;

  return (
    <section className="space-y-5">
      <PageHeader
        eyebrow="Practice"
        title="Schedule"
        description="Weekly and daily schedule synchronized with your Availability and My Profile settings (Asia/Kolkata)."
        actions={
          <div className="flex flex-wrap gap-2">
            {(["week", "day", "month"] as const).map((item) => (
              <Link
                key={item}
                className={view === item ? "bg-brand" : "btn-secondary"}
                href={href(item)}
              >
                {item[0].toUpperCase() + item.slice(1)}
              </Link>
            ))}
            <Link className="btn-secondary" href="/doctors/dashboard/availability">
              Edit Availability
            </Link>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[var(--navy)]">{label}</h2>
        <div className="flex gap-2">
          <Link className="btn-secondary" href={href(view, `${prev.year}-${prev.month}`)}>
            Previous
          </Link>
          <Link className="btn-secondary" href={href(view, `${next.year}-${next.month}`)}>
            Next
          </Link>
        </div>
      </div>

      {/* Legend + Break & Blocked Info */}
      <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold">
        <span className="rounded-full border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-1 text-[var(--success)]">
          Booked / Confirmed
        </span>
        <span className="rounded-full border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3 py-1 text-[var(--warning)]">
          Pending Payment
        </span>
        <span className="rounded-full border border-line bg-white px-3 py-1 text-[var(--navy)]">
          Available Window
        </span>
        {breakStart && breakEnd ? (
          <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-amber-800">
            Daily Break: {breakStart} – {breakEnd}
          </span>
        ) : null}
        {blockedDates.size > 0 ? (
          <span className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-red-700">
            {blockedDates.size} Blocked Date(s)
          </span>
        ) : null}
      </div>

      {view === "month" ? (
        <div className="surface overflow-x-auto">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-7 border-b border-line bg-[#f8fafc] text-center text-xs font-semibold text-muted">
              {dayNames.map((name) => (
                <div key={name} className="px-2 py-3">
                  {name}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {cells.map((day, index) => {
                const date = day ? fromLocal(year, month, day, 12 * 60) : null;
                const weekday = date ? localDateParts(date).dayOfWeek : -1;
                const dateKey = day
                  ? `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
                  : "";
                const isBlocked = dateKey ? blockedDates.has(dateKey) : false;
                const items = day ? byDay.get(day) || [] : [];
                return (
                  <div key={index} className="min-h-24 border-b border-r border-line p-2">
                    {day ? (
                      <>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold">{day}</span>
                          {isBlocked ? (
                            <span className="text-[10px] font-bold text-red-600">Blocked</span>
                          ) : workingDays.has(weekday) ? (
                            <span className="text-[10px] font-semibold text-emerald-700">Open</span>
                          ) : null}
                        </div>
                        <div className="mt-2 grid gap-1">
                          {items.slice(0, 2).map((item) => (
                            <p key={item.id} className="truncate text-[11px]">
                              {item.member.name}
                            </p>
                          ))}
                          {items.length > 2 ? (
                            <p className="text-[11px] text-muted">+{items.length - 2}</p>
                          ) : null}
                        </div>
                      </>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-3">
          {visibleDays.map((day) => {
            const date = fromLocal(year, month, day, 12 * 60);
            const weekday = localDateParts(date).dayOfWeek;
            const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const isBlocked = blockedDates.has(dateKey);
            const dayRules = rulesByDay.get(weekday) || [];
            const dayBookings = byDay.get(day) || [];

            return (
              <article key={day} className="surface p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
                  <h3 className="font-bold text-[var(--navy)]">
                    {dayNames[weekday]}, {day} {label}
                  </h3>
                  {isBlocked ? (
                    <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                      Blocked Date
                    </span>
                  ) : dayRules.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {dayRules.map((r) => (
                        <span
                          key={r.id}
                          className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700"
                        >
                          Available: {formatMinute(r.startMinute)} – {formatMinute(r.endMinute)}
                        </span>
                      ))}
                      <span className="rounded-full border border-line bg-[#f8fafc] px-2.5 py-0.5 text-xs font-semibold text-[var(--navy)]">
                        {
                          generateDayPreviewSlots({
                            intervals: dayRules.map((r) => ({ startMinute: r.startMinute, endMinute: r.endMinute })),
                            durationMinutes: slotConfig.durationMinutes,
                            bufferMinutes: slotConfig.bufferMinutes,
                            breakRange: slotConfig.breakRange,
                          }).length
                        }{" "}
                        slots ({slotConfig.durationMinutes}m)
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-muted">Day Off</span>
                  )}
                </div>

                {dayBookings.length === 0 ? (
                  <p className="text-xs text-muted">No booked appointments on this day.</p>
                ) : (
                  <div className="grid gap-2">
                    {dayBookings.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f8fafc] p-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[var(--navy)]">{item.member.name}</p>
                          <p className="text-muted">
                            {formatWhen(item.startsAt)} · {modeLabel(item.mode)}
                          </p>
                        </div>
                        <BookingPill status={item.status} />
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
