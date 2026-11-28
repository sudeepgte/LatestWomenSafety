import Link from "next/link";
import {
  Activity,
  Baby,
  Bone,
  Brain,
  Eye,
  HeartPulse,
  Leaf,
  Smile,
  Stethoscope,
  Star,
  MapPin,
  Clock,
  Sparkles,
  Search,
  CheckCircle2,
  Calendar,
  type LucideIcon,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { listDoctors } from "@/server/services/doctor-service";
import { initials, modeLabel } from "@/components/doctors/ui";
import type { DoctorProfessionalData } from "@/lib/doctor-profile";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Verified Women Doctors Marketplace | Fight D Fear",
  description: "Browse verified women doctors, specialists, and healthcare professionals. Book instant online consultations and clinic visits.",
};

const specializations: { label: string; icon: LucideIcon }[] = [
  { label: "General Medicine", icon: Stethoscope },
  { label: "Gynecology", icon: HeartPulse },
  { label: "Dermatology", icon: Smile },
  { label: "Pediatrics", icon: Baby },
  { label: "Psychiatry", icon: Brain },
  { label: "Psychology", icon: Brain },
  { label: "Cardiology", icon: HeartPulse },
  { label: "Endocrinology", icon: Activity },
  { label: "Dentistry", icon: Smile },
  { label: "Nutrition and Dietetics", icon: Leaf },
  { label: "Physiotherapy", icon: Activity },
  { label: "Orthopedics", icon: Bone },
  { label: "Ophthalmology", icon: Eye },
  { label: "ENT", icon: Stethoscope },
];

function average(ratings: { rating: number }[]) {
  if (!ratings.length) return null;
  return ratings.reduce((sum, row) => sum + row.rating, 0) / ratings.length;
}

