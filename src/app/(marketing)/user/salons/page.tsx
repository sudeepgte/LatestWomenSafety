import Link from "next/link";
import { listSalons, listStylists } from "@/server/services/glow-service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Glow Space" };

export default async function SalonsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) if (value) query.set(key, value);
  const [salons, stylists] = await Promise.all([listSalons(query), listStylists(query)]);
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold">Glow Space</h1>
      <form className="mt-6 grid gap-3 md:grid-cols-4" action="/user/salons">
        <input className="rounded-xl border border-line px-3 py-2" name="q" placeholder="Salon or city" defaultValue={query.get("q") || ""} />
        <input className="rounded-xl border border-line px-3 py-2" name="category" placeholder="Hair, skin, makeup…" defaultValue={query.get("category") || ""} />
        <input className="rounded-xl border border-line px-3 py-2" name="city" placeholder="City" defaultValue={query.get("city") || ""} />
        <button className="rounded-full bg-brand px-4 py-2 text-white" type="submit">Search</button>
      </form>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {salons.items.length === 0 ? <p className="text-sm text-muted">No verified salons match this search.</p> : salons.items.map((salon) => (
          <Link key={salon.id} href={`/user/salon/view/${salon.id}`} className="rounded-2xl bg-white p-5">
            <h2 className="font-semibold">{salon.name} {salon.isDemo ? <span className="text-xs text-accent">Demo</span> : null}</h2>
            <p className="text-sm text-muted">{salon.city}</p>
            <p className="mt-2 text-sm">{salon.services.map((service) => service.name).join(", ")}</p>
          </Link>
        ))}
      </div>
      <h2 className="mt-10 text-2xl font-semibold">Stylists</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {stylists.map((stylist) => (
          <Link key={stylist.id} href={`/user/salon/view/${stylist.salonId}`} className="rounded-2xl bg-white p-4 text-sm">
            {stylist.name} · {stylist.specialization} · {stylist.salon.name}
          </Link>
        ))}
      </div>
    </section>
  );
}
