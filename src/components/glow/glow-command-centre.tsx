"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Bell,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  IndianRupee,
  MapPin,
  Package,
  Plus,
  Scissors,
  Sparkles,
  Star,
  UserCheck,
  Users,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { EmptyNote, GlowStatusPill, Kpi } from "@/components/glow/glow-ui";

type Booking = {
  id: string;
  startsAt: string | Date;
  endsAt: string | Date;
  status: string;
  memberName: string;
  serviceName: string;
  stylistName: string | null;
  paymentStatus: string;
  amountMinor: number;
};

export function GlowCommandCentre({
  data,
}: {
  data: {
    salon: {
      name: string;
      providerType: string;
      designation: string | null;
      city: string;
      acceptingBookings: boolean;
      primarySpecialization: string | null;
      photoFileId: string | null;
      coverFileId: string | null;
      isDemo: boolean;
    };
    ownerName: string;
    percent: number;
    metrics: {
      today: number;
      upcoming: number;
      pending: number;
      completed: number;
      activeServices: number;
      customers: number;
      netMinor: number;
      ratingAverage: number | null;
      ratingCount: number;
      staff: number;
    };
    todayQueue: Booking[];
    upcoming: Booking[];
    week: { date: string; count: number; blocked: boolean; isToday: boolean }[];
    popular: { name: string; count: number; category: string }[];
    packages: { id: string; name: string; priceMinor: number; active: boolean }[];
    offers: { id: string; title: string; percentOff: number; active: boolean }[];
    staff: { id: string; name: string; designation: string | null; specialization: string }[];
    reviews: { id: string; rating: number; comment: string; author: string }[];
    notifications: { id: string; title: string; body: string }[];
  };
}) {
  const [selected, setSelected] = useState(data.week.find((day) => day.isToday)?.date || data.week[0]?.date);
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  }, []);
  const selectedDay = data.week.find((day) => day.date === selected);
  const selectedCount = selectedDay?.count || 0;
  const independent = data.salon.providerType === "INDEPENDENT";
  const maxPop = Math.max(1, ...data.popular.map((p) => p.count));
  const initials =
    data.salon.name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "GS";

  return (
    <div className="space-y-6">
      {/* Premium Welcome Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#fecdd3]/80 bg-gradient-to-br from-[#fff1f2]/90 via-white to-[#f5f0fa]/60 p-5 shadow-xs sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-gradient-to-br from-[#ffe4e6]/70 to-transparent"
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-4 sm:items-center">
            <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-[#fecdd3] bg-white text-xl font-black text-[#e11d48] shadow-xs sm:h-20 sm:w-20">
              {data.salon.photoFileId ? (
                <img src={`/api/files/${data.salon.photoFileId}`} alt={data.salon.name} className="h-full w-full object-cover" />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    independent ? "bg-[#f5f0fa] text-[#581c47]" : "bg-[#ffe4e6] text-[#e11d48]"
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  {independent ? "Independent Stylist Studio" : "Glow Space Salon"}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    data.salon.acceptingBookings
                      ? "border-emerald-200 bg-emerald-50 text-[#059669]"
                      : "border-slate-200 bg-slate-50 text-[#64748b]"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${data.salon.acceptingBookings ? "bg-[#059669]" : "bg-slate-400"}`} />
                  {data.salon.acceptingBookings ? "Accepting Bookings" : "Offline for New Bookings"}
                </span>
                {data.salon.isDemo ? (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                    Demo Profile
                  </span>
                ) : null}
              </div>

              <h1 className="mt-2 text-2xl font-black tracking-tight text-[#0f172a] sm:text-3xl">
                {greeting}, {data.ownerName}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#334155]">
                <span className="font-bold text-[#0f172a]">{data.salon.name}</span>
                <span>· {data.salon.designation || (independent ? "Independent Beauty Professional" : "Beauty & Wellness Studio")}</span>
                {data.salon.primarySpecialization ? <span>· {data.salon.primarySpecialization}</span> : null}
                {data.salon.city ? (
                  <span className="inline-flex items-center gap-1 text-xs text-[#64748b]">
                    <MapPin className="h-3.5 w-3.5 text-[#f43f5e]" />
                    {data.salon.city}
                  </span>
                ) : null}
              </p>
              <p className="mt-1 text-xs text-[#64748b]">
                {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} · Profile Completeness {data.percent}%
              </p>
            </div>
          </div>

          {data.salon.coverFileId ? (
            <div className="hidden h-24 w-48 shrink-0 overflow-hidden rounded-2xl border border-[#fecdd3] bg-white shadow-xs xl:block">
              <img src={`/api/files/${data.salon.coverFileId}`} alt={`${data.salon.name} cover`} className="h-full w-full object-cover" />
            </div>
          ) : null}
        </div>

        {/* Quick Actions */}
        <div className="relative mt-5 flex flex-wrap gap-2.5 border-t border-[#fecdd3]/60 pt-4">
          <Link
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#e11d48]"
            href="/salons/appointments"
          >
            <CalendarCheck className="h-3.5 w-3.5" />
            Manage Appointments
          </Link>
          <Link
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-bold text-[#0f172a] transition hover:border-[#fecdd3] hover:bg-[#fff1f2]/60"
            href="/salons/services"
          >
            <Plus className="h-3.5 w-3.5 text-[#e11d48]" />
            Add Service
          </Link>
          <Link
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-bold text-[#0f172a] transition hover:border-[#fecdd3] hover:bg-[#fff1f2]/60"
            href="/salons/availability"
          >
            <Clock3 className="h-3.5 w-3.5 text-[#581c47]" />
            Manage Availability
          </Link>
          <Link
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-bold text-[#0f172a] transition hover:border-[#fecdd3] hover:bg-[#fff1f2]/60"
            href="/salons/profile"
          >
            <UserCheck className="h-3.5 w-3.5 text-[#64748b]" />
            My Profile
          </Link>
        </div>
      </section>

      {/* KPI Grid */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          href="/salons/appointments"
          icon={<CalendarCheck className="h-4 w-4" />}
          label="Today's Appointments"
          value={String(data.metrics.today)}
          hint="Scheduled for today"
          accent="rose"
        />
        <Kpi
          href="/salons/appointments"
          icon={<Clock3 className="h-4 w-4" />}
          label="Upcoming Visits"
          value={String(data.metrics.upcoming)}
          hint="Pending & confirmed"
          accent="plum"
        />
        <Kpi
          href="/salons/appointments"
          icon={<Sparkles className="h-4 w-4" />}
          label="Pending Requests"
          value={String(data.metrics.pending)}
          hint="Awaiting your confirmation"
          accent="champagne"
        />
        <Kpi
          href="/salons/appointments"
          icon={<CheckCircle2 className="h-4 w-4" />}
          label="Completed Services"
          value={String(data.metrics.completed)}
          hint="Fulfilled appointments"
          accent="emerald"
        />
        <Kpi
          href="/salons/services"
          icon={<Scissors className="h-4 w-4" />}
          label="Active Services"
          value={String(data.metrics.activeServices)}
          hint="Visible in marketplace"
          accent="rose"
        />
        <Kpi
          href="/salons/customers"
          icon={<Users className="h-4 w-4" />}
          label="Customers"
          value={String(data.metrics.customers)}
          hint="Members with booking history"
          accent="plum"
        />
        <Kpi
          href="/salons/earnings"
          icon={<IndianRupee className="h-4 w-4" />}
          label="Net Earnings (Sandbox)"
          value={formatPaise(data.metrics.netMinor)}
          hint="Recorded provider share · Not a bank payout"
          accent="emerald"
        />
        <Kpi
          href="/salons/reviews"
          icon={<Star className="h-4 w-4" />}
          label="Average Rating"
          value={data.metrics.ratingCount ? `${data.metrics.ratingAverage} ★` : "—"}
          hint={data.metrics.ratingCount ? `From ${data.metrics.ratingCount} verified review${data.metrics.ratingCount === 1 ? "" : "s"}` : "No reviews yet"}
          accent="champagne"
        />
      </section>

      {/* Today's Queue + This Week */}
      <section className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
        <article className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarCheck className="h-5 w-5 text-[#f43f5e]" />
              <h2 className="text-base font-black text-[#0f172a]">Today&apos;s Queue</h2>
            </div>
            <Link className="inline-flex items-center gap-1 text-xs font-bold text-[#e11d48] hover:underline" href="/salons/appointments">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {data.todayQueue.length === 0 ? (
              <EmptyNote
                title="No appointments scheduled for today"
                body="New customer bookings for today will appear here with service, stylist, and payment status."
                actionLabel="View All Appointments"
                actionHref="/salons/appointments"
              />
            ) : (
              data.todayQueue.map((item) => <BookingRow key={item.id} item={item} />)
            )}
          </div>
        </article>

        <article className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-[#581c47]" />
              <h2 className="text-base font-black text-[#0f172a]">This Week</h2>
            </div>
            <Link className="inline-flex items-center gap-1 text-xs font-bold text-[#e11d48] hover:underline" href="/salons/calendar">
              Full calendar <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-7 gap-1.5">
            {data.week.map((day) => {
              const isSelected = selected === day.date;
              const weekdayLabel = new Date(`${day.date}T12:00:00Z`).toLocaleDateString("en-IN", { weekday: "short" });
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelected(day.date)}
                  className={`rounded-2xl border px-1 py-2.5 text-center transition ${
                    isSelected
                      ? "border-[#f43f5e] bg-[#f43f5e] text-white shadow-xs"
                      : day.blocked
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : day.isToday
                          ? "border-[#fecdd3] bg-[#fff1f2] text-[#e11d48]"
                          : "border-[#e2e8f0] bg-[#f8fafc] text-[#334155] hover:border-[#fecdd3]"
                  }`}
                >
                  <span className="block text-[10px] font-semibold opacity-80">{weekdayLabel}</span>
                  <span className="mt-0.5 block text-sm font-black">{day.date.slice(8)}</span>
                  <span className="mt-0.5 block text-[10px] font-bold">{day.blocked ? "Off" : day.count}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 rounded-2xl border border-[#f1f5f9] bg-[#f8fafc] px-4 py-3 text-xs text-[#334155]">
            <span className="font-bold text-[#0f172a]">{selected}:</span>{" "}
            {selectedDay?.blocked ? (
              <span className="font-semibold text-amber-700">Marked as blocked / holiday</span>
            ) : (
              <span>
                {selectedCount} appointment{selectedCount === 1 ? "" : "s"} scheduled
              </span>
            )}
          </div>
        </article>
      </section>

      {/* Secondary Operational Grid */}
      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <article className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-black text-[#0f172a]">Upcoming Appointments</h2>
            <Link className="text-xs font-bold text-[#e11d48] hover:underline" href="/salons/appointments">
              Manage
            </Link>
          </div>
          <div className="mt-3 space-y-2.5">
            {data.upcoming.length ? (
              data.upcoming.map((item) => <BookingRow key={item.id} item={item} />)
            ) : (
              <EmptyNote title="No upcoming visits" body="Confirmed and pending appointments appear here." />
            )}
          </div>
        </article>

        <article className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-black text-[#0f172a]">Service Performance</h2>
            <Link className="text-xs font-bold text-[#e11d48] hover:underline" href="/salons/services">
              Catalogue
            </Link>
          </div>
          <div className="mt-3 space-y-3">
            {data.popular.length ? (
              data.popular.map((item) => (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-bold text-[#0f172a]">
                      {item.name} <span className="font-normal text-[#64748b]">· {item.category}</span>
                    </span>
                    <span className="shrink-0 font-bold text-[#e11d48]">{item.count} bookings</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#f1f5f9]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#f43f5e] to-[#be647c]"
                      style={{ width: `${Math.round((item.count / maxPop) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <EmptyNote title="No booking history yet" body="Popular services are ranked from completed and active bookings." />
            )}
          </div>
        </article>

        <article className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-[#581c47]" />
              <h2 className="text-base font-black text-[#0f172a]">Packages &amp; Offers</h2>
            </div>
            <Link className="text-xs font-bold text-[#e11d48] hover:underline" href="/salons/packages">
              Manage
            </Link>
          </div>
          <div className="mt-3 space-y-2 text-xs">
            {data.packages.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-2 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2.5">
                <span className="truncate font-bold text-[#0f172a]">{item.name}</span>
                <span className="shrink-0 font-extrabold text-[#e11d48]">{formatPaise(item.priceMinor)}</span>
              </div>
            ))}
            {data.offers.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-2 rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/70 px-3.5 py-2.5">
                <span className="truncate font-bold text-[#0f172a]">{item.title}</span>
                <span className="shrink-0 rounded-full bg-[#f43f5e] px-2 py-0.5 text-[10px] font-bold text-white">
                  {item.percentOff}% OFF
                </span>
              </div>
            ))}
            {data.packages.length + data.offers.length === 0 ? (
              <EmptyNote title="No active offers" body="Create a beauty package or seasonal discount offer." actionLabel="Create Offer" actionHref="/salons/packages" />
            ) : null}
          </div>
        </article>

        {!independent ? (
          <article className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-black text-[#0f172a]">Staff on the Floor</h2>
                <p className="text-xs text-[#64748b]">{data.metrics.staff} active stylists</p>
              </div>
              <Link className="text-xs font-bold text-[#e11d48] hover:underline" href="/salons/staff">
                Directory
              </Link>
            </div>
            <div className="mt-3 space-y-2">
              {data.staff.length ? (
                data.staff.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2.5">
                    <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#ffe4e6] text-xs font-black text-[#e11d48]">
                      {item.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0f172a]">{item.name}</p>
                      <p className="truncate text-[11px] text-[#64748b]">{item.designation || item.specialization}</p>
                    </div>
                  </div>
                ))
              ) : (
                <EmptyNote title="No stylists added" body="Add salon staff members to assign appointments." actionLabel="Add Staff" actionHref="/salons/staff" />
              )}
            </div>
          </article>
        ) : null}

        <article className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-black text-[#0f172a]">Recent Reviews</h2>
            <Link className="text-xs font-bold text-[#e11d48] hover:underline" href="/salons/reviews">
              All reviews
            </Link>
          </div>
          <div className="mt-3 space-y-2.5">
            {data.reviews.length ? (
              data.reviews.map((item) => (
                <div key={item.id} className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0f172a]">{item.author}</span>
                    <span className="font-bold text-amber-600">{item.rating} ★</span>
                  </div>
                  <p className="mt-1 break-words text-[#475569]">{item.comment}</p>
                </div>
              ))
            ) : (
              <EmptyNote title="No reviews yet" body="Verified ratings appear here after customers review completed appointments." />
            )}
          </div>
        </article>

        <article className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#e11d48]" />
              <h2 className="text-base font-black text-[#0f172a]">Recent Notifications</h2>
            </div>
            <Link className="text-xs font-bold text-[#e11d48] hover:underline" href="/salons/notifications">
              View all
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {data.notifications.length ? (
              data.notifications.map((item) => (
                <div key={item.id} className="rounded-2xl border border-[#f1f5f9] bg-[#f8fafc] p-3 text-xs">
                  <p className="font-bold text-[#0f172a]">{item.title}</p>
                  <p className="mt-0.5 text-[#64748b]">{item.body}</p>
                </div>
              ))
            ) : (
              <EmptyNote title="You are all caught up" body="Booking and verification alerts appear here." />
            )}
          </div>
        </article>
      </section>
    </div>
  );
}

function BookingRow({ item }: { item: Booking }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-3 text-xs transition hover:border-[#fecdd3]">
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#ffe4e6] text-xs font-black text-[#e11d48]">
          {item.memberName.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-[#0f172a]">{item.memberName}</p>
          <p className="truncate text-xs text-[#475569]">
            {item.serviceName}
            {item.stylistName ? ` · ${item.stylistName}` : ""}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748b]">{formatWhen(new Date(item.startsAt))}</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        <GlowStatusPill status={item.status} />
        <GlowStatusPill status={item.paymentStatus} />
      </div>
    </div>
  );
}
