"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  ArrowRight,
  Briefcase,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  Gavel,
  Heart,
  Home,
  Landmark,
  LayoutGrid,
  Loader2,
  Lock,
  MapPin,
  Scale,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import type { LawyerHeroBannerConfig } from "@/server/services/lawyer-banner-service";

export type MarketplaceLawyerItem = {
  id: string;
  userId: string;
  name: string;
  city: string;
  modes: string;
  feeMinor: number;
  feeOnlineMinor: number;
  feeInPersonMinor: number;
  avatarFileId: string | null;
  practiceAreas: string[];
};

type PracticeAreaNavMeta = {
  /** Underlying identifier passed in query params */
  value: string;
  /** Cleanly capitalized display label */
  label: string;
  icon: LucideIcon;
  count: number;
};

const PRACTICE_AREA_ICONS: Array<{ match: string; icon: LucideIcon; canonicalLabel?: string }> = [
  { match: "all practice areas", icon: LayoutGrid, canonicalLabel: "All Practice Areas" },
  { match: "domestic violence & pocso", icon: Scale, canonicalLabel: "Domestic Violence & POCSO" },
  { match: "domestic violence & protection", icon: ShieldCheck, canonicalLabel: "Domestic Violence & Protection" },
  { match: "domestic violence", icon: Shield, canonicalLabel: "Domestic Violence" },
  { match: "family & matrimonial law", icon: Users, canonicalLabel: "Family & Matrimonial Law" },
  { match: "family law", icon: Users, canonicalLabel: "Family Law" },
  { match: "matrimonial law & divorce", icon: Heart, canonicalLabel: "Matrimonial Law & Divorce" },
  { match: "women's rights & gender justice", icon: ShieldCheck, canonicalLabel: "Women's Rights & Gender Justice" },
  { match: "workplace harassment (posh)", icon: ShieldAlert, canonicalLabel: "Workplace Harassment (POSH)" },
  { match: "workplace rights", icon: Briefcase, canonicalLabel: "Workplace Rights" },
  { match: "criminal defense", icon: Gavel, canonicalLabel: "Criminal Defense" },
  { match: "criminal law & defence", icon: Gavel, canonicalLabel: "Criminal Law & Defence" },
  { match: "civil litigation", icon: Landmark, canonicalLabel: "Civil Litigation" },
  { match: "property & succession law", icon: Home, canonicalLabel: "Property & Succession Law" },
  { match: "corporate & commercial", icon: Building2, canonicalLabel: "Corporate & Commercial" },
  { match: "cyber crime & online harassment", icon: Lock, canonicalLabel: "Cyber Crime & Online Harassment" },
  { match: "legal aid & pro bono", icon: Scale, canonicalLabel: "Legal Aid & Pro Bono" },
  { match: "consumer protection", icon: ShoppingBag, canonicalLabel: "Consumer Protection" },
];

const CORE_PLATFORMS_AREAS = [
  "Family Law",
  "Workplace Rights",
  "Domestic Violence",
  "Matrimonial Law & Divorce",
  "Workplace Harassment (POSH)",
  "Domestic Violence & Protection",
  "Domestic Violence & POCSO",
  "Criminal Defense",
  "Corporate & Commercial",
  "Civil Litigation",
  "Property & Succession Law",
  "Cyber Crime & Online Harassment",
  "Legal Aid & Pro Bono",
];

const LANGUAGE_OPTIONS = [
  "English",
  "Hindi",
  "Marathi",
  "Tamil",
  "Telugu",
  "Kannada",
  "Malayalam",
  "Bengali",
  "Gujarati",
  "Punjabi",
];

const SMALL_WORDS = new Set(["and", "or", "of", "for", "in", "on", "to", "the"]);

