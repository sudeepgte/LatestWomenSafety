import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { listEvents } from "@/server/services/event-service";
import { getCurrentUser } from "@/server/auth/session";
import { prisma } from "@/server/database/prisma";
import { EventWishlistButton } from "@/components/women-events/event-wishlist-button";
import {
  CalendarDays,
  Clock,
  Hourglass,
  MapPin,
  Ticket,
  Search,
  Sparkles,
  Users,
  ArrowRight,
  Filter,
  CheckCircle2,
  HeartHandshake,
  Briefcase,
  ShieldCheck,
  Palette,
  TrendingUp,
  Wallet,
  Award,
  Crown,
} from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Published Events | Discover Experiences & Empowering Gatherings | Fight D Fear",
};

const CATEGORY_ITEMS = [
  { label: "All Categories", value: "", icon: Sparkles },
  { label: "Health & Wellness", value: "Health & Wellness", icon: HeartHandshake },
  { label: "Career Development", value: "Career Development", icon: Briefcase },
  { label: "Self-Defence", value: "Self-Defence", icon: ShieldCheck },
  { label: "Arts & Culture", value: "Arts & Culture", icon: Palette },
  { label: "Professional Networking", value: "Professional Networking", icon: Users },
  { label: "Entrepreneurship", value: "Entrepreneurship", icon: TrendingUp },
  { label: "Women Empowerment", value: "Women Empowerment", icon: Crown },
  { label: "Leadership", value: "Leadership", icon: Award },
  { label: "Financial Literacy", value: "Financial Literacy", icon: Wallet },
];

function formatIstDate(date: Date | string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(date));
}

function formatIstTime(date: Date | string) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(date));
}

function formatIstDateTime(date: Date | string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(date));
}

function istDateKey(date: Date | string) {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date(date));
}

