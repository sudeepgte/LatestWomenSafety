"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  Activity,
  ArrowRight,
  Baby,
  Bone,
  Brain,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  HeartPulse,
  Languages,
  Leaf,
  Loader2,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
  Smile,
  Sparkles,
  Star,
  Stethoscope,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import type { DoctorProfessionalData } from "@/lib/doctor-profile";
import {
  DoctorLiveStatusBadge,
  useDoctorsLiveAvailabilityMap,
} from "@/components/doctors/doctor-live-status-badge";
import type { DoctorLiveAvailability } from "@/components/chat/realtime-call-provider";
import { SPECIALIZATION_OPTIONS } from "@/components/forms/doctor-onboarding-form";

export type MarketplaceDoctorItem = {
  id: string;
  userId: string;
  specialization: string;
  qualifications: string;
  registrationNumber: string;
  experienceYears: number;
  clinicName: string;
  clinicAddress: string;
  city: string;
  bio: string;
  feeInPersonMinor: number;
  feeOnlineMinor: number;
  modes: string;
  professionalData: unknown;
  nextAvailableSlot: string | null;
  user: {
    id: string;
    name: string;
    isDemo: boolean;
    reviewsReceived: Array<{ rating: number }>;
  };
};

export type DoctorsMarketplaceProps = {
  items: MarketplaceDoctorItem[];
  total: number;
  pageCount: number;
  currentPage: number;
  totalEligibleDoctors: number;
  specializationCounts: Record<string, number>;
  initialAvailabilityMap?: Record<string, DoctorLiveAvailability>;
  initialFilters: {
    q: string;
    city: string;
    specialization: string;
    mode: string;
    feeMax: string;
    experienceMin: string;
    language: string;
    available: string;
    sort?: string;
  };
};

const SPEC_ICONS: Record<string, LucideIcon> = {
  "General Medicine": Stethoscope,
  Gynecology: HeartPulse,
  "Obstetrics & Gynecology": HeartPulse,
  Dermatology: Smile,
  Pediatrics: Baby,
  Psychiatry: Brain,
  "Clinical Psychology": Brain,
  Cardiology: HeartPulse,
  Endocrinology: Activity,
  Dentistry: Smile,
  "Nutrition & Dietetics": Leaf,
  Physiotherapy: Activity,
  Orthopedics: Bone,
  Ophthalmology: Eye,
  ENT: Stethoscope,
  Oncology: ShieldCheck,
};

function initials(name: string): string {
  return name
    .replace(/^dr\.?\s*/i, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function getEnabledModesWithFees(doctor: MarketplaceDoctorItem): Array<{
  id: "IN_PERSON" | "VIDEO" | "CHAT";
  label: string;
  amountMinor: number;
  icon: LucideIcon;
}> {
  const pd = doctor.professionalData as DoctorProfessionalData | null;
  const rawModes =
    Array.isArray(pd?.consultation?.selectedModes) && pd.consultation.selectedModes.length > 0
      ? pd.consultation.selectedModes
      : doctor.modes === "ONLINE"
        ? ["VIDEO"]
        : doctor.modes === "IN_PERSON"
          ? ["IN_PERSON"]
          : ["IN_PERSON", "VIDEO"];

  const result: Array<{
    id: "IN_PERSON" | "VIDEO" | "CHAT";
    label: string;
    amountMinor: number;
    icon: LucideIcon;
  }> = [];

  if (rawModes.includes("IN_PERSON")) {
    result.push({
      id: "IN_PERSON",
      label: "In-Person Consultation",
      amountMinor: doctor.feeInPersonMinor,
      icon: Building2,
    });
  }
  if (rawModes.includes("VIDEO")) {
    result.push({
      id: "VIDEO",
      label: "Video Consultation",
      amountMinor: doctor.feeOnlineMinor,
      icon: Video,
    });
  }
  if (rawModes.includes("CHAT")) {
    const chatMinor =
      pd?.consultation?.feeChat !== undefined && pd.consultation.feeChat !== ""
        ? Math.round(Number(pd.consultation.feeChat) * 100)
        : 0;
    result.push({
      id: "CHAT",
      label: "Chat Consultation",
      amountMinor: Number.isFinite(chatMinor) && chatMinor >= 0 ? chatMinor : 0,
      icon: MessageSquare,
    });
  }
  return result;
}

function formatNextSlot(iso: string | null): string {
  if (!iso) return "No available slots currently";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "No available slots currently";
  const nowKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const slotKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(dt);
  const timeStr = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  }).format(dt);
  if (slotKey === nowKey) return `Available today, ${timeStr}`;
  const dayStr = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(dt);
  return `Next available: ${dayStr}, ${timeStr}`;
}

