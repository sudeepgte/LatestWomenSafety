import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { listEvents } from "@/server/services/event-service";
import {
  CalendarDays,
  MapPin,
  Ticket,
  Search,
  Sparkles,
  Users,
  ArrowRight,
  Filter,
} from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Women Events | Discover Experiences & Empowering Gatherings | Fight D Fear",
};

const CATEGORIES = [
  "All Categories",
  "Women Empowerment",
  "Professional Networking",
  "Entrepreneurship",
  "Career Development",
  "Leadership",
  "Health & Wellness",
  "Self-Defence",
  "Financial Literacy",
  "Arts & Culture",
];

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) if (value) query.set(key, value);
  const data = await listEvents(query);
  const currentCategory = query.get("category") || "";

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--navy)]">
      {/* Editorial Hero Header */}
      <section className="relative overflow-hidden bg-[var(--navy)] py-16 text-white sm:py-20">
        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#f43f5e_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)]/20 px-3.5 py-1 text-xs font-bold text-rose-300">
            <Sparkles className="h-3.5 w-3.5 text-[var(--primary-button)]" />
            FIGHT D FEAR EXPERIENCES & GATHERINGS
          </div>
          <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl md:text-6xl !text-white">
            Discover Experiences. <br className="hidden sm:inline" />
            Build Connections. Empower Women.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Attend curated workshops, career leadership summits, safety symposiums, and community networking events hosted by verified organizers across India.
          </p>

          {/* Quick Action Badges */}
          <div className="mt-6 flex flex-wrap items-center gap-3 text-xs">
            <Link
              href="/women-events/host/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
            >
              Host Your Own Event <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/women-events/my-registrations"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 font-semibold text-slate-200 hover:bg-slate-700 transition"
            >
              <Ticket className="h-3.5 w-3.5 text-rose-400" /> My Tickets & Bookings
            </Link>
          </div>
        </div>
      </section>

      {/* Search & Filter Workspace */}
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="surface rounded-2xl border border-line p-5 shadow-xs">
          <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" action="/women-events">
            <div className="relative">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400 pointer-events-none" />
              <input
                className="w-full rounded-xl border border-line bg-white pl-11 pr-3 py-2.5 text-xs text-[var(--navy)] placeholder-slate-400 focus:border-[var(--primary-button)] focus:outline-hidden"
                name="q"
                placeholder="Search event title or topic..."
                defaultValue={query.get("q") || ""}
              />
            </div>

            <div>
              <input
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs text-[var(--navy)] placeholder-slate-400 focus:border-[var(--primary-button)] focus:outline-hidden"
                name="city"
                placeholder="City or venue name..."
                defaultValue={query.get("city") || ""}
              />
            </div>

            <div>
              <select
                className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-xs text-[var(--navy)] focus:border-[var(--primary-button)] focus:outline-hidden"
                name="category"
                defaultValue={currentCategory}
              >
                <option value="">All Categories</option>
                {CATEGORIES.slice(1).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <button
              className="rounded-xl bg-[var(--primary-button)] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition flex items-center justify-center gap-2"
              type="submit"
            >
              <Filter className="h-3.5 w-3.5" /> Filter Events
            </button>
          </form>

          {/* Category Quick Pills */}
          <div className="mt-4 flex flex-wrap gap-2 pt-3 border-t border-line">
            {CATEGORIES.map((cat) => {
              const active = cat === "All Categories" ? !currentCategory : currentCategory === cat;
              return (
                <Link
                  key={cat}
                  href={cat === "All Categories" ? "/women-events" : `/women-events?category=${encodeURIComponent(cat)}`}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-[var(--rose-soft)] text-[var(--primary-button)] border border-[var(--rose-border)]"
                      : "bg-white text-slate-600 border border-line hover:border-slate-300"
                  }`}
                >
                  {cat}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Results Header */}
        <div className="mt-8 flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">
            {data.items.length} {data.items.length === 1 ? "Event Found" : "Events Available"}
          </p>
        </div>

        {/* Events Grid */}
        <div className="mt-4 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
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
              const isFree = minPrice === 0;

              return (
                <article
                  key={event.id}
                  className="surface rounded-2xl border border-line p-5 shadow-xs flex flex-col justify-between hover:shadow-md transition"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[var(--rose-soft)] px-2.5 py-1 text-[10px] font-bold text-[var(--primary-button)] border border-[var(--rose-border)]">
                        {event.category}
                      </span>
                      {event.isDemo && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-600">
                          Demo
                        </span>
                      )}
                    </div>

                    <h2 className="text-base font-bold text-[var(--navy)] leading-snug line-clamp-2">
                      {event.title}
                    </h2>

                    <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                      {event.description}
                    </p>

                    <div className="space-y-1.5 text-xs text-slate-600 border-t border-line pt-3">
                      <p className="flex items-center gap-2">
                        <CalendarDays className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>{formatWhen(event.startsAt)}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{event.venue || (event.mode === "ONLINE" ? "Online Webinar" : "Venue TBA")}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Users className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">Hosted by {event.organizerName}</span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-line pt-4 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-muted block">Ticket Price</span>
                      <p className="text-base font-black text-[var(--navy)]">
                        {isFree ? "Free Entry" : `From ${formatPaise(minPrice)}`}
                      </p>
                      <p className="text-[10px] text-muted">
                        {remaining > 0 ? `${remaining} passes remaining` : "Sold Out"}
                      </p>
                    </div>

                    <Link
                      href={`/women-events/${event.id}`}
                      className="rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition flex items-center gap-1.5"
                    >
                      View & Book <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