function formatEventMode(mode: string) {
  if (mode === "ONLINE") return "Online";
  if (mode === "HYBRID") return "Hybrid";
  return "Offline";
}

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (value) query.set(key, value);
  }
  const [data, currentUser] = await Promise.all([listEvents(query), getCurrentUser()]);
  const currentCategory = query.get("category") || "";
  const currentSort = query.get("sort") || "asc";
  const hasActiveFilters = Boolean(
    query.get("q") || query.get("city") || currentCategory || currentSort !== "asc",
  );

  const userRegMap = new Map<string, { id: string; status: string; paymentOrderId: string | null }>();
  if (currentUser && data.items.length > 0) {
    const regs = await prisma.eventRegistration.findMany({
      where: {
        memberId: currentUser.id,
        eventId: { in: data.items.map((e) => e.id) },
        status: { in: ["CONFIRMED", "PENDING_PAYMENT"] },
      },
      select: { id: true, eventId: true, status: true, paymentOrder: { select: { id: true } } },
    });
    for (const r of regs) {
      userRegMap.set(r.eventId, {
        id: r.id,
        status: r.status,
        paymentOrderId: r.paymentOrder?.id ?? null,
      });
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--navy)]">
      {/* Split-Layout Hero Section */}
      <section className="relative overflow-hidden bg-[var(--navy)] py-14 text-white sm:py-20">
        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#f43f5e_1px,transparent_1px)] [background-size:18px_18px]" />
        <div className="pointer-events-none -right-24 -top-24 absolute h-96 w-96 rounded-full bg-[var(--primary-button)]/20 blur-3xl" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)]/40 bg-[var(--rose-soft)]/15 px-3.5 py-1 text-xs font-bold text-rose-200">
              <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
              FIGHT D FEAR EXPERIENCES &amp; GATHERINGS
            </div>

            <h1 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl lg:text-6xl !text-white">
              Published Events
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Discover inspiring events, workshops and meetups crafted for women, by women.
            </p>
            <p className="mt-3 text-sm font-semibold italic tracking-wide text-rose-300">
              Learn. Connect. Grow.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3 text-xs">
              <a
                href="#all-events"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-5 py-3 font-bold text-white shadow-[var(--shadow-primary)] hover:bg-[var(--primary-button-hover)] transition"
              >
                Explore Events <ArrowRight className="h-3.5 w-3.5" />
              </a>
              <Link
                href="/women-events/host/register"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-3 font-semibold text-white hover:bg-white/15 transition"
              >
                Host Your Own Event
              </Link>
              <Link
                href="/women-events/my-registrations"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-3 font-semibold text-slate-200 hover:bg-slate-700 transition"
              >
                <Ticket className="h-3.5 w-3.5 text-rose-400" /> My Tickets &amp; Bookings
              </Link>
            </div>
          </div>

          {/* Right Split Visual Panel */}
          <div className="relative">
            <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-md shadow-2xl space-y-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                    Verified Women Community
                  </span>
                  <p className="mt-0.5 text-lg font-bold text-white">Safe &amp; Inspiring Spaces</p>
                </div>
                <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--primary-button)] text-white shadow-lg">
                  <Users className="h-5 w-5" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                  <ShieldCheck className="h-5 w-5 text-rose-300" />
                  <p className="mt-2 font-bold text-white">Verified Hosts</p>
                  <p className="mt-0.5 text-[11px] text-slate-300">Every organizer is vetted for safety</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                  <Ticket className="h-5 w-5 text-rose-300" />
                  <p className="mt-2 font-bold text-white">Instant QR Pass</p>
                  <p className="mt-0.5 text-[11px] text-slate-300">Seamless digital check-in at venue</p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-[var(--rose-soft)]/15 border border-rose-300/20 px-4 py-3 text-xs">
                <span className="font-semibold text-rose-100">
                  {data.total} {data.total === 1 ? "Upcoming Event" : "Upcoming Events"} Live
                </span>
                <span className="rounded-full bg-[var(--primary-button)] px-2.5 py-0.5 text-[10px] font-bold text-white">
                  Across India
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Horizontal Event Categories */}
      <section className="border-b border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
            {CATEGORY_ITEMS.map((cat) => {
              const Icon = cat.icon;
              const active = cat.value === "" ? !currentCategory : currentCategory === cat.value;
              const href = cat.value
                ? `/women-events?category=${encodeURIComponent(cat.value)}#all-events`
                : "/women-events#all-events";
              return (
                <Link
                  key={cat.label}
                  href={href}
                  className={`shrink-0 inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-semibold transition ${
                    active
                      ? "border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--primary-button)] shadow-xs"
                      : "border-line bg-white text-slate-600 hover:border-[var(--rose-border)] hover:bg-[var(--rose-soft)]/40"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-[var(--primary-button)]" : "text-slate-400"}`} />
                  <span>{cat.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* All Events & Filters */}
      <section id="all-events" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-black tracking-tight text-[var(--navy)] sm:text-3xl">
              All Events
            </h2>
            <p className="mt-1 text-sm text-muted">
              Explore all upcoming events and be a part of something amazing!
            </p>
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">
            {data.items.length} {data.items.length === 1 ? "Event Found" : "Events Available"}
          </p>
        </div>

        {/* Filter Bar */}
        <div className="mt-6 surface rounded-2xl border border-line p-5 shadow-xs">
          <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" action="/women-events">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
              <input
                className="has-left-icon w-full rounded-xl border border-line bg-white pr-3 py-2.5 text-xs text-[var(--navy)] placeholder-slate-400 focus:border-[var(--primary-button)] focus:outline-hidden"
                name="q"
                placeholder="Search Events by title or topic..."
                defaultValue={query.get("q") || ""}
              />
            </div>

            <div>
              <select
                className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-xs text-[var(--navy)] focus:border-[var(--primary-button)] focus:outline-hidden"
                name="category"
                defaultValue={currentCategory}
                aria-label="Filter by category"
              >
                <option value="">All Categories</option>
                {CATEGORY_ITEMS.slice(1).map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <input
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs text-[var(--navy)] placeholder-slate-400 focus:border-[var(--primary-button)] focus:outline-hidden"
                name="city"
                placeholder="All Locations (city/venue)..."
                defaultValue={query.get("city") || ""}
                aria-label="Filter by location"
              />
            </div>

            <div className="flex gap-2">
              <select
                className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-xs text-[var(--navy)] focus:border-[var(--primary-button)] focus:outline-hidden"
                name="sort"
                defaultValue={currentSort}
                aria-label="Sort events"
              >
                <option value="asc">Upcoming First</option>
                <option value="latest">Latest Added</option>
              </select>
              <button
                className="shrink-0 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition flex items-center justify-center gap-1.5"
                type="submit"
              >
                <Filter className="h-3.5 w-3.5" /> Filter
              </button>
            </div>
          </form>

          {hasActiveFilters ? (
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-xs">
              <span className="text-muted">Showing filtered results</span>
              <Link
                href="/women-events"
                className="font-bold text-[var(--primary-button)] hover:underline"
              >
                Clear All Filters
              </Link>
            </div>
          ) : null}
        </div>

        {/* Events Grid */}
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {data.items.length === 0 ? (
            <div className="col-span-full surface rounded-2xl border border-line p-12 text-center">
              <CalendarDays className="mx-auto h-12 w-12 text-slate-300" />
              <h3 className="mt-3 text-base font-bold text-[var(--navy)]">No Events Found</h3>
              <p className="mt-1 text-xs text-muted max-w-md mx-auto">
                No published events match your selected filters. Try broadening your search or check back soon for upcoming gatherings.
              </p>
              <Link
                href="/women-events"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                Clear Filters
              </Link>
            </div>
          ) : (
            data.items.map((event) => {
              const minPrice = event.tickets.length
                ? Math.min(...event.tickets.map((t) => t.priceMinor))
                : 0;
              const totalCapacity = event.tickets.reduce((sum, t) => sum + t.capacity, 0);
              const totalSold = event.tickets.reduce((sum, t) => sum + t.soldCount, 0);
              const remaining = totalCapacity - totalSold;
              const isUnlimited = totalCapacity >= 999999;
              const isFree = minPrice === 0;
              const isRegClosed = new Date() > new Date(event.registrationDeadline);
              const isSoldOut = !isUnlimited && remaining <= 0;
              const existingReg = userRegMap.get(event.id);

              const hostPd = (event.host?.professionalData as { visuals?: { profilePhotoFileId?: string } } | null) ?? null;
              const hostPhotoId = hostPd?.visuals?.profilePhotoFileId;
              const details = (event.detailsJson as {
                streetAddress?: string;
                city?: string;
                customCity?: string;
                state?: string;
              } | null) ?? null;

              const cityName = details?.city === "Other" ? details?.customCity : details?.city;
              const formattedAddress = [details?.streetAddress, cityName, details?.state]
                .filter(Boolean)
                .join(", ");
              const physicalVenue = formattedAddress || event.venue || "Venue TBA";
              const locationLabel =
                event.mode === "ONLINE"
                  ? "Online Event"
                  : event.mode === "HYBRID"
                    ? `Online & ${physicalVenue}`
                    : physicalVenue;

              const isMultiDay = istDateKey(event.startsAt) !== istDateKey(event.endsAt);
              const dateLabel = isMultiDay
                ? `${formatIstDate(event.startsAt)} – ${formatIstDate(event.endsAt)}`
                : formatIstDate(event.startsAt);
              const timeLabel = `${formatIstTime(event.startsAt)} – ${formatIstTime(event.endsAt)}`;
              const deadlineLabel = formatIstDateTime(event.registrationDeadline);

              return (
                <article
                  key={event.id}
                  className="surface surface-interactive rounded-2xl border border-line overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-line bg-slate-100">
                      {event.coverImage ? (
                        <img
                          src={event.coverImage}
                          alt={event.title}
                          className="h-full w-full object-cover transition duration-300 hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="h-full w-full bg-gradient-to-br from-[var(--navy)] to-slate-800 flex items-center justify-center text-xs font-bold text-slate-300">
                          {event.category}
                        </div>
                      )}

                      <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-white/95 backdrop-blur-xs px-2.5 py-1 text-[10px] font-bold text-[var(--primary-button)] border border-[var(--rose-border)] shadow-xs">
                          {event.category}
                        </span>
                        <span className="rounded-full bg-emerald-100/95 backdrop-blur-xs px-2.5 py-1 text-[10px] font-bold text-emerald-800 shadow-xs">
                          {formatEventMode(event.mode)}
                        </span>
                      </div>

                      <div className="absolute right-3 top-3">
                        <EventWishlistButton eventId={event.id} variant="icon" />
                      </div>
                    </div>

                    <div className="p-5 space-y-3">
                      <h3 className="text-base font-bold text-[var(--navy)] leading-snug line-clamp-2">
                        {event.title}
                      </h3>

                      <div className="space-y-1.5 text-xs text-slate-600 border-t border-line pt-3">
                        <p className="flex items-center gap-2">
                          <CalendarDays className="h-3.5 w-3.5 text-[var(--primary-button)] shrink-0" />
                          <span className="font-medium text-[var(--navy)]">{dateLabel}</span>
                        </p>
                        <p className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>{timeLabel}</span>
                        </p>
                        <p className="flex items-start gap-2">
                          <MapPin className="h-3.5 w-3.5 text-[var(--primary-button)] shrink-0 mt-0.5" />
                          <span className="line-clamp-1">{locationLabel}</span>
                        </p>
                        <p className="flex items-center gap-2">
                          <Hourglass className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                          {isRegClosed ? (
                            <span className="font-semibold text-rose-600">Registration Closed</span>
                          ) : (
                            <span className="truncate">Closes: {deadlineLabel}</span>
                          )}
                        </p>
                        <div className="flex items-center gap-2 pt-1">
                          {hostPhotoId ? (
                            <img
                              src={`/api/files/${hostPhotoId}`}
                              alt={event.organizerName}
                              className="h-5 w-5 rounded-full object-cover border border-line shrink-0"
                            />
                          ) : (
                            <Users className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          )}
                          <span className="truncate font-medium text-[var(--navy)]">
                            Hosted by {event.organizerName}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-line space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-muted block">Entry Fee</span>
                        <p className="text-base font-black text-[var(--navy)]">
                          {isFree ? "FREE" : `From ${formatPaise(minPrice)}`}
                        </p>
                      </div>
                      <p className="text-[11px] font-semibold text-muted">
                        {isUnlimited ? "Unlimited seats" : remaining > 0 ? `${remaining} seats left` : "Sold Out"}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        href={`/women-events/${event.id}`}
                        className="rounded-xl border border-line bg-white px-3 py-2.5 text-center text-xs font-bold text-[var(--navy)] hover:bg-slate-50 transition"
                      >
                        View Details
                      </Link>
                      {existingReg ? (
                        <Link
                          href={
                            existingReg.status === "PENDING_PAYMENT" && existingReg.paymentOrderId
                              ? `/payments/checkout?orderId=${existingReg.paymentOrderId}`
                              : `/women-events/my-registrations/${existingReg.id}`
                          }
                          className="rounded-xl bg-emerald-600 px-3 py-2.5 text-center text-xs font-bold text-white hover:bg-emerald-700 transition flex items-center justify-center gap-1"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {existingReg.status === "PENDING_PAYMENT" ? "Pay Now" : "View Ticket"}
                        </Link>
                      ) : isRegClosed || isSoldOut ? (
                        <span className="rounded-xl bg-slate-100 px-3 py-2.5 text-center text-xs font-bold text-slate-500 cursor-not-allowed">
                          {isSoldOut ? "Sold Out" : "Closed"}
                        </span>
                      ) : (
                        <Link
                          href={`/women-events/${event.id}#book`}
                          className="rounded-xl bg-[var(--primary-button)] px-3 py-2.5 text-center text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition flex items-center justify-center gap-1"
                        >
                          Book Now <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>

      {/* Community Banner */}
      <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[var(--navy)] via-[#1e1b4b] to-[var(--navy-deep)] p-8 text-white shadow-xl sm:p-12">
          <div className="pointer-events-none -right-16 -top-16 absolute h-64 w-64 rounded-full bg-[var(--primary-button)]/25 blur-3xl" />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-300">
                <Sparkles className="h-3 w-3" /> Join Fight D Fear
              </span>
              <h2 className="text-2xl font-black tracking-tight sm:text-3xl !text-white">
                Be a Part of Our Community
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Join a supportive community of amazing women and never miss an event again!
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={currentUser ? "/women-events/my-registrations" : "/users/register"}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-button)] px-6 py-3 text-sm font-bold text-white shadow-[var(--shadow-primary)] hover:bg-[var(--primary-button-hover)] transition"
              >
                {currentUser ? "View My Registrations" : "Join Now"} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/women-events/host/register"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/15 transition"
              >
                Host an Event
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
