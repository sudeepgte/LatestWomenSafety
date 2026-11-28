import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { listLawyers } from "@/server/services/lawyer-service";
import { LawyerSortFilter } from "@/components/forms/lawyer-sort-filter";
import { Search, MapPin, Scale, ShieldCheck, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Verified Women Lawyers & Legal Advocates | Fight D Fear",
  description: "Consult verified women advocates and legal experts specializing in family law, domestic violence, workplace rights, and civil litigation.",
};

const PRACTICE_FILTERS = [
  "All Practice Areas",
  "Family Law",
  "Matrimonial Law & Divorce",
  "Domestic Violence & Protection",
  "Women Rights & Gender Justice",
  "Workplace Harassment (POSH)",
  "Criminal Law & Bail",
  "Civil Litigation & Injunctions",
  "Cyber Crime & Online Harassment",
];

export default async function LawyersMarketplacePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const query = new URLSearchParams();
  const params = await searchParams;
  for (const [key, value] of Object.entries(params)) {
    if (value && value !== "All Practice Areas") query.set(key, value);
  }

  const data = await listLawyers(query);
  const selectedArea = params.practiceArea || "All Practice Areas";

  return (
    <div className="min-h-screen bg-[var(--page-background)] pb-16">
      {/* 1. EDITORIAL LEGAL HERO */}
      <section className="relative overflow-hidden bg-[var(--navy)] text-white py-16 md:py-20 px-4 sm:px-6 lg:px-8">
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-[var(--primary-button)]/15 blur-3xl" />
        <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-[var(--primary-hover)]/10 blur-3xl" />

        <div className="relative mx-auto max-w-6xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-[#fecdd3] backdrop-blur-xs">
            <Scale className="h-3.5 w-3.5 text-[var(--primary-button)]" />
            <span>Dedicated Women Legal Counsel & Safety Advocacy</span>
          </div>

          <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl md:text-6xl text-white">
            <span className="text-white">Trusted Legal Guidance.</span> <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-200 via-rose-300 to-rose-400">
              Empowering Women.
            </span>
          </h1>

          <p className="mt-4 max-w-2xl text-sm sm:text-base text-slate-300 leading-relaxed">
            Connect with verified women advocates and legal experts. Confidential consultations for matrimonial disputes, domestic safety, workplace rights, and civil remedies across India.
          </p>

          {/* Integrated Search Bar */}
          <form className="mt-8 grid gap-3 rounded-2xl bg-white/10 p-3 backdrop-blur-md border border-white/15 sm:grid-cols-12" action="/lawyers">
            <div className="relative sm:col-span-5 flex items-center">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <input
                className="has-left-icon w-full rounded-xl bg-white pr-4 py-2.5 text-sm text-[var(--navy)] placeholder:text-slate-400 border-0 focus:ring-2 focus:ring-[var(--primary-button)]"
                name="q"
                placeholder="Search advocate name, specialization..."
                defaultValue={params.q || ""}
              />
            </div>
            <div className="relative sm:col-span-4 flex items-center">
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <input
                className="has-left-icon w-full rounded-xl bg-white pr-4 py-2.5 text-sm text-[var(--navy)] placeholder:text-slate-400 border-0 focus:ring-2 focus:ring-[var(--primary-button)]"
                name="city"
                placeholder="City (e.g. Mumbai, Delhi, Pune)"
                defaultValue={params.city || ""}
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full rounded-xl bg-[var(--primary-button)] py-2.5 text-sm font-bold text-white shadow-md hover:bg-[var(--primary-hover)] transition"
              >
                Find Advocates
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* 2. PRACTICE AREA FILTER PILLS */}
      <section className="border-b border-line bg-white sticky top-16 z-20 shadow-xs">
        <div className="mx-auto max-w-6xl px-4 py-3 overflow-x-auto no-scrollbar flex items-center gap-2">
          {PRACTICE_FILTERS.map((area) => {
            const isSelected = selectedArea === area || (area === "All Practice Areas" && !params.practiceArea);
            return (
              <Link
                key={area}
                href={area === "All Practice Areas" ? "/lawyers" : `/lawyers?practiceArea=${encodeURIComponent(area)}`}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  isSelected
                    ? "bg-[var(--primary-button)] text-white shadow-xs"
                    : "bg-slate-100 text-[var(--navy)] hover:bg-slate-200"
                }`}
              >
                {area}
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. LAWYER DIRECTORY LISTINGS */}
      <main className="mx-auto max-w-6xl px-4 pt-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">
            Showing <span className="text-[var(--navy)] font-black">{data.total}</span> Verified Advocates
          </p>
          
          <LawyerSortFilter
            currentSort={params.sort}
            currentMode={params.mode}
            currentFeeMax={params.feeMax}
            currentExperienceMin={params.experienceMin}
          />
        </div>

        {data.items.length === 0 ? (
          <div className="surface rounded-3xl border border-line p-12 text-center space-y-3">
            <Scale className="mx-auto h-12 w-12 text-slate-300" />
            <h3 className="text-lg font-bold text-[var(--navy)]">No advocates match your search</h3>
            <p className="text-xs text-muted max-w-md mx-auto">
              Try adjusting your practice area or city filter, or explore our complete network of verified advocates.
            </p>
            <div className="pt-2">
              <Link
                href="/lawyers"
                className="inline-block rounded-xl bg-[var(--primary-button)] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-hover)]"
              >
                Clear All Filters
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {data.items.map((lawyer) => {
              const fee = lawyer.feeOnlineMinor > 0 ? lawyer.feeOnlineMinor : lawyer.feeMinor;
              return (
                <div
                  key={lawyer.id}
                  className="surface rounded-3xl border border-line p-6 hover:shadow-md hover:border-rose-200 transition flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between">
                      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--rose-soft)] text-[var(--primary-button)] font-black text-lg">
                        {lawyer.user.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                        <ShieldCheck className="h-3 w-3" /> Bar Verified
                      </span>
                    </div>

                    <div>
                      <h2 className="text-lg font-bold text-[var(--navy)]">
                        {lawyer.user.name.startsWith("Adv.") ? lawyer.user.name : `Adv. ${lawyer.user.name}`}
                        {lawyer.isDemo && <span className="ml-2 text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md">Demo</span>}
                      </h2>
                      <p className="text-xs text-[var(--primary-button)] font-semibold mt-0.5">{lawyer.practiceAreas}</p>
                      <p className="text-xs text-muted mt-1 flex items-center gap-1">
                        <MapPin className="h-3 w-3 shrink-0" /> {lawyer.city} · {lawyer.experienceYears} Years Exp.
                      </p>
                    </div>

                    <p className="text-xs text-muted line-clamp-3 leading-relaxed">
                      {lawyer.bio}
                    </p>

                    <div className="border-t border-line pt-3 flex items-center justify-between text-xs">
                      <span className="text-muted">Consultation Fee</span>
                      <span className="font-bold text-sm text-[var(--navy)]">{formatPaise(fee)}</span>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-line">
                    <Link
                      href={`/lawyers/view/${lawyer.userId}`}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-[var(--primary-button)] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-hover)] transition"
                    >
                      View Profile & Book Consultation <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