export default async function DoctorsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) if (value) params.set(key, value);
  const data = await listDoctors(params);
  const query = (next: Record<string, string | null>) => {
    const copy = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value) copy.set(key, value);
      else copy.delete(key);
    }
    if (!("page" in next)) copy.delete("page");
    const text = copy.toString();
    return text ? `/doctors?${text}` : "/doctors";
  };
  const chips = [
    ["q", params.get("q")],
    ["city", params.get("city")],
    ["specialization", params.get("specialization")],
    ["mode", params.get("mode")],
    ["experienceMin", params.get("experienceMin") ? `${params.get("experienceMin")}+ years` : null],
    ["feeMax", params.get("feeMax") ? `Max ₹${params.get("feeMax")}` : null],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));

  const filters = (
    <div className="surface p-6 shadow-sm">
      <div className="flex items-center justify-between border-b border-line pb-4">
        <h2 className="text-base font-bold text-[var(--navy)]">Filter Doctors</h2>
        <Link className="text-xs font-semibold text-[var(--primary-button)] hover:underline" href="/doctors">Reset</Link>
      </div>
      <input type="hidden" name="q" value={params.get("q") || ""} />
      <input type="hidden" name="specialization" value={params.get("specialization") || ""} />
      
      <div className="mt-4 space-y-4">
        <div>
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">City</label>
          <input className="mt-1.5" name="city" defaultValue={params.get("city") || ""} placeholder="e.g. Mumbai, Bengaluru" />
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Consultation Mode</label>
          <select className="mt-1.5" name="mode" defaultValue={params.get("mode") || ""}>
            <option value="">All Modes (Online & In-Person)</option>
            <option value="ONLINE">Online Video & Chat</option>
            <option value="IN_PERSON">In-Person Clinic Visit</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Maximum Fee (₹)</label>
          <input className="mt-1.5" name="feeMax" inputMode="numeric" defaultValue={params.get("feeMax") || ""} placeholder="e.g. 800" />
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Minimum Experience</label>
          <select className="mt-1.5" name="experienceMin" defaultValue={params.get("experienceMin") || ""}>
            <option value="">Any Experience</option>
            <option value="3">3+ Years</option>
            <option value="5">5+ Years</option>
            <option value="10">10+ Years</option>
            <option value="15">15+ Years</option>
          </select>
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-line">
        <button className="bg-brand w-full justify-center" type="submit">Apply Refinements</button>
      </div>
    </div>
  );

  return (
    <div className="bg-[#f8fafc] pb-20">
      {/* 1. HEALTHCARE MARKETPLACE HERO */}
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-white via-white to-[#fbfcfe] px-4 py-12 md:px-8">
        <div className="mx-auto max-w-[1440px]">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Verified Clinical Healthcare</span>
              </div>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[var(--navy)] sm:text-4xl lg:text-5xl">
                Expert Care. Trusted Women Doctors.
              </h1>
              <p className="mt-3 max-w-2xl text-base text-[var(--text-gray)]">
                Connect with verified gynecologists, pediatricians, physicians, and specialists. Transparent fees, instant availability, and encrypted private records.
              </p>

              {/* Integrated Search Box */}
              <form className="mt-6 surface rounded-2xl p-2.5 shadow-sm" action="/doctors">
                <div className="grid gap-2 sm:grid-cols-[1.5fr_1fr_auto]">
                  <div className="relative flex items-center">
                    <Search className="absolute left-3.5 h-4 w-4 text-muted" />
                    <input
                      name="q"
                      className="border-0 bg-transparent pl-10 pr-3 text-sm focus:ring-0"
                      aria-label="Search doctors"
                      placeholder="Doctor name, clinic, or condition..."
                      defaultValue={params.get("q") || ""}
                    />
                  </div>
                  <div className="relative flex items-center border-t border-line sm:border-t-0 sm:border-l">
                    <MapPin className="absolute left-3.5 h-4 w-4 text-muted" />
                    <input
                      name="city"
                      className="border-0 bg-transparent pl-10 pr-3 text-sm focus:ring-0"
                      aria-label="City"
                      placeholder="City or locality"
                      defaultValue={params.get("city") || ""}
                    />
                  </div>
                  <button className="bg-brand px-6" type="submit">
                    Search
                  </button>
                </div>
              </form>
            </div>

            {/* Verification Guarantee Card */}
            <div className="lg:col-span-4">
              <div className="rounded-2xl border border-[var(--rose-border)] bg-gradient-to-br from-[var(--rose-soft)] to-white p-6 shadow-xs">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--primary-button)] text-white shadow-xs">
                    <CheckCircle2 className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[var(--navy)]">100% Medical Council Verified</p>
                    <p className="text-xs text-[var(--text-gray)]">Zero unapproved practitioners</p>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[var(--text-gray)]">
                  Every doctor submits government registration certificates, degree verification, and clinic credentials reviewed by our clinical board before public listing.
                </p>
                <div className="mt-4 pt-3 border-t border-line flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--navy)]">Are you a doctor?</span>
                  <Link href="/doctors/register" className="font-bold text-[var(--primary-button)] hover:underline">
                    Register Practice →
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Specialization Carousel Chips */}
          <div className="mt-8 flex gap-3 overflow-x-auto pb-2 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {specializations.map((item) => {
              const selected = params.get("specialization") === item.label;
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={query({ specialization: selected ? null : item.label })}
                  className={`flex shrink-0 items-center gap-2.5 rounded-full border px-4 py-2.5 text-xs font-bold transition ${
                    selected
                      ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white shadow-xs"
                      : "border-line bg-white text-[var(--navy)] hover:border-[var(--rose-border)] hover:bg-[var(--rose-soft)]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. MAIN RESULTS LAYOUT (Sidebar + Doctor Grid) */}
      <section className="mx-auto max-w-[1440px] px-4 pt-8 md:px-8">
        <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
          {/* Filter Sidebar */}
          <aside>
            <details className="surface mb-4 p-4 lg:hidden">
              <summary className="cursor-pointer text-sm font-bold text-[var(--navy)]">Refine Results Filters</summary>
              <form action="/doctors" className="mt-4">{filters}</form>
            </details>
            <form action="/doctors" className="sticky top-28 hidden lg:block">{filters}</form>
          </aside>

          {/* Results Column */}
          <div>
            {/* Results Header Toolbar */}
            <div className="surface flex flex-wrap items-center justify-between gap-4 p-4 shadow-xs">
              <div>
                <h2 className="text-lg font-bold text-[var(--navy)]">
                  {data.total} Verified {data.total === 1 ? "Doctor" : "Doctors"}
                </h2>
                <p className="text-xs text-[var(--text-gray)]">Actively accepting appointments in your region</p>
              </div>

              {/* Sort Selector */}
              <form action="/doctors" className="flex items-center gap-2 text-xs font-semibold">
                {[...params.entries()].filter(([key]) => key !== "sort").map(([key, value]) => (
                  <input key={key} type="hidden" name={key} value={value} />
                ))}
                <span className="text-[var(--text-gray)]">Sort by:</span>
                <select
                  name="sort"
                  defaultValue={params.get("sort") || "name"}
                  aria-label="Sort doctors"
                  className="rounded-lg border-line text-xs font-medium"
                >
                  <option value="name">Name (A–Z)</option>
                  <option value="rating">Highest Rated</option>
                  <option value="experience">Most Experienced</option>
                  <option value="fee-asc">Fee: Low to High</option>
                  <option value="fee-desc">Fee: High to Low</option>
                </select>
                <button className="rounded-lg bg-[var(--navy)] px-3 py-2 text-xs font-bold text-white transition hover:bg-black" type="submit">
                  Sort
                </button>
              </form>
            </div>

            {/* Active Filter Chips */}
            {chips.length ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted">Active:</span>
                {chips.map(([key, value]) => (
                  <Link
                    key={key}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-semibold text-[var(--primary-button)] hover:bg-[#ffe4e6]"
                    href={query({ [key]: null })}
                  >
                    <span>{value}</span>
                    <span className="font-bold">×</span>
                  </Link>
                ))}
                <Link href="/doctors" className="text-xs font-semibold text-muted hover:underline ml-2">Clear all</Link>
              </div>
            ) : null}

            {/* Doctor Cards Grid */}
            {data.items.length === 0 ? (
              <div className="surface mt-6 px-6 py-16 text-center">
                <Stethoscope className="mx-auto h-12 w-12 text-muted" />
                <h3 className="mt-4 text-xl font-bold text-[var(--navy)]">No verified doctors match your criteria</h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-gray)]">
                  Try clearing some filter criteria, broadening your city search, or selecting another specialization.
                </p>
                <Link className="bg-brand mt-6 inline-flex" href="/doctors">
                  Reset All Filters
                </Link>
              </div>
            ) : (
              <div className="mt-6 grid gap-5 lg:grid-cols-2">
                {data.items.map((doctor) => {
                  const rating = average(doctor.user.reviewsReceived);
                  return (
                    <article
                      key={doctor.id}
                      className="surface surface-interactive group flex flex-col justify-between p-6"
                    >
                      <div>
                        {/* Top Profile Header */}
                        <div className="flex items-start gap-4">
                          {(doctor.professionalData as DoctorProfessionalData | null)?.personal?.avatarFileId ? (
                            <img
                              src={`/api/files/${(doctor.professionalData as DoctorProfessionalData).personal?.avatarFileId}`}
                              alt={doctor.user.name}
                              className="h-16 w-16 shrink-0 rounded-2xl border border-line object-cover shadow-xs"
                            />
                          ) : (
                            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[var(--navy)] to-[#0b1120] text-xl font-black text-white shadow-xs">
                              {initials(doctor.user.name)}
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-bold text-[var(--navy)] group-hover:text-[var(--primary-button)] transition-colors">
                                {doctor.user.name}
                              </h3>
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--success)]">
                                <CheckCircle2 className="h-3 w-3" />
                                <span>Verified</span>
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs font-bold text-[var(--primary-button)] uppercase tracking-wider">
                              {doctor.specialization}
                            </p>
                            <p className="mt-1 text-xs text-[var(--text-gray)] line-clamp-1">
                              {doctor.qualifications}
                            </p>
                          </div>
                        </div>

                        {/* Clinic & Rating Metadata Bar */}
                        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-[#f8fafc] p-3 text-xs">
                          <div className="flex items-center gap-2 text-[var(--text-gray)]">
                            <MapPin className="h-3.5 w-3.5 text-muted shrink-0" />
                            <span className="truncate">{doctor.city} · {doctor.clinicName}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[var(--text-gray)]">
                            <Clock className="h-3.5 w-3.5 text-muted shrink-0" />
                            <span>{doctor.experienceYears} Years Experience</span>
                          </div>
                          <div className="flex items-center gap-2 text-[var(--text-gray)]">
                            <Calendar className="h-3.5 w-3.5 text-muted shrink-0" />
                            <span>{modeLabel(doctor.modes)}</span>
                          </div>
                          <div className="flex items-center gap-1.5 font-semibold text-[var(--navy)]">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400 shrink-0" />
                            <span>
                              {rating === null ? "New Doctor" : `${rating.toFixed(1)} (${doctor.user.reviewsReceived.length})`}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Bottom Pricing & Actions */}
                      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-line/80 pt-4">
                        <div>
                          <p className="text-[11px] font-semibold text-[var(--text-gray)] uppercase tracking-wider">Fee Schedule</p>
                          <div className="mt-0.5 flex items-baseline gap-2">
                            <span className="text-base font-extrabold text-[var(--navy)]">
                              {formatPaise(doctor.feeOnlineMinor)}
                            </span>
                            <span className="text-[11px] text-muted">(Online)</span>
                            <span className="text-xs text-muted">/</span>
                            <span className="text-sm font-bold text-[var(--navy)]">
                              {formatPaise(doctor.feeInPersonMinor)}
                            </span>
                            <span className="text-[11px] text-muted">(Clinic)</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Link
                            href={`/doctors/view/${doctor.userId}`}
                            className="btn-secondary text-xs px-3.5 min-h-[38px]"
                          >
                            View profile
                          </Link>
                          <Link
                            href={`/doctors/view/${doctor.userId}`}
                            className="bg-brand text-xs px-4 min-h-[38px]"
                          >
                            Book appointment
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            {data.pageCount > 1 ? (
              <nav className="mt-8 flex justify-center gap-2" aria-label="Pagination">
                {Array.from({ length: data.pageCount }, (_, index) => (
                  <Link
                    key={index}
                    className={`grid h-10 w-10 place-items-center rounded-xl border text-xs font-bold transition ${
                      String(index + 1) === (params.get("page") || "1")
                        ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white shadow-xs"
                        : "border-line bg-white text-[var(--navy)] hover:border-[var(--rose-border)]"
                    }`}
                    href={query({ page: String(index + 1) })}
                  >
                    {index + 1}
                  </Link>
                ))}
              </nav>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
