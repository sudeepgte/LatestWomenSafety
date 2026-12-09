import Link from "next/link";
import { Award, Building2, MapPin, Package, Scissors, Search, ShieldCheck, Sparkles, Star, Tag, UserCheck } from "lucide-react";
import { listGlowMarketplace } from "@/server/services/glow-service";
import { formatPaise } from "@/lib/money";
import { GLOW_CATEGORIES } from "@/lib/glow-profile";

export const dynamic = "force-dynamic";
export const metadata = { title: "Glow Space | Fight D Fear" };

export default async function SalonsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) if (value) query.set(key, value);
  const { providerType, salons } = await listGlowMarketplace(query);
  const activeCategory = query.get("category") || "";
  const isIndependent = providerType === "INDEPENDENT";

  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      {/* Editorial Marketplace Hero */}
      <div className="relative overflow-hidden rounded-3xl border border-[#fecdd3] bg-gradient-to-br from-[#fff1f2] via-white to-[#f5f0fa]/70 p-6 shadow-xs sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 h-60 w-60 rounded-full bg-gradient-to-br from-[#ffe4e6]/80 to-transparent"
        />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffe4e6] px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-[#581c47] uppercase">
              <Sparkles className="h-3.5 w-3.5 text-[#f43f5e]" />
              Glow Space Marketplace
            </span>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-[#0f172a] sm:text-4xl">
              Beauty &amp; wellness, with verified studios
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#475569]">
              Discover administrator-verified salons and independent stylists offering safe in-salon and at-home beauty services.
            </p>
          </div>
          <Link
            href="/user/stylists"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#fecdd3] bg-white px-4 py-2.5 text-xs font-bold text-[#581c47] transition hover:bg-[#fff1f2]"
          >
            Browse Stylists Directory →
          </Link>
        </div>

        {/* 2 Options in Horizontal Line: Salons & Stylists */}
        <div className="relative mt-5 inline-flex items-center gap-2 rounded-2xl border border-[#fecdd3] bg-white/95 p-1.5 shadow-xs">
          <Link
            href="/user/salons"
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-xs font-extrabold transition ${
              !isIndependent ? "bg-[#f43f5e] text-white shadow-xs" : "text-[#334155] hover:bg-[#fff1f2]"
            }`}
          >
            <Building2 className="h-4 w-4" />
            Salons
          </Link>
          <Link
            href="/user/salons?providerType=INDEPENDENT"
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-xs font-extrabold transition ${
              isIndependent ? "bg-[#581c47] text-white shadow-xs" : "text-[#334155] hover:bg-[#f5f0fa]"
            }`}
          >
            <UserCheck className="h-4 w-4" />
            Stylists (Independent)
          </Link>
        </div>

        {/* Category Quick Pills */}
        <div className="relative mt-4 flex flex-wrap gap-2">
          <Link
            href={isIndependent ? "/user/salons?providerType=INDEPENDENT" : "/user/salons"}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              !activeCategory
                ? "border-[#f43f5e] bg-[#f43f5e] text-white"
                : "border-[#e2e8f0] bg-white text-[#334155] hover:border-[#fecdd3]"
            }`}
          >
            All Categories
          </Link>
          {GLOW_CATEGORIES.slice(0, 7).map((cat) => (
            <Link
              key={cat}
              href={`/user/salons?providerType=${providerType}&category=${encodeURIComponent(cat)}`}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                activeCategory === cat
                  ? "border-[#f43f5e] bg-[#f43f5e] text-white"
                  : "border-[#e2e8f0] bg-white text-[#334155] hover:border-[#fecdd3]"
              }`}
            >
              {cat}
            </Link>
          ))}
        </div>
      </div>

      {/* Filter Bar */}
      <form className="grid gap-3 rounded-3xl border border-[#e2e8f0] bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4" action="/user/salons">
        <input type="hidden" name="providerType" value={providerType} />
        <div className="relative">
          <Search className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-[#94a3b8]" />
          <input
            name="q"
            defaultValue={query.get("q") || ""}
            placeholder={isIndependent ? "Search independent stylist" : "Salon or service name"}
            className="has-left-icon w-full rounded-xl border border-[#e2e8f0] py-2.5 pr-3 pl-9 text-sm"
          />
        </div>
        <div className="relative">
          <MapPin className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-[#94a3b8]" />
          <input
            name="city"
            defaultValue={query.get("city") || ""}
            placeholder="City"
            className="has-left-icon w-full rounded-xl border border-[#e2e8f0] py-2.5 pr-3 pl-9 text-sm"
          />
        </div>
        <select
          name="mode"
          defaultValue={query.get("mode") || ""}
          className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
        >
          <option value="">All Service Modes</option>
          <option value="IN_SALON">In-Salon</option>
          <option value="AT_HOME">At-Home</option>
        </select>
        <div className="flex gap-2">
          <select
            name="sort"
            defaultValue={query.get("sort") || "newest"}
            className="flex-1 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
          >
            <option value="newest">Recommended</option>
            <option value="rating">Top Rated</option>
            <option value="price">Price: Low to High</option>
            <option value="experience">Most Experienced</option>
          </select>
          <button
            className="rounded-xl bg-[#f43f5e] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#e11d48]"
            type="submit"
          >
            Search
          </button>
        </div>
      </form>

      {/* Salons OR Independent Stylists Cards Only */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-[#0f172a]">
            {isIndependent ? `Independent Stylists (${salons.items.length})` : `Verified Salons (${salons.items.length})`}
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {salons.items.length === 0 ? (
            <div className="col-span-full rounded-3xl border border-dashed border-[#fecdd3] bg-white p-10 text-center">
              <p className="text-base font-bold text-[#0f172a]">
                {isIndependent ? "No independent stylists match these filters" : "No verified salons match these filters"}
              </p>
              <p className="mt-1 text-sm text-[#64748b]">Try clearing your search or selecting a different category.</p>
              <Link
                href={isIndependent ? "/user/salons?providerType=INDEPENDENT" : "/user/salons"}
                className="mt-4 inline-flex rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white"
              >
                Clear Filters
              </Link>
            </div>
          ) : (
            salons.items.map((salon) => {
              const profilePhotoId = salon.photoFileId || salon.logoFileId || salon.coverFileId;
              return (
                <article
                  key={salon.id}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-[#e2e8f0] bg-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-[#fecdd3] hover:shadow-md"
                >
                  {profilePhotoId ? (
                    <div className="relative h-44 w-full overflow-hidden bg-[#f8fafc]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/files/${profilePhotoId}`}
                        alt={salon.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    </div>
                  ) : (
                    <div className="relative flex h-32 items-center justify-between bg-gradient-to-br from-[#fff1f2] via-[#fffbf8] to-[#f5f0fa] px-5">
                      <div className="grid h-14 w-14 place-items-center rounded-2xl border border-[#fecdd3] bg-white text-xl font-black text-[#e11d48]">
                        {salon.name.slice(0, 1).toUpperCase()}
                      </div>
                      <Sparkles className="h-6 w-6 text-[#fecdd3]" />
                    </div>
                  )}

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          salon.providerType === "INDEPENDENT" ? "bg-[#f5f0fa] text-[#581c47]" : "bg-[#fff1f2] text-[#e11d48]"
                        }`}
                      >
                        {salon.providerType === "INDEPENDENT" ? "Independent Stylist" : "Verified Salon"}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                        <ShieldCheck className="h-3 w-3" /> Verified
                      </span>
                      {salon.isDemo ? (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">Demo</span>
                      ) : null}
                    </div>

                    <h3 className="mt-2.5 text-lg font-black text-[#0f172a]">{salon.name}</h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#64748b]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-[#f43f5e]" /> {salon.city}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Award className="h-3 w-3 text-[#581c47]" /> {salon.experienceYears} yrs exp
                      </span>
                    </p>

                    {salon.specializations.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {salon.specializations.slice(0, 3).map((sp) => (
                          <span key={sp} className="rounded-lg bg-[#f8fafc] px-2.5 py-1 text-[11px] font-semibold text-[#334155]">
                            {sp}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-[#64748b]">{salon.primarySpecialization || "Beauty & wellness services"}</p>
                    )}

                    <div className="mt-auto pt-4">
                      <div className="flex items-center justify-between border-t border-[#f1f5f9] pt-3 text-xs">
                        <span className="font-extrabold text-[#0f172a]">
                          {salon.startingPriceMinor != null ? `From ${formatPaise(salon.startingPriceMinor)}` : "See menu pricing"}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#475569]">
                          <Star className="h-3.5 w-3.5 text-amber-500" />
                          {salon.ratingCount ? `${salon.ratingAverage} (${salon.ratingCount})` : "New"}
                        </span>
                      </div>

                      {/* 4 Options: View Profile, Services, Offers, Packages */}
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <Link
                          className="rounded-xl bg-[#f43f5e] px-3 py-2 text-center text-xs font-bold text-white transition hover:bg-[#e11d48]"
                          href={`/user/salon/view/${salon.id}`}
                        >
                          View Profile
                        </Link>
                        <Link
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-center text-xs font-bold text-[#0f172a] transition hover:border-[#fecdd3] hover:bg-[#fff1f2]/60"
                          href={`/user/salon/view/${salon.id}/services`}
                        >
                          <Scissors className="h-3.5 w-3.5 text-[#e11d48]" />
                          Services
                        </Link>
                        <Link
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-center text-xs font-bold text-[#0f172a] transition hover:border-[#fecdd3] hover:bg-[#fff1f2]/60"
                          href={`/user/salon/view/${salon.id}/offers`}
                        >
                          <Tag className="h-3.5 w-3.5 text-[#f43f5e]" />
                          Offers
                        </Link>
                        <Link
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-center text-xs font-bold text-[#0f172a] transition hover:border-[#fecdd3] hover:bg-[#f5f0fa]"
                          href={`/user/salon/view/${salon.id}/packages`}
                        >
                          <Package className="h-3.5 w-3.5 text-[#581c47]" />
                          Packages
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
