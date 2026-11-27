import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { listEvents } from "@/server/services/event-service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Women Events" };

export default async function EventsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) if (value) query.set(key, value);
  const data = await listEvents(query);
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold">Women Events</h1>
      <form className="mt-6 grid gap-3 md:grid-cols-4" action="/women-events">
        <input className="rounded-xl border border-line px-3 py-2" name="q" placeholder="Search" defaultValue={query.get("q") || ""} />
        <input className="rounded-xl border border-line px-3 py-2" name="category" placeholder="Category" defaultValue={query.get("category") || ""} />
        <input className="rounded-xl border border-line px-3 py-2" name="city" placeholder="City or venue" defaultValue={query.get("city") || ""} />
        <button className="rounded-full bg-brand px-4 py-2 text-white" type="submit">Search</button>
      </form>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {data.items.length === 0 ? <p className="text-sm text-muted">No published events match this search.</p> : data.items.map((event) => (
          <Link key={event.id} href={`/women-events/${event.id}`} className="rounded-2xl bg-white p-5">
            <h2 className="font-semibold">{event.title} {event.isDemo ? <span className="text-xs text-accent">Demo</span> : null}</h2>
            <p className="text-sm text-muted">{event.category} · {formatWhen(event.startsAt)} · {event.venue || event.mode}</p>
            <p className="mt-2 text-sm">{event.tickets.map((ticket) => `${ticket.name} ${formatPaise(ticket.priceMinor)} (${ticket.capacity - ticket.soldCount} left)`).join(" · ")}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
