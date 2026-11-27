import Link from "next/link";
import { listCentres } from "@/server/services/martial-service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Martial Arts" };

export default async function CentresPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) if (value) query.set(key, value);
  const data = await listCentres(query);
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold">Martial Arts</h1>
      <form className="mt-6 grid gap-3 md:grid-cols-4" action="/centres/allcentres">
        <input className="rounded-xl border border-line px-3 py-2" name="q" placeholder="Centre" defaultValue={query.get("q") || ""} />
        <input className="rounded-xl border border-line px-3 py-2" name="city" placeholder="City" defaultValue={query.get("city") || ""} />
        <input className="rounded-xl border border-line px-3 py-2" name="discipline" placeholder="Karate, judo…" defaultValue={query.get("discipline") || ""} />
        <button className="rounded-full bg-brand px-4 py-2 text-white" type="submit">Search</button>
      </form>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {data.items.length === 0 ? <p className="text-sm text-muted">No verified centres match this search.</p> : data.items.map((centre) => (
          <Link key={centre.id} href={`/centres/details/${centre.id}`} className="rounded-2xl bg-white p-5">
            <h2 className="font-semibold">{centre.name} {centre.isDemo ? <span className="text-xs text-accent">Demo</span> : null}</h2>
            <p className="text-sm text-muted">{centre.city}</p>
            <p className="mt-2 text-sm">{centre.programs.map((program) => program.discipline).join(", ")}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
