import Link from "next/link";
import { listStylists } from "@/server/services/glow-service";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const query = await searchParams;
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  const stylists = await listStylists(params);
  return (
    <section className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-semibold">Stylists</h1>
      <form className="mt-4" method="get">
        <input name="q" defaultValue={query.q} placeholder="Search by name" className="rounded-xl border border-line px-3 py-2" />
      </form>
      <div className="mt-6 grid gap-3">
        {stylists.length === 0 ? <p className="text-sm text-muted">No verified stylists match.</p> : stylists.map((stylist) => (
          <article key={stylist.id} className="rounded-2xl bg-white p-4">
            <h2 className="font-semibold">{stylist.name}</h2>
            <p className="text-sm text-muted">{stylist.specialization} · {stylist.salon.name}, {stylist.salon.city}</p>
            <Link className="text-sm text-brand" href={`/user/salon/view/${stylist.salon.id}`}>View salon</Link>
          </article>
        ))}
      </div>
    </section>
  );
}
