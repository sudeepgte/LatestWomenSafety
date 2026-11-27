import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { listLawyers } from "@/server/services/lawyer-service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Women Lawyers" };

export default async function LawyersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) if (value) query.set(key, value);
  const data = await listLawyers(query);
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold">Women Lawyers</h1>
      <form className="mt-6 grid gap-3 md:grid-cols-4" action="/lawyers">
        <input className="rounded-xl border border-line px-3 py-2" name="q" placeholder="Search" defaultValue={query.get("q") || ""} />
        <input className="rounded-xl border border-line px-3 py-2" name="practiceArea" placeholder="Practice area" defaultValue={query.get("practiceArea") || ""} />
        <input className="rounded-xl border border-line px-3 py-2" name="city" placeholder="City" defaultValue={query.get("city") || ""} />
        <button className="rounded-full bg-brand px-4 py-2 text-white" type="submit">Search</button>
      </form>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {data.items.length === 0 ? <p className="text-sm text-muted">No verified lawyers match this search.</p> : data.items.map((lawyer) => (
          <Link key={lawyer.id} href={`/lawyers/view/${lawyer.userId}`} className="rounded-2xl bg-white p-5">
            <h2 className="font-semibold">{lawyer.user.name} {lawyer.isDemo ? <span className="text-xs text-accent">Demo</span> : null}</h2>
            <p className="text-sm text-muted">{lawyer.practiceAreas} · {lawyer.city}</p>
            <p className="mt-2 text-sm">{formatPaise(lawyer.feeMinor)} consultation</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