export function DoctorsMarketplaceView({
  items,
  total,
  pageCount,
  currentPage,
  totalEligibleDoctors,
  specializationCounts,
  initialAvailabilityMap,
  initialFilters,
}: DoctorsMarketplaceProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const liveAvailabilityMap = useDoctorsLiveAvailabilityMap(
    items.map((item) => item.userId),
    initialAvailabilityMap,
  );

  const [q, setQ] = useState(initialFilters.q);
  const [city, setCity] = useState(initialFilters.city);
  const [specialization, setSpecialization] = useState(initialFilters.specialization);
  const [mode, setMode] = useState(initialFilters.mode);
  const [feeMax, setFeeMax] = useState(initialFilters.feeMax);
  const [experienceMin, setExperienceMin] = useState(initialFilters.experienceMin);
  const [language, setLanguage] = useState(initialFilters.language);
  const [availableOnly, setAvailableOnly] = useState(initialFilters.available === "1");
  const [showAllSpecs, setShowAllSpecs] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  function pushParams(overrides: Partial<typeof initialFilters> & { page?: string | null }) {
    const merged: Record<string, string | null | undefined> = {
      q,
      city,
      specialization,
      mode,
      feeMax,
      experienceMin,
      language,
      available: availableOnly ? "1" : "",
      ...overrides,
    };
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) {
      if (v) {
        sp.set(k, v);
      }
    }
    if (!("page" in overrides)) sp.delete("page");
    const qs = sp.toString();
    startTransition(() => {
      router.push(qs ? `/doctors?${qs}` : "/doctors");
    });
  }

  function handleResetAll() {
    setQ("");
    setCity("");
    setSpecialization("");
    setMode("");
    setFeeMax("");
    setExperienceMin("");
    setLanguage("");
    setAvailableOnly(false);
    setMobileFilterOpen(false);
    startTransition(() => {
      router.push("/doctors");
    });
  }

  function scrollToResults() {
    if (typeof window === "undefined") return;
    const el = document.getElementById("doctor-results");
    if (el) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    }
  }

  const activeChips = useMemo(() => {
    const chips: Array<{ key: keyof typeof initialFilters; label: string }> = [];
    if (initialFilters.q) chips.push({ key: "q", label: `Search: ${initialFilters.q}` });
    if (initialFilters.city) chips.push({ key: "city", label: `City: ${initialFilters.city}` });
    if (initialFilters.specialization)
      chips.push({ key: "specialization", label: initialFilters.specialization });
    if (initialFilters.mode) {
      const mLabel =
        initialFilters.mode === "IN_PERSON"
          ? "In-Person"
          : initialFilters.mode === "VIDEO"
            ? "Video"
            : initialFilters.mode === "CHAT"
              ? "Chat"
              : "Online";
      chips.push({ key: "mode", label: `Mode: ${mLabel}` });
    }
    if (initialFilters.feeMax) chips.push({ key: "feeMax", label: `Max ₹${initialFilters.feeMax}` });
    if (initialFilters.experienceMin)
      chips.push({ key: "experienceMin", label: `${initialFilters.experienceMin}+ yrs exp` });
    if (initialFilters.language)
      chips.push({ key: "language", label: `Language: ${initialFilters.language}` });
    if (initialFilters.available === "1")
      chips.push({ key: "available", label: "Has open slots" });
    return chips;
  }, [initialFilters]);

  const visibleSpecs = showAllSpecs ? SPECIALIZATION_OPTIONS : SPECIALIZATION_OPTIONS.slice(0, 8);

  const filterFormContent = (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-[var(--primary-button)]" />
          <h2 className="text-sm font-bold text-[var(--navy)]">Filter Doctors</h2>
          {activeChips.length > 0 ? (
            <span className="rounded-full bg-[var(--rose-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--primary-button)]">
              {activeChips.length}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={handleResetAll}
          className="text-xs font-semibold text-[var(--primary-button)] hover:underline"
        >
          Reset
        </button>
      </div>

      <div className="space-y-3.5 text-xs">
        <div>
          <label htmlFor="filter-city" className="block font-bold uppercase tracking-wider text-[var(--navy)]">
            City / Locality
          </label>
          <input
            id="filter-city"
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="e.g. Mumbai, Bengaluru"
            className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-[var(--navy)] outline-none focus:border-[var(--primary-button)]"
          />
        </div>

        <div>
          <label htmlFor="filter-spec" className="block font-bold uppercase tracking-wider text-[var(--navy)]">
            Specialization
          </label>
          <select
            id="filter-spec"
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-[var(--navy)] outline-none focus:border-[var(--primary-button)]"
          >
            <option value="">All Specializations</option>
            {SPECIALIZATION_OPTIONS.map((spec) => (
              <option key={spec} value={spec}>
                {spec}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-mode" className="block font-bold uppercase tracking-wider text-[var(--navy)]">
            Consultation Mode
          </label>
          <select
            id="filter-mode"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-[var(--navy)] outline-none focus:border-[var(--primary-button)]"
          >
            <option value="">All Modes</option>
            <option value="IN_PERSON">In-Person Consultation</option>
            <option value="VIDEO">Video Consultation</option>
            <option value="CHAT">Chat Consultation</option>
          </select>
        </div>

        <div>
          <label htmlFor="filter-fee" className="block font-bold uppercase tracking-wider text-[var(--navy)]">
            Maximum Fee (₹)
          </label>
          <input
            id="filter-fee"
            type="text"
            inputMode="numeric"
            value={feeMax}
            onChange={(e) => setFeeMax(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="e.g. 1000"
            className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-[var(--navy)] outline-none focus:border-[var(--primary-button)]"
          />
        </div>

        <div>
          <label htmlFor="filter-exp" className="block font-bold uppercase tracking-wider text-[var(--navy)]">
            Minimum Experience
          </label>
          <select
            id="filter-exp"
            value={experienceMin}
            onChange={(e) => setExperienceMin(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-[var(--navy)] outline-none focus:border-[var(--primary-button)]"
          >
            <option value="">Any Experience</option>
            <option value="3">3+ Years</option>
            <option value="5">5+ Years</option>
            <option value="10">10+ Years</option>
            <option value="15">15+ Years</option>
          </select>
        </div>

        <div>
          <label htmlFor="filter-lang" className="block font-bold uppercase tracking-wider text-[var(--navy)]">
            Language Spoken
          </label>
          <input
            id="filter-lang"
            type="text"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            placeholder="e.g. English, Hindi, Kannada"
            className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-[var(--navy)] outline-none focus:border-[var(--primary-button)]"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-[#f8fafc] px-3 py-2.5 font-semibold text-[var(--navy)]">
          <input
            type="checkbox"
            checked={availableOnly}
            onChange={(e) => setAvailableOnly(e.target.checked)}
            className="accent-[var(--primary-button)]"
          />
          <span>Available slots only</span>
        </label>
      </div>

      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          setMobileFilterOpen(false);
          pushParams({});
          scrollToResults();
        }}
        className="bg-brand w-full justify-center text-xs font-bold"
      >
        {isPending ? "Applying…" : "Apply Filters"}
      </button>
    </div>
  );

  return (
    <div className="min-w-0 max-w-full bg-[#f8fafc] pb-14">
      {/* 1. SIGNATURE HEALTHCARE HERO */}
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-white via-white to-[#FFF1F2]/40 px-4 py-10 md:px-8 lg:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#FFE4E6]/60 blur-3xl"
        />
        <div className="mx-auto max-w-[1440px]">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            {/* Left Side: Typography, Search & Trust */}
            <div className="min-w-0 lg:col-span-7 xl:col-span-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3.5 py-1 text-xs font-bold text-[var(--primary-button)]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Healthcare That Understands You</span>
              </div>

              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[var(--navy)] sm:text-4xl lg:text-5xl lg:leading-[1.12]">
                Your Health. Your Choice.{" "}
                <span className="text-[var(--primary-button)]">Your Trusted Doctor.</span>
              </h1>

              <p className="mt-3.5 max-w-2xl text-sm leading-relaxed text-[var(--text-gray)] sm:text-base">
                Connect with approved women doctors across multiple medical specializations. Discover consultation options, transparent fees and convenient appointment scheduling.
              </p>

              {/* Unified Healthcare Search Component */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  pushParams({});
                  scrollToResults();
                }}
                className="mt-6 rounded-2xl border border-line bg-white p-2 shadow-sm"
              >
                <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr_auto]">
                  <div className="relative flex min-w-0 items-center">
                    <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted" />
                    <input
                      type="text"
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      aria-label="Search doctor name, clinic, or specialization"
                      placeholder="Doctor name, clinic, or specialization…"
                      className="w-full rounded-xl border-0 bg-transparent py-2.5 pl-10 pr-8 text-sm text-[var(--navy)] outline-none placeholder:text-muted"
                    />
                    {q ? (
                      <button
                        type="button"
                        aria-label="Clear search query"
                        onClick={() => setQ("")}
                        className="absolute right-2 rounded p-1 text-muted hover:text-[var(--navy)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>

                  <div className="relative flex min-w-0 items-center border-t border-line sm:border-t-0 sm:border-l">
                    <MapPin className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted" />
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      aria-label="City or locality"
                      placeholder="City or locality"
                      className="w-full rounded-xl border-0 bg-transparent py-2.5 pl-10 pr-8 text-sm text-[var(--navy)] outline-none placeholder:text-muted"
                    />
                    {city ? (
                      <button
                        type="button"
                        aria-label="Clear city"
                        onClick={() => setCity("")}
                        className="absolute right-2 rounded p-1 text-muted hover:text-[var(--navy)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>

                  <button
                    type="submit"
                    disabled={isPending}
                    className="bg-brand inline-flex min-h-[42px] items-center justify-center gap-2 px-6 text-xs font-bold shadow-xs"
                  >
                    {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                    <span>Search</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Right Side: Original Animated Healthcare SVG Composition */}
            <div className="hidden lg:col-span-5 lg:flex xl:col-span-4 justify-center">
              <div className="relative flex h-72 w-full max-w-sm items-center justify-center rounded-3xl border border-[var(--rose-border)] bg-gradient-to-br from-[#FFF1F2] via-white to-[#FFE4E6]/50 p-6 shadow-xs">
                <svg
                  viewBox="0 0 320 240"
                  className="h-full w-full"
                  fill="none"
                  aria-hidden="true"
                >
                  {/* Orbital Rings */}
                  <circle cx="160" cy="120" r="88" stroke="#FECDD3" strokeWidth="1.5" strokeDasharray="6 6" />
                  <circle cx="160" cy="120" r="62" stroke="#FFE4E6" strokeWidth="2" />

                  {/* Central Medical Shield / Cross */}
                  <rect x="132" y="92" width="56" height="56" rx="16" fill="#FFFFFF" stroke="#FECDD3" strokeWidth="2" />
                  <path
                    d="M160 105 V135 M145 120 H175"
                    stroke="#F43F5E"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />

                  {/* Subtle ECG Heartbeat Line */}
                  <path
                    d="M28 188 H88 L98 188 L106 168 L115 206 L124 160 L133 198 L141 188 H292"
                    stroke="#F43F5E"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-pulse motion-reduce:animate-none"
                  />

                  {/* Accent Nodes */}
                  <circle cx="88" cy="64" r="14" fill="#FFF1F2" stroke="#FECDD3" strokeWidth="1.5" />
                  <circle cx="88" cy="64" r="5" fill="#F43F5E" />
                  <circle cx="238" cy="72" r="12" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
                  <circle cx="238" cy="72" r="4" fill="#0F172A" />
                </svg>

                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between rounded-xl border border-line bg-white/95 px-3.5 py-2 text-xs shadow-xs backdrop-blur-xs">
                  <span className="font-bold text-[var(--navy)]">
                    {totalEligibleDoctors} Approved {totalEligibleDoctors === 1 ? "Doctor" : "Doctors"}
                  </span>
                  <Link
                    href="/doctors/register"
                    className="font-bold text-[var(--primary-button)] hover:underline"
                  >
                    Join as Doctor →
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* 2. INTERACTIVE SPECIALIZATION DISCOVERY TILES */}
          <div className="mt-8 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--navy)]">
                Browse by Medical Specialization
              </h2>
              <button
                type="button"
                onClick={() => setShowAllSpecs((v) => !v)}
                className="text-xs font-bold text-[var(--primary-button)] hover:underline"
              >
                {showAllSpecs ? "Show Fewer Specializations" : "View All Specializations"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
              {visibleSpecs.map((spec) => {
                const Icon = SPEC_ICONS[spec] || Stethoscope;
                const isSelected = specialization.toLowerCase() === spec.toLowerCase();
                const count = specializationCounts[spec] || 0;
                return (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => {
                      const nextSpec = isSelected ? "" : spec;
                      setSpecialization(nextSpec);
                      pushParams({ specialization: nextSpec });
                      scrollToResults();
                    }}
                    className={`group flex flex-col items-start gap-2 rounded-2xl border p-3 text-left transition ${
                      isSelected
                        ? "border-[var(--primary-button)] bg-[var(--rose-soft)] shadow-xs"
                        : "border-line bg-white hover:border-[var(--rose-border)] hover:-translate-y-0.5"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl transition ${
                          isSelected
                            ? "bg-[var(--primary-button)] text-white"
                            : "bg-[var(--rose-soft)] text-[var(--primary-button)]"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      {count > 0 ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[var(--navy)]">
                          {count}
                        </span>
                      ) : null}
                    </div>
                    <span
                      className={`line-clamp-2 text-xs font-bold leading-snug ${
                        isSelected ? "text-[var(--primary-button)]" : "text-[var(--navy)]"
                      }`}
                    >
                      {spec}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3. MAIN RESULTS WORKSPACE */}
      <section id="doctor-results" className="mx-auto max-w-[1440px] px-4 pt-8 md:px-8">
        <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          {/* Desktop Sticky Filter Sidebar */}
          <aside className="hidden lg:sticky lg:top-24 lg:block">
            <div className="surface p-5 shadow-xs">{filterFormContent}</div>
          </aside>

          {/* Mobile Filter Trigger */}
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="surface flex w-full items-center justify-between px-4 py-3 text-sm font-bold text-[var(--navy)]"
            >
              <span className="inline-flex items-center gap-2">
                <Filter className="h-4 w-4 text-[var(--primary-button)]" />
                <span>Filter Doctors</span>
              </span>
              {activeChips.length > 0 ? (
                <span className="rounded-full bg-[var(--rose-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--primary-button)]">
                  {activeChips.length} active
                </span>
              ) : null}
            </button>
          </div>

          {/* Mobile Filter Drawer */}
          {mobileFilterOpen ? (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Filter Doctors"
              className="fixed inset-0 z-50 flex justify-end bg-[#0f172a]/50 backdrop-blur-xs lg:hidden"
              onClick={() => setMobileFilterOpen(false)}
            >
              <div
                className="h-full w-full max-w-sm overflow-y-auto bg-white p-5 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-3 flex justify-end">
                  <button
                    type="button"
                    aria-label="Close filters"
                    onClick={() => setMobileFilterOpen(false)}
                    className="rounded-lg p-1.5 text-muted hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {filterFormContent}
              </div>
            </div>
          ) : null}

          {/* Results Column */}
          <div className="min-w-0 space-y-4">
            {/* Results Header */}
            <div className="surface flex flex-wrap items-center justify-between gap-3 px-5 py-4 shadow-xs">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-[var(--navy)]">
                  {total} Approved {total === 1 ? "Doctor" : "Doctors"}
                  {initialFilters.specialization ? ` in ${initialFilters.specialization}` : ""}
                  {initialFilters.city ? ` · ${initialFilters.city}` : ""}
                </h2>
                <p className="text-xs text-[var(--text-gray)]">
                  Showing verified practitioners matching your criteria
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Verified Specialists</span>
              </span>
            </div>

            {/* Active Filter Chips */}
            {activeChips.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted">Active filters:</span>
                {activeChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => {
                      if (chip.key === "q") setQ("");
                      if (chip.key === "city") setCity("");
                      if (chip.key === "specialization") setSpecialization("");
                      if (chip.key === "mode") setMode("");
                      if (chip.key === "feeMax") setFeeMax("");
                      if (chip.key === "experienceMin") setExperienceMin("");
                      if (chip.key === "language") setLanguage("");
                      if (chip.key === "available") setAvailableOnly(false);
                      pushParams({ [chip.key]: "" });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-semibold text-[var(--primary-button)] hover:bg-[#FFE4E6]"
                  >
                    <span>{chip.label}</span>
                    <X className="h-3 w-3" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="ml-1 text-xs font-bold text-muted hover:text-[var(--navy)] hover:underline"
                >
                  Clear All
                </button>
              </div>
            ) : null}

            {/* Doctor Cards Grid (Adaptive for 1 vs Multiple Doctors) */}
            {isPending ? (
              <div className="grid gap-5 lg:grid-cols-2">
                {[1, 2].map((sk) => (
                  <div key={sk} className="surface h-64 animate-pulse rounded-2xl p-6" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="surface px-6 py-14 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--rose-soft)] text-[var(--primary-button)]">
                  <Stethoscope className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-xl font-bold text-[var(--navy)]">
                  {totalEligibleDoctors === 0
                    ? "No approved doctors are currently listed"
                    : "We couldn't find a matching doctor"}
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-gray)]">
                  {totalEligibleDoctors === 0
                    ? "Verified doctors will appear here once their applications are approved."
                    : "Try clearing active filters, exploring another specialization, or broadening your city search."}
                </p>
                {activeChips.length > 0 ? (
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleResetAll}
                      className="bg-brand text-xs font-bold"
                    >
                      Clear Filters
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSpecialization("");
                        pushParams({ specialization: "" });
                      }}
                      className="btn-secondary text-xs font-semibold"
                    >
                      Explore All Specializations
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className={`grid gap-5 ${items.length === 1 ? "grid-cols-1" : "lg:grid-cols-2"}`}>
                {items.map((doctor) => {
                  const pd = doctor.professionalData as DoctorProfessionalData | null;
                  const avatarId = pd?.personal?.avatarFileId;
                  const coverImage = pd?.gallery?.images?.find((g) => g.cover) || pd?.gallery?.images?.[0];
                  const ratings = doctor.user.reviewsReceived;
                  const avgRating = ratings.length
                    ? ratings.reduce((s, r) => s + r.rating, 0) / ratings.length
                    : null;
                  const enabledFees = getEnabledModesWithFees(doctor);
                  const docLangs = (pd?.personal?.languages || []).filter(Boolean);
                  const isSingle = items.length === 1;

                  return (
                    <article
                      key={doctor.id}
                      className={`surface group flex min-w-0 flex-col justify-between overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:border-[var(--rose-border)] hover:shadow-md ${
                        isSingle ? "p-6 sm:p-7" : "p-5 sm:p-6"
                      }`}
                    >
                      <div className={isSingle ? "grid gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:items-start" : "space-y-4"}>
                        <div className="min-w-0 space-y-4">
                          {/* Doctor Identity */}
                          <div className="flex items-start gap-4">
                            {avatarId ? (
                              <img
                                src={`/api/files/${avatarId}`}
                                alt={doctor.user.name}
                                className="h-16 w-16 shrink-0 rounded-2xl border border-line object-cover shadow-2xs sm:h-20 sm:w-20"
                              />
                            ) : (
                              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[#0F172A] text-lg font-bold text-white shadow-2xs sm:h-20 sm:w-20">
                                {initials(doctor.user.name)}
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-lg font-bold text-[var(--navy)] transition-colors group-hover:text-[var(--primary-button)] [overflow-wrap:anywhere]">
                                  {doctor.user.name}
                                </h3>
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                  <CheckCircle2 className="h-3 w-3" />
                                  <span>Verified</span>
                                </span>
                                <DoctorLiveStatusBadge
                                  liveStatus={liveAvailabilityMap[doctor.userId]}
                                  variant="pill"
                                />
                              </div>
                              <p className="mt-0.5 text-xs font-bold uppercase tracking-wider text-[var(--primary-button)] [overflow-wrap:anywhere]">
                                {doctor.specialization}
                              </p>
                              <p className="mt-1 text-xs text-[var(--text-gray)] [overflow-wrap:anywhere]">
                                {doctor.qualifications}
                              </p>
                            </div>
                          </div>

                          {/* Practice Metadata */}
                          <div className="grid gap-2 rounded-xl border border-line/70 bg-[#f8fafc] p-3 text-xs sm:grid-cols-2">
                            <div className="flex min-w-0 items-center gap-2 text-[var(--text-gray)]">
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-muted" />
                              <span className="truncate">
                                {doctor.clinicName}, {doctor.city}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[var(--text-gray)]">
                              <Clock className="h-3.5 w-3.5 shrink-0 text-muted" />
                              <span>{doctor.experienceYears} Years Experience</span>
                            </div>
                            <div className="flex min-w-0 items-center gap-2 text-[var(--text-gray)]">
                              <Languages className="h-3.5 w-3.5 shrink-0 text-muted" />
                              <span className="truncate">
                                {docLangs.length ? docLangs.slice(0, 3).join(", ") : "Languages not listed"}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 font-semibold text-[var(--navy)]">
                              <Star
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  avgRating !== null ? "fill-amber-400 text-amber-400" : "text-slate-300"
                                }`}
                              />
                              <span>
                                {avgRating === null
                                  ? "No reviews yet."
                                  : `${avgRating.toFixed(1)} (${ratings.length} ${ratings.length === 1 ? "review" : "reviews"})`}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Right/Lower Pricing, Cover Thumbnail & Availability */}
                        <div className="min-w-0 space-y-3">
                          {coverImage ? (
                            <div className="relative h-24 overflow-hidden rounded-xl border border-line bg-slate-100">
                              <img
                                src={`/api/files/${coverImage.fileId}`}
                                alt={`${doctor.clinicName} clinic`}
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute bottom-1.5 left-2 rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-bold text-[var(--navy)]">
                                {doctor.clinicName}
                              </span>
                            </div>
                          ) : null}

                          {/* Enabled Consultation Modes & Fees ONLY */}
                          <div className="space-y-1.5 rounded-xl border border-line bg-white p-3 text-xs">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                              Consultation Options
                            </p>
                            {enabledFees.map((f) => {
                              const ModeIcon = f.icon;
                              return (
                                <div key={f.id} className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-dark)]">
                                    <ModeIcon className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                                    <span>{f.label}</span>
                                  </span>
                                  <span className="font-bold text-[var(--navy)]">
                                    {f.amountMinor === 0 ? "Free Consultation" : formatPaise(f.amountMinor)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-gray)]">
                            <Calendar className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            <span>{formatNextSlot(doctor.nextAvailableSlot)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Card Actions */}
                      <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-line/80 pt-4">
                        <Link
                          href={`/doctors/view/${doctor.userId}`}
                          className="btn-secondary inline-flex min-h-[38px] items-center px-4 text-xs font-semibold"
                        >
                          View Profile
                        </Link>
                        <Link
                          href={`/doctors/view/${doctor.userId}`}
                          className="bg-brand inline-flex min-h-[38px] items-center gap-1.5 px-4 text-xs font-bold"
                        >
                          <span>Book Appointment</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            {pageCount > 1 ? (
              <nav className="mt-6 flex justify-center gap-2" aria-label="Pagination">
                {Array.from({ length: pageCount }, (_, index) => {
                  const pNum = String(index + 1);
                  const active = pNum === String(currentPage);
                  return (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => pushParams({ page: pNum })}
                      className={`grid h-10 w-10 place-items-center rounded-xl border text-xs font-bold transition ${
                        active
                          ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white shadow-xs"
                          : "border-line bg-white text-[var(--navy)] hover:border-[var(--rose-border)]"
                      }`}
                    >
                      {pNum}
                    </button>
                  );
                })}
              </nav>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
