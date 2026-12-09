"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CalendarX2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
  Sunset,
  User as UserIcon,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { formatPaise } from "@/lib/money";
import { localDateParts } from "@/lib/time";
import { generateUniqueId } from "@/lib/id";
import { GlowModal, SuccessDialog } from "@/components/glow/glow-ui";

type Service = {
  id: string;
  name: string;
  priceMinor: number;
  durationMin: number;
  mode: string;
  description: string;
  stylistId: string | null;
};

type Stylist = {
  id: string;
  name: string;
  specialization: string;
};

type SlotItem = {
  start: string;
  end: string;
  stylistId: string | null;
  stylistName: string;
};

const PERIOD_META = [
  { key: "Morning", label: "Morning", icon: Sun },
  { key: "Afternoon", label: "Afternoon", icon: Sunset },
  { key: "Evening", label: "Evening", icon: Moon },
] as const;

const WINDOW_SIZE = 5;

function istDateKey(date: Date): string {
  const parts = localDateParts(date);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function periodOf(date: Date): "Morning" | "Afternoon" | "Evening" {
  const minute = localDateParts(date).minute;
  if (minute < 12 * 60) return "Morning";
  if (minute < 17 * 60) return "Afternoon";
  return "Evening";
}

function formatTimeShort(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function formatDateFull(isoKey: string): string {
  const [y, m, d] = isoKey.split("-").map(Number);
  if (!y || !m || !d) return isoKey;
  const dt = new Date(Date.UTC(y, m - 1, d, 6, 0, 0));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(dt);
}

function buildUpcomingDays(count = 21) {
  const now = new Date();
  const todayKey = istDateKey(now);
  const [y, m, d] = todayKey.split("-").map(Number);
  const baseUtc = Date.UTC(y, m - 1, d, 6, 0, 0);
  const days: { key: string; dayName: string; dateNum: string; monthName: string }[] = [];
  for (let i = 0; i < count; i++) {
    const dt = new Date(baseUtc + i * 86_400_000);
    const key = istDateKey(dt);
    const dayName = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" }).format(dt);
    const dateNum = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit" }).format(dt);
    const monthName = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", month: "short" }).format(dt);
    days.push({ key, dayName, dateNum, monthName });
  }
  return days;
}

function modeLabel(mode: string): string {
  return mode === "AT_HOME" ? "At-Home Service" : "In-Salon Service";
}

export function GlowPackageBuyButton({
  packageId,
  label = "Book Appointment",
  className = "",
}: {
  packageId: string;
  label?: string;
  className?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          if (pending) return;
          setPending(true);
          setError("");
          try {
            const result = await api<{ paymentOrder?: { id: string } | null }>("/api/glow/packages/purchase", {
              method: "POST",
              headers: { "idempotency-key": generateUniqueId() },
              body: JSON.stringify({ packageId }),
            });
            router.push(result.paymentOrder?.id ? `/payments/checkout?orderId=${result.paymentOrder.id}` : "/user/bookings");
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not book package.";
            if (msg.includes("Sign in to continue") || msg.includes("UNAUTHENTICATED")) {
              const currentPath = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/user/salons";
              router.push(`/login?next=${encodeURIComponent(currentPath)}`);
              return;
            }
            setError(msg);
            setPending(false);
          }
        }}
        className={
          className ||
          "inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#f43f5e] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#e11d48] disabled:opacity-60"
        }
      >
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        {pending ? "Processing…" : label}
      </button>
      {error ? <p className="text-[11px] font-semibold text-[#dc2626]">{error}</p> : null}
    </div>
  );
}