function formatPracticeAreaLabel(raw: string): string {
  const trimmed = raw.trim();
  const known = PRACTICE_AREA_ICONS.find((entry) => entry.match === trimmed.toLowerCase());
  if (known?.canonicalLabel) return known.canonicalLabel;

  return trimmed
    .split(/\s+/)
    .map((word, index) => {
      if (!word) return word;
      if (/^\([A-Za-z]+\)$/.test(word)) return word.toUpperCase();
      if (/^(posh|pocso)$/i.test(word)) return word.toUpperCase();
      if (word === "&") return "&";
      const lower = word.toLowerCase();
      if (index > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

function iconForArea(name: string): LucideIcon {
  const lower = name.trim().toLowerCase();
  const exact = PRACTICE_AREA_ICONS.find((entry) => entry.match === lower);
  if (exact) return exact.icon;
  if (lower.includes("family") || lower.includes("matrimonial")) return Users;
  if (lower.includes("pocso")) return Scale;
  if (lower.includes("posh")) return ShieldAlert;
  if (lower.includes("domestic") || lower.includes("women")) return Shield;
  if (lower.includes("workplace")) return Briefcase;
  if (lower.includes("criminal")) return Gavel;
  if (lower.includes("corporate") || lower.includes("commercial")) return Building2;
  if (lower.includes("property") || lower.includes("succession")) return Home;
  if (lower.includes("cyber")) return Lock;
  if (lower.includes("civil")) return Landmark;
  return Scale;
}

function initials(name: string) {
  return name
    .replace(/^adv\.?\s*/i, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

const LAWYER_PAGE_CONTAINER =
  "mx-auto w-full lg:w-[95%] max-w-[2420px] px-4 md:px-5 lg:px-6 xl:px-8 2xl:px-11";

function formatCharge(minor: number) {
  return minor === 0 ? "Free (Pro Bono)" : formatPaise(minor);
}

export function LawyersMarketplaceView({
  banner,
  items,
  total,
  page,
  pageCount,
  totalEligibleLawyers,
  practiceAreaCounts,
  initialFilters,
}: {
  banner: LawyerHeroBannerConfig;
  items: MarketplaceLawyerItem[];
  total: number;
  page: number;
  pageCount: number;
  totalEligibleLawyers: number;
  practiceAreaCounts: Record<string, number>;
  initialFilters: {
    q: string;
    city: string;
    practiceArea: string;
    mode: string;
    language: string;
    availableDate: string;
    experience: string;
    feeMax: string;
    sort: string;
  };
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [q, setQ] = useState(initialFilters.q);
  const [city, setCity] = useState(initialFilters.city);
  const [practiceArea, setPracticeArea] = useState(initialFilters.practiceArea || "All Practice Areas");
  const [mode, setMode] = useState(initialFilters.mode);
  const [language, setLanguage] = useState(initialFilters.language);
  const [availableDate, setAvailableDate] = useState(initialFilters.availableDate);
  const [experience, setExperience] = useState(initialFilters.experience);
  const [feeMax, setFeeMax] = useState(initialFilters.feeMax);
  const [sort, setSort] = useState(initialFilters.sort || "recommended");

  const [categoryQuery, setCategoryQuery] = useState("");
  const [allAreasOpen, setAllAreasOpen] = useState(false);
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);

  const navScrollRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // Build deduplicated navigation list from DB counts + core legal verticals
  const practiceAreasNav = useMemo<PracticeAreaNavMeta[]>(() => {
    const map = new Map<string, PracticeAreaNavMeta>();
    map.set("all practice areas", {
      value: "All Practice Areas",
      label: "All Practice Areas",
      icon: LayoutGrid,
      count: totalEligibleLawyers,
    });

    for (const [rawKey, count] of Object.entries(practiceAreaCounts)) {
      const trimmed = rawKey.trim();
      const lower = trimmed.toLowerCase();
      if (!lower || lower === "all practice areas") continue;
      const existing = map.get(lower);
      if (existing) {
        existing.count += count;
      } else {
        map.set(lower, {
          value: trimmed,
          label: formatPracticeAreaLabel(trimmed),
          icon: iconForArea(trimmed),
          count,
        });
      }
    }

    for (const core of CORE_PLATFORMS_AREAS) {
      const lower = core.toLowerCase();
      if (!map.has(lower)) {
        map.set(lower, {
          value: core,
          label: formatPracticeAreaLabel(core),
          icon: iconForArea(core),
          count: 0,
        });
      }
    }

    const all = map.get("all practice areas")!;
    const rest = Array.from(map.entries())
      .filter(([key]) => key !== "all practice areas")
      .map(([, val]) => val)
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.label.localeCompare(b.label);
      });

    return [all, ...rest];
  }, [practiceAreaCounts, totalEligibleLawyers]);

  const filteredAllAreas = useMemo(() => {
    const cq = categoryQuery.trim().toLowerCase();
    if (!cq) return practiceAreasNav;
    return practiceAreasNav.filter(
      (cat) => cat.value === "All Practice Areas" || cat.label.toLowerCase().includes(cq),
    );
  }, [practiceAreasNav, categoryQuery]);

  const selectedAreaMeta = useMemo(() => {
    const lower = practiceArea.trim().toLowerCase();
    return (
      practiceAreasNav.find((a) => a.value.toLowerCase() === lower) || {
        value: practiceArea,
        label: formatPracticeAreaLabel(practiceArea),
        icon: iconForArea(practiceArea),
        count: total,
      }
    );
  }, [practiceArea, practiceAreasNav, total]);

  function updateScrollButtons() {
    const el = navScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }

  useEffect(() => {
    updateScrollButtons();
    const onResize = () => updateScrollButtons();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [practiceAreasNav.length]);

  useEffect(() => {
    const activeBtn = tabRefs.current[practiceArea.toLowerCase()];
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [practiceArea]);

  function scrollNavBy(delta: number) {
    const el = navScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: "smooth" });
  }

  function pushFilters(
    overrides: Partial<typeof initialFilters & { page?: number }> = {},
  ) {
    const next = {
      q: overrides.q ?? q,
      city: overrides.city ?? city,
      practiceArea: overrides.practiceArea ?? practiceArea,
      mode: overrides.mode ?? mode,
      language: overrides.language ?? language,
      availableDate: overrides.availableDate ?? availableDate,
      experience: overrides.experience ?? experience,
      feeMax: overrides.feeMax ?? feeMax,
      sort: overrides.sort ?? sort,
      page: overrides.page ?? 1,
    };

    const sp = new URLSearchParams();
    if (next.q.trim()) sp.set("q", next.q.trim());
    if (next.city.trim()) sp.set("city", next.city.trim());
    if (next.practiceArea && next.practiceArea !== "All Practice Areas") {
      sp.set("practiceArea", next.practiceArea);
    }
    if (next.mode) sp.set("mode", next.mode);
    if (next.language) sp.set("language", next.language);
    if (next.availableDate) sp.set("availableDate", next.availableDate);
    if (next.experience) {
      if (next.experience === "0-2") {
        sp.set("experienceMin", "0");
        sp.set("experienceMax", "2");
      } else if (next.experience === "3-5") {
        sp.set("experienceMin", "3");
        sp.set("experienceMax", "5");
      } else if (next.experience === "6-10") {
        sp.set("experienceMin", "6");
        sp.set("experienceMax", "10");
      } else if (next.experience === "10") {
        sp.set("experienceMin", "10");
      }
      sp.set("experience", next.experience);
    }
    if (next.feeMax) sp.set("feeMax", next.feeMax);
    if (next.sort && next.sort !== "recommended") sp.set("sort", next.sort);
    if (next.page > 1) sp.set("page", String(next.page));

    const qs = sp.toString();
    startTransition(() => {
      router.push(qs ? `/lawyers?${qs}#lawyer-directory` : "/lawyers#lawyer-directory", {
        scroll: false,
      });
    });
  }

  function clearAllFilters() {
    setQ("");
    setCity("");
    setPracticeArea("All Practice Areas");
    setMode("");
    setLanguage("");
    setAvailableDate("");
    setExperience("");
    setFeeMax("");
    setSort("recommended");
    setMoreFiltersOpen(false);
    setAllAreasOpen(false);
    startTransition(() => {
      router.push("/lawyers#lawyer-directory", { scroll: false });
    });
  }

  function selectPracticeArea(areaValue: string) {
    setPracticeArea(areaValue);
    setAllAreasOpen(false);
    pushFilters({ practiceArea: areaValue, page: 1 });
  }

  const secondaryFilterCount = [language, availableDate, experience, feeMax].filter(Boolean).length;

  const hasActiveFilters = Boolean(
    q.trim() ||
      city.trim() ||
      (practiceArea && practiceArea !== "All Practice Areas") ||
      mode ||
      language ||
      availableDate ||
      experience ||
      feeMax ||
      (sort && sort !== "recommended"),
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] pb-16">
      {/* 1. COMPACT TWO-COLUMN HERO + SEARCH */}
      <section className="border-b border-[#E2E8F0] bg-white">
        <div className={`${LAWYER_PAGE_CONTAINER} py-7 lg:py-9`}>
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)]">
            <div className="space-y-4 lg:pr-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-3 py-1 text-xs font-bold text-[#E11D48]">
                <Scale className="h-3.5 w-3.5" />
                <span>{banner.badge}</span>
              </div>
              <h1 className="text-3xl font-black tracking-tight text-[#0F172A] sm:text-4xl lg:text-[2.6rem] lg:leading-[1.15]">
                {banner.heading}{" "}
                <span className="text-[#F43F5E]">{banner.highlightedHeading}</span>
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#64748B] sm:text-base">
                {banner.description}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#lawyer-directory"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-sm font-bold text-white shadow-xs transition hover:bg-[#E11D48]"
                >
                  <span>{banner.primaryButtonText || "Find a Lawyer"}</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#practice-areas"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-5 text-sm font-bold text-[#0F172A] transition hover:border-[#F43F5E] hover:text-[#E11D48]"
                >
                  {banner.secondaryButtonText || "Explore Practice Areas"}
                </a>
              </div>
            </div>

            <div className="hidden lg:block justify-self-end w-full">
              <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFF1F2]/50 p-3">
                <img
                  src={
                    banner.imageFileId
                      ? `/api/files/${banner.imageFileId}`
                      : banner.imageUrl || "/images/lawyer-hero-banner.svg"
                  }
                  alt="Fight D Fear Women Legal Advocacy"
                  className="h-56 w-full rounded-xl object-contain xl:h-60"
                />
              </div>
            </div>
          </div>

          {/* Compact Single-Row Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              pushFilters({ page: 1 });
            }}
            className="mt-7 grid gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]"
          >
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#64748B]" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search lawyer name or specialization"
                placeholder="Search advocate name or legal area..."
                className="has-left-icon h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#F43F5E] focus:outline-none"
              />
            </div>
            <div className="relative flex items-center">
              <MapPin className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#F43F5E]" />
              <input
                type="search"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                aria-label="Search by city or location"
                placeholder="City (e.g. Mumbai, Delhi)..."
                className="has-left-icon h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#F43F5E] focus:outline-none"
              />
            </div>
            <div>
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#F43F5E] px-6 text-sm font-bold text-white transition hover:bg-[#E11D48] disabled:opacity-60 md:w-auto md:min-w-[164px]"
              >
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                <span>Find Lawyers</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* 2. HORIZONTAL ICON-BASED PRACTICE AREA NAVIGATION (NO CARDS, NO SIDEBAR) */}
      <section id="practice-areas" className="border-b border-[#E2E8F0] bg-white">
        <div className={`${LAWYER_PAGE_CONTAINER} pt-6 pb-0`}>
          <div className="relative flex flex-wrap items-center justify-between gap-3 pb-3">
            <h2 className="text-xl font-black tracking-tight text-[#0F172A] sm:text-2xl lg:text-[26px]">
              Explore Legal Practice Areas
            </h2>

            <div className="relative flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAllAreasOpen((v) => !v)}
                aria-expanded={allAreasOpen}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E11D48] hover:underline sm:text-sm"
              >
                <span>View All Practice Areas ({practiceAreasNav.length})</span>
                <ChevronDown className={`h-4 w-4 transition-transform ${allAreasOpen ? "rotate-180" : ""}`} />
              </button>

              {/* Compact Searchable Dropdown / Popover for All Practice Areas */}
              {allAreasOpen ? (
                <div
                  role="dialog"
                  aria-label="All legal practice areas"
                  className="absolute right-0 top-9 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xl space-y-2.5"
                >
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#64748B]">
                      All Practice Areas
                    </span>
                    <button
                      type="button"
                      onClick={() => setAllAreasOpen(false)}
                      aria-label="Close practice areas menu"
                      className="rounded p-1 text-[#64748B] hover:bg-[#F8FAFC]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="relative flex items-center">
                    <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#64748B]" />
                    <input
                      type="search"
                      value={categoryQuery}
                      onChange={(e) => setCategoryQuery(e.target.value)}
                      placeholder="Search practice areas..."
                      className="has-left-icon h-9 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pr-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="max-h-72 divide-y divide-[#E2E8F0]/60 overflow-y-auto pr-1">
                    {filteredAllAreas.map((area) => {
                      const Icon = area.icon;
                      const active = practiceArea.toLowerCase() === area.value.toLowerCase();
                      return (
                        <button
                          key={area.value.toLowerCase()}
                          type="button"
                          onClick={() => selectPracticeArea(area.value)}
                          className={`flex min-h-[40px] w-full items-center justify-between gap-2 px-2 py-2 text-left text-xs transition ${
                            active
                              ? "font-bold text-[#E11D48]"
                              : "font-medium text-[#0F172A] hover:text-[#E11D48]"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#F43F5E]" : "text-[#64748B]"}`} />
                            <span className="truncate">{area.label}</span>
                          </span>
                          <span className="shrink-0 tabular-nums text-[#64748B]">{area.count}</span>
                        </button>
                      );
                    })}
                    {filteredAllAreas.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#64748B]">No matching practice areas.</p>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Horizontal Icon-Top Category Strip with Prev/Next Arrows */}
          <div className="relative flex items-center">
            {canScrollLeft ? (
              <button
                type="button"
                onClick={() => scrollNavBy(-320)}
                aria-label="Scroll practice areas left"
                className="hidden md:inline-flex absolute left-0 z-10 h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] shadow-sm transition hover:border-[#F43F5E] hover:text-[#E11D48]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            ) : null}

            <div
              ref={navScrollRef}
              onScroll={updateScrollButtons}
              role="tablist"
              aria-label="Legal practice areas"
              className={`flex w-full items-stretch gap-6 sm:gap-8 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
                canScrollLeft ? "md:pl-10" : ""
              } ${canScrollRight ? "md:pr-10" : ""}`}
            >
              {practiceAreasNav.map((area) => {
                const Icon = area.icon;
                const active = practiceArea.toLowerCase() === area.value.toLowerCase();
                return (
                  <button
                    key={area.value.toLowerCase()}
                    ref={(el) => {
                      tabRefs.current[area.value.toLowerCase()] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => selectPracticeArea(area.value)}
                    className={`group flex min-h-[84px] shrink-0 flex-col items-center justify-center gap-1.5 border-b-[3px] px-1 pt-2 pb-2.5 text-center transition-colors duration-200 focus:outline-none ${
                      active
                        ? "border-[#F43F5E] text-[#E11D48]"
                        : "border-transparent text-[#64748B] hover:border-[#E2E8F0] hover:text-[#0F172A]"
                    }`}
                  >
                    <Icon
                      strokeWidth={1.75}
                      className={`h-6 w-6 shrink-0 transition-colors ${
                        active ? "text-[#F43F5E]" : "text-[#64748B] group-hover:text-[#0F172A]"
                      }`}
                    />
                    <span
                      className={`text-[13px] sm:text-sm whitespace-nowrap leading-tight ${
                        active ? "font-bold text-[#E11D48]" : "font-semibold"
                      }`}
                    >
                      {area.label}
                    </span>
                    <span
                      className={`text-[11px] leading-none tabular-nums ${
                        active ? "font-semibold text-[#F43F5E]" : "font-medium text-[#64748B]"
                      }`}
                    >
                      {area.count} {area.count === 1 ? "advocate" : "advocates"}
                    </span>
                  </button>
                );
              })}
            </div>

            {canScrollRight ? (
              <button
                type="button"
                onClick={() => scrollNavBy(320)}
                aria-label="Scroll practice areas right"
                className="hidden md:inline-flex absolute right-0 z-10 h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] shadow-sm transition hover:border-[#F43F5E] hover:text-[#E11D48]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* 3. FULL-WIDTH AVAILABLE LAWYERS DIRECTORY */}
      <main id="lawyer-directory" className={`${LAWYER_PAGE_CONTAINER} pt-8 space-y-5`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-black tracking-tight text-[#0F172A] sm:text-2xl">
              {selectedAreaMeta.label}
            </h2>
            <p className="mt-0.5 text-sm text-[#64748B]">
              {total} verified advocate{total === 1 ? "" : "s"} available
              {isPending ? " · Updating…" : ""}
            </p>
          </div>

          {/* Compact Horizontal Filter Controls */}
          <div className="relative flex flex-wrap items-center gap-2">
            <div className="relative">
              <select
                value={mode}
                onChange={(e) => {
                  setMode(e.target.value);
                  pushFilters({ mode: e.target.value, page: 1 });
                }}
                aria-label="Consultation mode"
                style={{
                  appearance: "none",
                  WebkitAppearance: "none",
                  paddingTop: 0,
                  paddingBottom: 0,
                  paddingLeft: "0.75rem",
                  paddingRight: "2rem",
                }}
                className="h-9 appearance-none whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
              >
                <option value="">All Modes</option>
                <option value="ONLINE">Online</option>
                <option value="IN_PERSON">In-Person</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            </div>

            <div className="relative">
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  pushFilters({ sort: e.target.value, page: 1 });
                }}
                aria-label="Sort advocates"
                style={{
                  appearance: "none",
                  WebkitAppearance: "none",
                  paddingTop: 0,
                  paddingBottom: 0,
                  paddingLeft: "0.75rem",
                  paddingRight: "2rem",
                }}
                className="h-9 appearance-none whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
              >
                <option value="recommended">Recommended</option>
                <option value="fee-asc">Fee: Low to High</option>
                <option value="fee-desc">Fee: High to Low</option>
                <option value="experience-desc">Experience: Highest</option>
                <option value="availability">Earliest Available</option>
                <option value="name-asc">Name: A to Z</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            </div>

            <button
              type="button"
              onClick={() => setMoreFiltersOpen((v) => !v)}
              aria-expanded={moreFiltersOpen}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
                secondaryFilterCount > 0
                  ? "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]"
                  : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#F43F5E]"
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>More Filters</span>
              {secondaryFilterCount > 0 ? (
                <span className="rounded-full bg-[#F43F5E] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {secondaryFilterCount}
                </span>
              ) : null}
            </button>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-bold text-[#E11D48] hover:bg-[#FFF1F2]"
              >
                <X className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            ) : null}

            {/* More Filters Popover */}
            {moreFiltersOpen ? (
              <div
                role="dialog"
                aria-label="Additional filters"
                className="absolute right-0 top-11 z-30 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xl space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                  <span className="text-xs font-extrabold text-[#0F172A]">Refine Advocates</span>
                  <button
                    type="button"
                    onClick={() => setMoreFiltersOpen(false)}
                    className="rounded p-1 text-[#64748B] hover:bg-[#F8FAFC]"
                    aria-label="Close more filters"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid gap-2.5 text-xs">
                  <label className="grid gap-1 font-semibold text-[#0F172A]">
                    Language
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="h-9 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs"
                    >
                      <option value="">Any Language</option>
                      {LANGUAGE_OPTIONS.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="grid gap-1 font-semibold text-[#0F172A]">
                    Available Date
                    <input
                      type="date"
                      value={availableDate}
                      onChange={(e) => setAvailableDate(e.target.value)}
                      className="h-9 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs"
                    />
                  </label>

                  <label className="grid gap-1 font-semibold text-[#0F172A]">
                    Experience
                    <select
                      value={experience}
                      onChange={(e) => setExperience(e.target.value)}
                      className="h-9 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs"
                    >
                      <option value="">Any Experience</option>
                      <option value="0-2">0–2 Years</option>
                      <option value="3-5">3–5 Years</option>
                      <option value="6-10">6–10 Years</option>
                      <option value="10">10+ Years</option>
                    </select>
                  </label>

                  <label className="grid gap-1 font-semibold text-[#0F172A]">
                    Consultation Fee
                    <select
                      value={feeMax}
                      onChange={(e) => setFeeMax(e.target.value)}
                      className="h-9 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs"
                    >
                      <option value="">Any Fee</option>
                      <option value="500">Up to ₹500</option>
                      <option value="1000">Up to ₹1,000</option>
                      <option value="2000">Up to ₹2,000</option>
                      <option value="5000">Up to ₹5,000</option>
                    </select>
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setLanguage("");
                      setAvailableDate("");
                      setExperience("");
                      setFeeMax("");
                      setMoreFiltersOpen(false);
                      pushFilters({
                        language: "",
                        availableDate: "",
                        experience: "",
                        feeMax: "",
                        page: 1,
                      });
                    }}
                    className="h-8 rounded-lg border border-[#E2E8F0] px-3 text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreFiltersOpen(false);
                      pushFilters({ page: 1 });
                    }}
                    className="h-8 rounded-lg bg-[#F43F5E] px-3.5 text-xs font-bold text-white hover:bg-[#E11D48]"
                  >
                    Apply
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Horizontal Lawyer Directory List */}
        {items.length === 0 ? (
          <div className="border-y border-[#E2E8F0] bg-white px-6 py-12 text-center">
            <Scale className="mx-auto h-9 w-9 text-[#CBD5E1]" />
            <p className="mt-3 text-base font-bold text-[#0F172A]">
              No advocates are currently available in this practice area.
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Try clearing your filters or browse all verified advocates across Fight D Fear.
            </p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="mt-4 inline-flex h-10 items-center justify-center rounded-lg bg-[#F43F5E] px-5 text-xs font-bold text-white transition hover:bg-[#E11D48]"
            >
              Browse All Advocates
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0] border-y border-[#E2E8F0] bg-white">
            {items.map((lawyer) => {
              const displayName = lawyer.name.startsWith("Adv.") ? lawyer.name : `Adv. ${lawyer.name}`;
              const areaParam =
                practiceArea && practiceArea !== "All Practice Areas"
                  ? `?practiceArea=${encodeURIComponent(practiceArea)}`
                  : "";
              const hasOnline = lawyer.modes === "ONLINE" || lawyer.modes === "BOTH";
              const hasInPerson = lawyer.modes === "IN_PERSON" || lawyer.modes === "BOTH";
              const primaryAreas = lawyer.practiceAreas
                .slice(0, 3)
                .map((a) => formatPracticeAreaLabel(a))
                .join(" · ");

              return (
                <article
                  key={lawyer.id}
                  className="flex flex-col gap-4 px-4 py-5 transition hover:bg-[#F8FAFC]/80 sm:px-6 md:flex-row md:items-center md:justify-between"
                >
                  {/* Left: Photo, Name, Practice Area, Location */}
                  <div className="flex min-w-0 items-start gap-4">
                    {lawyer.avatarFileId ? (
                      <img
                        src={`/api/files/${lawyer.avatarFileId}`}
                        alt={displayName}
                        className="h-14 w-14 shrink-0 rounded-xl border border-[#E2E8F0] object-cover"
                      />
                    ) : (
                      <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl border border-[#FECDD3] bg-[#FFF1F2] text-sm font-black text-[#E11D48]">
                        {initials(lawyer.name)}
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-[#0F172A] [overflow-wrap:anywhere]">
                          {displayName}
                        </h3>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#059669]">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Verified</span>
                        </span>
                      </div>
                      {primaryAreas ? (
                        <p className="text-xs font-semibold text-[#E11D48] [overflow-wrap:anywhere]">
                          {primaryAreas}
                        </p>
                      ) : null}
                      <p className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                        <span>{lawyer.city}</span>
                      </p>
                    </div>
                  </div>

                  {/* Right: Consultation Charge & Actions */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between md:justify-end md:gap-6 shrink-0">
                    <div className="text-left md:text-right">
                      {hasOnline && hasInPerson ? (
                        <div className="space-y-0.5 text-xs">
                          <p className="font-bold text-[#0F172A]">
                            <span className="font-medium text-[#64748B]">Online: </span>
                            {formatCharge(lawyer.feeOnlineMinor)}
                          </p>
                          <p className="font-bold text-[#0F172A]">
                            <span className="font-medium text-[#64748B]">In-Person: </span>
                            {formatCharge(lawyer.feeInPersonMinor)}
                          </p>
                        </div>
                      ) : (
                        <div className="text-xs">
                          <p className="font-medium text-[#64748B]">
                            {hasInPerson ? "In-Person Fee" : "Online Fee"}
                          </p>
                          <p className="text-sm font-extrabold text-[#0F172A]">
                            {formatCharge(hasInPerson ? lawyer.feeInPersonMinor : lawyer.feeOnlineMinor)}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/lawyers/view/${lawyer.userId}${areaParam}`}
                        className="inline-flex h-10 flex-1 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-4 text-xs font-bold text-[#0F172A] transition hover:border-[#F43F5E] hover:text-[#E11D48] sm:flex-initial"
                      >
                        View Profile
                      </Link>
                      <Link
                        href={`/lawyers/view/${lawyer.userId}${areaParam}#book`}
                        className="inline-flex h-10 flex-1 items-center justify-center rounded-lg bg-[#F43F5E] px-4 text-xs font-bold text-white transition hover:bg-[#E11D48] sm:flex-initial"
                      >
                        Book Consultation
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {pageCount > 1 ? (
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => pushFilters({ page: page - 1 })}
              className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#0F172A] disabled:opacity-45"
            >
              Previous
            </button>
            <span className="text-xs font-semibold text-[#64748B]">
              Page <strong className="text-[#0F172A]">{page}</strong> of{" "}
              <strong className="text-[#0F172A]">{pageCount}</strong>
            </span>
            <button
              type="button"
              disabled={page >= pageCount}
              onClick={() => pushFilters({ page: page + 1 })}
              className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#0F172A] disabled:opacity-45"
            >
              Next
            </button>
          </div>
        ) : null}
      </main>
    </div>
  );
}
