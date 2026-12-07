import Link from "next/link";
import { Award, MapPin, Search, Sparkles } from "lucide-react";
import { listStylists } from "@/server/services/glow-service";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const query = await searchParams;
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  const stylists = await listStylists(params);

  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="relative overflow-hidden rounded-3xl border border-[#fecdd3] bg-gradient-to-br from-[#f5f0fa]/80 via-white to-[#fff1f2] p-6 shadow-xs sm:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f0fa] px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-[#581c47] uppercase">
              <Sparkles className="h-3.5 w-3.5 text-[#f43f5e]" />
              Glow Space Talent
            </span>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-[#0f172a]">Verified Beauty Stylists</h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#475569]">
              Browse verified salon stylists and specialists across hair, skin, bridal makeup, and wellness.
            </p>
          </div>
          <Link
            href="/user/salons"
            className="inline-flex shrink-0 items-center rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-xs font-bold text-[#0f172a] hover:border-[#fecdd3]"
          >
            ← All Studios &amp; Salons
          </Link>
        </div>
      </div>

      <form className="flex flex-wrap gap-2.5 rounded-2xl border border-[#e2e8f0] bg-white p-3 shadow-xs" method="get">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#94a3b8]" />
          <input
            name="q"
            defaultValue={query.q}
            placeholder="Search stylist by name or specialization"
            className="w-full rounded-xl border border-[#e2e8f0] py-2 pr-3 pl-9 text-sm"
          />
        </div>
        <button className="rounded-xl bg-[#f43f5e] px-5 py-2 text-sm font-bold text-white transition hover:bg-[#e11d48]" type="submit">
          Search
        </button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stylists.length === 0 ? (
          <div className="col-span-full rounded-3xl border border-dashed border-[#fecdd3] bg-white p-8 text-center text-sm text-[#64748b]">
            No verified stylists match your search.
          </div>
        ) : (
          stylists.map((stylist) => (
            <article
              key={stylist.id}
              className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#fecdd3] hover:shadow-md"
            >
              <div className="flex items-center gap-3.5">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#f5f0fa] text-base font-black text-[#581c47]">
                  {stylist.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-base font-black text-[#0f172a]">{stylist.name}</h2>
                  <p className="truncate text-xs font-semibold text-[#e11d48]">{stylist.specialization}</p>
                </div>
              </div>
              <div className="mt-4 space-y-1.5 text-xs text-[#64748b]">
                <p className="flex items-center gap-1.5 font-medium text-[#334155]">
                  <MapPin className="h-3.5 w-3.5 text-[#f43f5e]" />
                  {stylist.salon.name}, {stylist.salon.city}
                </p>
                <p className="flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5 text-[#581c47]" />
                  {stylist.experienceYears} years experience
                </p>
              </div>
              <div className="mt-4 border-t border-[#f1f5f9] pt-3">
                <Link
                  className="inline-flex w-full items-center justify-center rounded-xl bg-[#fff1f2] px-4 py-2 text-xs font-bold text-[#e11d48] transition hover:bg-[#f43f5e] hover:text-white"
                  href={`/user/salon/view/${stylist.salon.id}`}
                >
                  View Studio &amp; Book →
                </Link>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