export function GlowBooker({
  salonId,
  salonName,
  initialServiceId,
  initialOfferId,
  services,
  stylists,
  offers = [],
}: {
  salonId: string;
  salonName?: string;
  initialServiceId?: string;
  initialOfferId?: string;
  services: Service[];
  stylists: Stylist[];
  offers?: Array<{ id: string; title: string; percentOff: number; discountKind: string; discountMinor: number }>;
}) {
  const router = useRouter();

  const resolvedInitialService =
    (initialServiceId && services.find((s) => s.id === initialServiceId)) || services[0];

  const availableModes = useMemo(
    () => Array.from(new Set(services.map((s) => s.mode || "IN_SALON"))),
    [services],
  );
  const [modeFilter, setModeFilter] = useState<string>(
    resolvedInitialService?.mode || availableModes[0] || "IN_SALON",
  );

  const filteredServices = useMemo(() => {
    if (availableModes.length <= 1) return services;
    const matched = services.filter((s) => (s.mode || "IN_SALON") === modeFilter);
    return matched.length ? matched : services;
  }, [services, availableModes.length, modeFilter]);

  const [serviceId, setServiceId] = useState(resolvedInitialService?.id || "");
  const [stylistId, setStylistId] = useState("ANY");

  const upcomingDays = useMemo(() => buildUpcomingDays(21), []);
  const todayKey = upcomingDays[0]?.key || "";
  const maxDateKey = upcomingDays[upcomingDays.length - 1]?.key || "";

  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [windowStart, setWindowStart] = useState(0);
  const [overviewSlots, setOverviewSlots] = useState<SlotItem[]>([]);
  const [daySlots, setDaySlots] = useState<SlotItem[]>([]);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [loadingDay, setLoadingDay] = useState(false);
  const [selectedStart, setSelectedStart] = useState<string>("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [paymentModal, setPaymentModal] = useState<{ orderId: string; amountMinor: number } | null>(null);
  const [payingNow, setPayingNow] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  const service = useMemo(
    () => services.find((item) => item.id === serviceId) || filteredServices[0] || services[0],
    [services, filteredServices, serviceId],
  );

  useEffect(() => {
    if (!filteredServices.some((s) => s.id === serviceId)) {
      setServiceId(filteredServices[0]?.id || "");
    }
  }, [filteredServices, serviceId]);

  const effectiveStylistParam = useMemo(() => {
    if (stylistId !== "ANY") return stylistId;
    if (service?.stylistId) return service.stylistId;
    return "ANY";
  }, [stylistId, service?.stylistId]);

  const availableDateSet = useMemo(() => {
    const set = new Set<string>();
    const nowMs = Date.now();
    for (const s of overviewSlots) {
      if (new Date(s.start).getTime() > nowMs) {
        set.add(istDateKey(new Date(s.start)));
      }
    }
    return set;
  }, [overviewSlots]);

  const ensureDateInWindow = useCallback(
    (dateKey: string) => {
      const idx = upcomingDays.findIndex((d) => d.key === dateKey);
      if (idx === -1) return;
      setWindowStart((prev) => {
        if (idx >= prev && idx < prev + 4) return prev;
        return Math.max(0, Math.min(idx, upcomingDays.length - WINDOW_SIZE));
      });
    },
    [upcomingDays],
  );

  const fetchDaySlots = useCallback(
    async (targetDate: string, targetServiceId: string, targetStylistId: string) => {
      if (!targetServiceId || !targetDate) {
        setDaySlots([]);
        return;
      }
      setLoadingDay(true);
      setError("");
      try {
        const rows = await api<SlotItem[]>(
          `/api/glow/salons/${salonId}/slots?serviceId=${encodeURIComponent(targetServiceId)}&stylistId=${encodeURIComponent(targetStylistId)}&date=${encodeURIComponent(targetDate)}`,
        );
        const nowMs = Date.now();
        setDaySlots(rows.filter((r) => new Date(r.start).getTime() > nowMs));
      } catch (err) {
        setDaySlots([]);
        setError(err instanceof Error ? err.message : "Could not load time slots.");
      } finally {
        setLoadingDay(false);
      }
    },
    [salonId],
  );

  const fetchOverview = useCallback(async () => {
    if (!service?.id) return;
    setLoadingOverview(true);
    setError("");
    setSelectedStart("");
    try {
      const rows = await api<SlotItem[]>(
        `/api/glow/salons/${salonId}/slots?serviceId=${encodeURIComponent(service.id)}&stylistId=${encodeURIComponent(effectiveStylistParam)}`,
      );
      const nowMs = Date.now();
      const valid = rows.filter((r) => new Date(r.start).getTime() > nowMs);
      setOverviewSlots(valid);

      const firstOpenDate = valid[0] ? istDateKey(new Date(valid[0].start)) : todayKey;
      const nextDate =
        selectedDate && valid.some((r) => istDateKey(new Date(r.start)) === selectedDate)
          ? selectedDate
          : firstOpenDate;

      setSelectedDate(nextDate);
      ensureDateInWindow(nextDate);
      await fetchDaySlots(nextDate, service.id, effectiveStylistParam);
    } catch (err) {
      setOverviewSlots([]);
      setDaySlots([]);
      setError(err instanceof Error ? err.message : "Could not load availability.");
    } finally {
      setLoadingOverview(false);
    }
  }, [salonId, service?.id, effectiveStylistParam, todayKey, selectedDate, ensureDateInWindow, fetchDaySlots]);

  useEffect(() => {
    void fetchOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [service?.id, effectiveStylistParam]);

  function handleSelectDate(dateKey: string) {
    if (!dateKey || dateKey < todayKey) return;
    setSelectedDate(dateKey);
    ensureDateInWindow(dateKey);
    setSelectedStart("");
    void fetchDaySlots(dateKey, service?.id || "", effectiveStylistParam);
  }

  function shiftWindow(direction: -1 | 1) {
    setWindowStart((prev) => Math.max(0, Math.min(prev + direction * 3, upcomingDays.length - WINDOW_SIZE)));
  }

  const visibleDays = useMemo(
    () => upcomingDays.slice(windowStart, windowStart + WINDOW_SIZE),
    [upcomingDays, windowStart],
  );

  const uniqueDaySlots = useMemo(() => {
    const seen = new Set<string>();
    const out: SlotItem[] = [];
    for (const s of daySlots) {
      const k = stylistId === "ANY" ? s.start : `${s.start}:${s.stylistId || ""}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(s);
    }
    return out;
  }, [daySlots, stylistId]);

  const groupedByPeriod = useMemo(() => {
    const map: Record<"Morning" | "Afternoon" | "Evening", SlotItem[]> = {
      Morning: [],
      Afternoon: [],
      Evening: [],
    };
    for (const slot of uniqueDaySlots) {
      map[periodOf(new Date(slot.start))].push(slot);
    }
    return map;
  }, [uniqueDaySlots]);

  const chosen = useMemo(
    () => uniqueDaySlots.find((slot) => slot.start === selectedStart) || null,
    [uniqueDaySlots, selectedStart],
  );

  const selectedStylistObj = useMemo(
    () => stylists.find((s) => s.id === stylistId) || null,
    [stylists, stylistId],
  );

  const isLoading = loadingOverview || loadingDay;

  const activeOffer = useMemo(() => {
    if (!offers.length) return null;
    if (initialOfferId) {
      const matched = offers.find((o) => o.id === initialOfferId);
      if (matched) return matched;
    }
    return offers[0] || null;
  }, [offers, initialOfferId]);

  const discountMinor = useMemo(() => {
    if (!service || !activeOffer) return 0;
    if (activeOffer.discountKind === "FIXED") return Math.min(service.priceMinor, activeOffer.discountMinor);
    return Math.floor((service.priceMinor * Math.min(80, Math.max(0, activeOffer.percentOff))) / 100);
  }, [service, activeOffer]);

  const payableMinor = service ? Math.max(0, service.priceMinor - discountMinor) : 0;

  return (
    <div className="box-border w-full min-w-0 max-w-full rounded-3xl border border-[#FECDD3] bg-white p-4 shadow-sm sm:p-5">
      {/* 1. Heading */}
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-[#E11D48]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-black text-[#0F172A]">Book an Appointment</h2>
            <p className="text-[11px] text-[#64748B]">Select service, date &amp; time slot</p>
          </div>
        </div>
        {service ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-bold text-[#0F172A]">
            <Clock className="h-3 w-3 text-[#F43F5E]" />
            {service.durationMin} min
          </span>
        ) : null}
      </div>

      <div className="mt-4 min-w-0 space-y-3.5">
        {/* 2. Service Selection */}
        <label className="block min-w-0 text-xs font-bold text-[#0F172A]">
          Beauty Service
          <select
            className="mt-1.5 w-full min-w-0 max-w-full truncate rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm font-medium text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            value={service?.id || ""}
            onChange={(event) => {
              setServiceId(event.target.value);
              setSelectedStart("");
            }}
          >
            {filteredServices.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.durationMin}m · {formatPaise(item.priceMinor)}
              </option>
            ))}
          </select>
        </label>

        {/* 3. Stylist Selection */}
        {stylists.length > 0 ? (
          <label className="block min-w-0 text-xs font-bold text-[#0F172A]">
            Preferred Stylist
            <select
              className="mt-1.5 w-full min-w-0 max-w-full truncate rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm font-medium text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
              value={stylistId}
              onChange={(event) => {
                setStylistId(event.target.value);
                setSelectedStart("");
              }}
            >
              <option value="ANY">Any available stylist</option>
              {stylists.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.specialization}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {/* 4. Service Mode */}
        {availableModes.length > 1 ? (
          <div className="min-w-0">
            <p className="mb-1.5 text-xs font-bold text-[#0F172A]">Service Mode</p>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Service mode">
              {availableModes.map((m) => {
                const active = modeFilter === m;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setModeFilter(m);
                      setSelectedStart("");
                    }}
                    className={`min-h-10 rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                      active
                        ? "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]"
                        : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#FECDD3] hover:bg-[#FFF1F2]/50"
                    }`}
                  >
                    {modeLabel(m)}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* 5. Compact Date Selection (4–5 dates per view) */}
        <div className="min-w-0 border-t border-[#F1F5F9] pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">Select Date</p>
            <div className="flex items-center gap-1.5">
              <label
                title="Pick date from calendar"
                className="relative inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[11px] font-semibold text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
              >
                <Calendar className="h-3.5 w-3.5 text-[#F43F5E]" />
                <span>Calendar</span>
                <input
                  type="date"
                  aria-label="Choose appointment date from calendar"
                  min={todayKey}
                  max={maxDateKey}
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) handleSelectDate(e.target.value);
                  }}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>

              <button
                type="button"
                onClick={() => void fetchOverview()}
                disabled={isLoading}
                aria-label="Refresh availability"
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-[#E11D48] transition hover:bg-[#FFF1F2] disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${isLoading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          <div className="mt-2.5 flex w-full min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftWindow(-1)}
              disabled={isLoading || windowStart <= 0}
              aria-label="Previous dates"
              className="grid h-14 w-7 shrink-0 place-items-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="grid min-w-0 flex-1 grid-cols-4 gap-1.5 sm:grid-cols-5">
              {loadingOverview
                ? Array.from({ length: WINDOW_SIZE }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-14 animate-pulse rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] ${
                        i === 4 ? "hidden sm:block" : ""
                      }`}
                    />
                  ))
                : visibleDays.map((day, idx) => {
                    const isSelected = selectedDate === day.key;
                    const isAvailable = availableDateSet.has(day.key);
                    return (
                      <button
                        key={day.key}
                        type="button"
                        disabled={!isAvailable}
                        aria-pressed={isSelected}
                        aria-label={`${day.dayName} ${day.dateNum} ${day.monthName}${isAvailable ? "" : " (unavailable)"}`}
                        onClick={() => handleSelectDate(day.key)}
                        className={`${
                          idx === 4 ? "hidden sm:flex" : "flex"
                        } min-w-0 h-14 flex-col items-center justify-center rounded-xl border px-1 text-center transition ${
                          isSelected
                            ? "border-[#F43F5E] bg-[#F43F5E] text-white shadow-xs"
                            : isAvailable
                              ? "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
                              : "cursor-not-allowed border-[#E2E8F0] bg-[#F1F5F9] text-[#94A3B8] opacity-60"
                        }`}
                      >
                        <span
                          className={`text-[10px] font-bold uppercase leading-none ${
                            isSelected ? "text-white/90" : "text-[#64748B]"
                          }`}
                        >
                          {day.dayName}
                        </span>
                        <span className="mt-0.5 text-sm font-black leading-none">{day.dateNum}</span>
                        <span
                          className={`mt-0.5 text-[10px] font-semibold leading-none ${
                            isSelected ? "text-white/90" : "text-[#64748B]"
                          }`}
                        >
                          {day.monthName}
                        </span>
                      </button>
                    );
                  })}
            </div>

            <button
              type="button"
              onClick={() => shiftWindow(1)}
              disabled={isLoading || windowStart + WINDOW_SIZE >= upcomingDays.length}
              aria-label="Next dates"
              className="grid h-14 w-7 shrink-0 place-items-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 6. Available Time Slots */}
        <div className="min-w-0 border-t border-[#F1F5F9] pt-3.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
              Available Times · <span className="font-semibold text-[#E11D48]">{formatDateFull(selectedDate)}</span>
            </p>
            {!isLoading && uniqueDaySlots.length > 0 ? (
              <span className="text-[11px] font-semibold text-[#64748B]">{uniqueDaySlots.length} open</span>
            ) : null}
          </div>

          {isLoading ? (
            <div className="space-y-2.5" aria-busy="true" aria-label="Loading available time slots">
              <div className="h-3 w-20 animate-pulse rounded bg-slate-200" />
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="h-10 animate-pulse rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]" />
                ))}
              </div>
            </div>
          ) : uniqueDaySlots.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-center">
              <CalendarX2 className="mx-auto h-5 w-5 text-[#64748B]" />
              <p className="mt-1.5 text-xs font-semibold text-[#0F172A]">
                No appointments available on this date. Please select another date.
              </p>
            </div>
          ) : (
            <div className="max-h-[16.5rem] space-y-3 overflow-y-auto pr-1 [scrollbar-width:thin]">
              {PERIOD_META.map(({ key, label, icon: Icon }) => {
                const items = groupedByPeriod[key];
                if (!items.length) return null;
                return (
                  <div key={key} className="min-w-0">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#64748B]">
                      <Icon className="h-3.5 w-3.5 text-[#F43F5E]" />
                      <span>{label}</span>
                      <span className="text-[11px] font-medium">({items.length})</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
                      {items.map((slot, idx) => {
                        const startDate = new Date(slot.start);
                        const endDate = new Date(slot.end);
                        const active = selectedStart === slot.start;
                        const expired = startDate.getTime() <= Date.now();
                        return (
                          <button
                            key={`${slot.start}-${slot.stylistId || idx}`}
                            type="button"
                            disabled={expired}
                            aria-pressed={active}
                            onClick={() => setSelectedStart(slot.start)}
                            className={`flex min-h-10 min-w-0 items-center justify-center rounded-xl border px-2 py-1.5 text-center text-[11px] font-bold leading-tight tabular-nums transition ${
                              expired
                                ? "cursor-not-allowed border-[#E2E8F0] bg-[#F1F5F9] text-[#94A3B8] opacity-60"
                                : active
                                  ? "border-[#F43F5E] bg-[#F43F5E] text-white shadow-xs"
                                  : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
                            }`}
                          >
                            <span className="truncate">
                              {formatTimeShort(startDate)} – {formatTimeShort(endDate)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 7 & 8. Dynamic Booking Summary & Final Payable Amount */}
        <div className="min-w-0 rounded-2xl border border-[#FECDD3] bg-[#FFF1F2]/55 p-3.5 text-xs">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#E11D48]">Booking Summary</p>

          <dl className="mt-2 space-y-1.5 text-[#0F172A]">
            <div className="flex items-start justify-between gap-2">
              <dt className="shrink-0 text-[#64748B]">Salon</dt>
              <dd className="min-w-0 text-right font-bold [overflow-wrap:anywhere] break-words">
                {salonName || "Glow Space Studio"}
              </dd>
            </div>

            <div className="flex items-start justify-between gap-2">
              <dt className="shrink-0 text-[#64748B]">Service</dt>
              <dd className="min-w-0 text-right font-bold [overflow-wrap:anywhere] break-words">
                {service?.name || "Select a service"}
              </dd>
            </div>

            {stylists.length > 0 ? (
              <div className="flex items-start justify-between gap-2">
                <dt className="inline-flex shrink-0 items-center gap-1 text-[#64748B]">
                  <UserIcon className="h-3 w-3 text-[#F43F5E]" />
                  Stylist
                </dt>
                <dd className="min-w-0 text-right font-semibold [overflow-wrap:anywhere] break-words">
                  {chosen?.stylistName || selectedStylistObj?.name || "Any available stylist"}
                </dd>
              </div>
            ) : null}

            <div className="flex items-start justify-between gap-2">
              <dt className="inline-flex shrink-0 items-center gap-1 text-[#64748B]">
                <MapPin className="h-3 w-3 text-[#F43F5E]" />
                Mode
              </dt>
              <dd className="text-right font-semibold">{service ? modeLabel(service.mode) : "—"}</dd>
            </div>

            <div className="flex items-start justify-between gap-2">
              <dt className="shrink-0 text-[#64748B]">Date</dt>
              <dd className="text-right font-semibold">
                {chosen
                  ? formatDateFull(istDateKey(new Date(chosen.start)))
                  : selectedDate
                    ? formatDateFull(selectedDate)
                    : "Select a date"}
              </dd>
            </div>

            <div className="flex items-start justify-between gap-2">
              <dt className="shrink-0 text-[#64748B]">Time</dt>
              <dd className="text-right font-semibold tabular-nums">
                {chosen
                  ? `${formatTimeShort(new Date(chosen.start))} – ${formatTimeShort(new Date(chosen.end))}`
                  : "Select a time slot"}
              </dd>
            </div>

            <div className="flex items-start justify-between gap-2">
              <dt className="shrink-0 text-[#64748B]">Duration</dt>
              <dd className="text-right font-semibold">{service ? `${service.durationMin} min` : "—"}</dd>
            </div>
          </dl>

          {activeOffer && discountMinor > 0 ? (
            <div className="mt-2 flex items-center justify-between text-xs font-bold text-[#059669]">
              <span>Offer ({activeOffer.title})</span>
              <span>−{formatPaise(discountMinor)}</span>
            </div>
          ) : null}
          <div className="mt-2.5 flex items-center justify-between border-t border-[#FECDD3] pt-2.5 text-sm font-black text-[#0F172A]">
            <span>Total Payable</span>
            <span className="text-[#E11D48]">{service ? formatPaise(payableMinor) : "—"}</span>
          </div>
        </div>

        {error ? (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-[#E11D48]">
            {error}
          </p>
        ) : null}

        {/* 9. Book Appointment Button */}
        <button
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#E11D48] disabled:cursor-not-allowed disabled:opacity-50"
          type="button"
          disabled={!chosen || !service || pending || isLoading}
          onClick={async () => {
            if (!chosen || !service || pending) return;
            setPending(true);
            setError("");
            try {
              const result = await api<{ paymentOrder?: { id: string } | null }>("/api/glow/bookings", {
                method: "POST",
                headers: { "idempotency-key": generateUniqueId() },
                body: JSON.stringify({
                  salonId,
                  serviceId: service.id,
                  stylistId: chosen.stylistId || undefined,
                  offerId: activeOffer?.id || undefined,
                  startsAt: chosen.start,
                }),
              });
              const orderId = result.paymentOrder?.id;
              if (!orderId) {
                setConfirmed(true);
                setPending(false);
                return;
              }
              const order = await api<{ id: string; amountMinor: number; provider: string; providerOrderId?: string | null }>(
                `/api/payments/orders/${orderId}`,
              );
              const razorpayKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
              if (order.provider === "RAZORPAY" && order.providerOrderId && razorpayKey) {
                const loadScript = () =>
                  new Promise<boolean>((resolve) => {
                    if (typeof window !== "undefined" && (window as unknown as { Razorpay?: unknown }).Razorpay) {
                      resolve(true);
                      return;
                    }
                    const script = document.createElement("script");
                    script.src = "https://checkout.razorpay.com/v1/checkout.js";
                    script.onload = () => resolve(true);
                    script.onerror = () => resolve(false);
                    document.body.appendChild(script);
                  });
                const ok = await loadScript();
                if (ok && (window as unknown as { Razorpay?: new (opts: Record<string, unknown>) => { open: () => void } }).Razorpay) {
                  const Rzp = (window as unknown as { Razorpay: new (opts: Record<string, unknown>) => { open: () => void } }).Razorpay;
                  const rzp = new Rzp({
                    key: razorpayKey,
                    amount: order.amountMinor,
                    currency: "INR",
                    name: "Fight D Fear · Glow Space",
                    description: service.name,
                    order_id: order.providerOrderId,
                    handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
                      await api("/api/payments/razorpay/verify", {
                        method: "POST",
                        body: JSON.stringify({
                          orderId: order.id,
                          razorpayOrderId: resp.razorpay_order_id,
                          razorpayPaymentId: resp.razorpay_payment_id,
                          razorpaySignature: resp.razorpay_signature,
                        }),
                      });
                      setConfirmed(true);
                      setPending(false);
                    },
                    modal: {
                      ondismiss: () => {
                        setPending(false);
                        setError("Payment was cancelled. Complete payment to confirm your booking.");
                      },
                    },
                    theme: { color: "#F43F5E" },
                  });
                  rzp.open();
                  return;
                }
              }
              setPaymentError("");
              setPaymentModal({ orderId: order.id, amountMinor: order.amountMinor });
              setPending(false);
            } catch (err) {
              const msg = err instanceof Error ? err.message : "The appointment could not be reserved.";
              if (msg.includes("Sign in to continue") || msg.includes("UNAUTHENTICATED")) {
                const currentPath = typeof window !== "undefined" ? window.location.pathname : "/user/salons";
                router.push(`/login?next=${encodeURIComponent(currentPath)}`);
                return;
              }
              setError(msg);
              setPending(false);
              void fetchOverview();
            }
          }}
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {pending ? "Reserving…" : "Book Appointment"}
        </button>
      </div>

      <GlowModal
        open={Boolean(paymentModal)}
        title="Razorpay Payment"
        subtitle="Complete payment to confirm your Glow Space appointment."
        onClose={() => {
          if (payingNow) return;
          setPaymentModal(null);
          setError("Payment not completed. Your booking is not confirmed yet.");
        }}
      >
        {paymentModal ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/60 p-4 text-xs">
              <p className="font-bold text-[#0f172a]">{service?.name || "Glow Space Appointment"}</p>
              <p className="mt-1 text-[#64748b]">{salonName || "Glow Space Studio"}</p>
              <div className="mt-3 flex items-center justify-between border-t border-[#fecdd3] pt-2.5 text-sm font-black text-[#0f172a]">
                <span>Amount Payable</span>
                <span className="text-[#e11d48]">{formatPaise(paymentModal.amountMinor)}</span>
              </div>
            </div>
            {paymentError ? <p className="text-xs font-semibold text-[#dc2626]">{paymentError}</p> : null}
            <button
              type="button"
              disabled={payingNow}
              onClick={async () => {
                setPayingNow(true);
                setPaymentError("");
                try {
                  await api("/api/payments/sandbox/confirm", {
                    method: "POST",
                    body: JSON.stringify({ orderId: paymentModal.orderId }),
                  });
                  setPaymentModal(null);
                  setConfirmed(true);
                } catch (err) {
                  setPaymentError(err instanceof Error ? err.message : "Payment failed.");
                } finally {
                  setPayingNow(false);
                }
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#e11d48] disabled:opacity-60"
            >
              {payingNow ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {payingNow ? "Confirming Payment…" : `Pay ${formatPaise(paymentModal.amountMinor)} & Confirm Booking`}
            </button>
          </div>
        ) : null}
      </GlowModal>

      <SuccessDialog
        open={confirmed}
        title="Booking Confirmed!"
        action="View My Bookings"
        onAction={() => router.push("/user/bookings")}
        body={<p>Your payment is confirmed and your Glow Space appointment is booked.</p>}
      />
    </div>
  );
}
