import { notFound } from "next/navigation";
import Link from "next/link";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { RegisterEventButton } from "@/components/forms/register-event-button";
import { EventWishlistButton } from "@/components/women-events/event-wishlist-button";
import { EventGallery } from "@/components/women-events/event-gallery";
import { getEvent } from "@/server/services/event-service";
import { getCurrentUser } from "@/server/auth/session";
import { prisma } from "@/server/database/prisma";
import type { EventHostProfessionalData } from "@/lib/event-host-profile";
import {
  ArrowDown,
  ArrowLeft,
  Backpack,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Globe,
  Hourglass,
  IndianRupee,
  LogIn,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
  Sparkles,
  Tag,
  Ticket,
  UserCheck,
  Users,
} from "lucide-react";

export const dynamic = "force-dynamic";

function formatIstFullDate(date: Date | string) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(date));
}

function formatIstTime(date: Date | string) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  })
    .format(new Date(date))
    .toUpperCase();
}

function formatIstDateTime(date: Date | string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(date));
}

function extractHighlights(
  agendaJson: unknown,
  details: Record<string, unknown>,
  hostPd: EventHostProfessionalData | null,
): string[] {
  const results: string[] = [];

  if (Array.isArray(details.highlights)) {
    for (const item of details.highlights) {
      if (typeof item === "string" && item.trim()) results.push(item.trim());
    }
  }

  if (results.length === 0 && Array.isArray(agendaJson)) {
    for (const item of agendaJson) {
      if (typeof item === "string" && item.trim()) {
        results.push(item.trim());
      } else if (item && typeof item === "object") {
        const title = (item as { title?: unknown; topic?: unknown }).title ?? (item as { topic?: unknown }).topic;
        if (typeof title === "string" && title.trim()) results.push(title.trim());
      }
    }
  }

  if (results.length === 0 && Array.isArray(hostPd?.amenities?.selected)) {
    for (const item of hostPd.amenities.selected) {
      if (typeof item === "string" && item.trim()) results.push(item.trim());
    }
  }

  return Array.from(new Set(results));
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  try {
    const eventId = (await params).id;
    const [event, currentUser] = await Promise.all([getEvent(eventId), getCurrentUser()]);

    const existingReg = currentUser
      ? await prisma.eventRegistration.findFirst({
          where: {
            eventId: event.id,
            memberId: currentUser.id,
            status: { in: ["CONFIRMED", "PENDING_PAYMENT"] },
          },
          select: { id: true, status: true, paymentOrder: { select: { id: true } } },
        })
      : null;

    const minPrice = event.tickets.length
      ? Math.min(...event.tickets.map((t) => t.priceMinor))
      : 0;
    const totalCapacity = event.tickets.reduce((sum, t) => sum + t.capacity, 0);
    const totalSold = event.tickets.reduce((sum, t) => sum + t.soldCount, 0);
    const remaining = Math.max(0, totalCapacity - totalSold);
    const isUnlimited = totalCapacity >= 999999;
    const isSoldOut = !isUnlimited && remaining <= 0;
    const isRegClosed = Date.now() > new Date(event.registrationDeadline).getTime();

    const details = (event.detailsJson as Record<string, unknown> | null) ?? {};
    const hostPd = (event.host?.professionalData as EventHostProfessionalData | null) ?? null;
    const hostPhotoId = hostPd?.visuals?.profilePhotoFileId || undefined;
    const galleryIds = Array.from(new Set((hostPd?.visuals?.galleryFileIds ?? []).filter(Boolean)));
    const boothFeeInr = Number(details.boothFeeInr || 0);

    const cityName =
      details.city === "Other"
        ? typeof details.customCity === "string"
          ? details.customCity.trim()
          : ""
        : typeof details.city === "string"
          ? details.city.trim()
          : "";
    const stateName = typeof details.state === "string" ? details.state.trim() : "";
    const countryName = typeof details.country === "string" ? details.country.trim() : "";
    const streetAddress = typeof details.streetAddress === "string" ? details.streetAddress.trim() : "";
    const pincode = typeof details.pincode === "string" ? details.pincode.trim() : "";
    const contactInfo = typeof details.contactInfo === "string" ? details.contactInfo.trim() : "";
    const ageRestriction = typeof details.ageRestriction === "string" ? details.ageRestriction.trim() : "";
    const whatToBring = typeof details.whatToBring === "string" ? details.whatToBring.trim() : "";
    const participantRequirements =
      typeof details.participantRequirements === "string" ? details.participantRequirements.trim() : "";

    const lat = typeof details.latitude === "number" ? details.latitude : null;
    const lng = typeof details.longitude === "number" ? details.longitude : null;
    const mapsHref =
      lat !== null && lng !== null
        ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
        : typeof details.googleMapsUrl === "string" && details.googleMapsUrl.trim()
          ? details.googleMapsUrl.trim()
          : null;

    const venueDisplay =
      event.mode === "ONLINE"
        ? "Online Video Event"
        : event.venue?.trim() || streetAddress || "Venue TBA";

    const shortLocation =
      event.mode === "ONLINE"
        ? "Online Event"
        : [cityName, stateName].filter(Boolean).join(", ") || venueDisplay;

    const dateLabel = formatIstFullDate(event.startsAt);
    const startTimeLabel = formatIstTime(event.startsAt);
    const endTimeLabel = formatIstTime(event.endsAt);
    const timeRangeLabel = `${startTimeLabel} – ${endTimeLabel}`;
    const deadlineLabel = formatIstDateTime(event.registrationDeadline);

    const availabilityLabel = isRegClosed
      ? "Registration Closed"
      : isSoldOut
        ? "Sold Out"
        : isUnlimited
          ? "Open Registration"
          : `${remaining} spots left`;

    const highlights = extractHighlights(event.agendaJson, details, hostPd);
    const organizerBio = (event.host?.bio || hostPd?.bio?.missionBio || "").trim();
    const organizerType = hostPd?.identity?.organizationType || "Verified Event Organizer";
    const organizerExperience = hostPd?.identity?.yearsOfExperience
      ? `${hostPd.identity.yearsOfExperience} Years`
      : null;

    const detailCards = [
      { label: "Event Date", value: dateLabel, icon: CalendarDays },
      { label: "Start Time", value: startTimeLabel, icon: Clock },
      { label: "End Time", value: endTimeLabel, icon: Clock },
      { label: "Venue", value: venueDisplay, icon: MapPin },
      ...(cityName ? [{ label: "City", value: cityName, icon: Building2 }] : []),
      ...(stateName ? [{ label: "State", value: stateName, icon: Navigation }] : []),
      ...(countryName ? [{ label: "Country", value: countryName, icon: Globe }] : []),
      { label: "Available Spots", value: availabilityLabel, icon: Users },
      {
        label: "Event Price",
        value: minPrice === 0 ? "FREE" : formatPaise(minPrice),
        icon: IndianRupee,
      },
      ...(boothFeeInr > 0
        ? [{ label: "Booth / Stall Fee", value: `₹${boothFeeInr.toLocaleString("en-IN")}`, icon: Ticket }]
        : []),
      ...(contactInfo ? [{ label: "Contact Info", value: contactInfo, icon: Phone }] : []),
      { label: "Event Category", value: event.category, icon: Tag },
    ];

    const hasGuidelines = Boolean(ageRestriction || whatToBring || participantRequirements);
    const hasLocationDetails =
      event.mode !== "ONLINE" && Boolean(venueDisplay || streetAddress || cityName || stateName || pincode || countryName || mapsHref);

    return (
      <div className="min-h-screen overflow-x-hidden bg-[var(--bg-page)] text-[var(--navy)] pb-16">
        {/* Top Breadcrumb Bar */}
        <div className="border-b border-line bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
            <Link
              href="/women-events"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Events
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[var(--rose-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--primary-button)] border border-[var(--rose-border)]">
                {event.category}
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                {event.mode}
              </span>
            </div>
          </div>
        </div>

        {/* Event Hero Section (User Register Blush-Rose & Navy Theme) */}
        <section className="relative overflow-hidden border-b border-[#fecdd3]/80 bg-gradient-to-br from-[#fff1f2] via-white to-[#ffe4e6]/70 py-8 sm:py-12">
          <div className="pointer-events-none -right-24 -top-24 absolute h-80 w-80 rounded-full bg-[#fecdd3]/40 blur-3xl" />
          <div className="pointer-events-none -left-24 -bottom-24 absolute h-72 w-72 rounded-full bg-[#ffe4e6]/60 blur-3xl" />

          <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-[1.05fr_1fr]">
            {/* Left: Cover Image */}
            <div className="min-w-0 overflow-hidden rounded-3xl border border-[#fecdd3]/80 bg-white p-2 shadow-[var(--shadow-card)]">
              {event.coverImage ? (
                <img
                  src={event.coverImage}
                  alt={event.title}
                  className="aspect-[16/10] w-full rounded-2xl object-cover"
                />
              ) : (
                <div className="aspect-[16/10] w-full rounded-2xl bg-gradient-to-br from-[var(--navy)] to-slate-800 flex flex-col items-center justify-center p-6 text-center text-white">
                  <Sparkles className="h-10 w-10 text-rose-300" />
                  <p className="mt-3 text-sm font-bold text-rose-200">{event.category}</p>
                </div>
              )}
            </div>

            {/* Right: Title & Key Summary */}
            <div className="min-w-0 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#ffe4e6] px-3 py-1 text-xs font-bold text-[var(--primary-button)] border border-[#fecdd3]">
                  {event.category}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/95 border border-slate-200 px-3 py-1 text-xs font-semibold text-[var(--navy)]">
                  <Sparkles className="h-3 w-3 text-[var(--primary-button)]" />
                  Verified Organizer
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    isRegClosed || isSoldOut
                      ? "bg-rose-100 text-rose-700"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {availabilityLabel}
                </span>
              </div>

              <h1 className="max-w-full text-2xl font-black tracking-tight text-[var(--navy)] sm:text-4xl leading-tight [overflow-wrap:anywhere] break-words">
                {event.title}
              </h1>

              <div className="grid gap-3 rounded-2xl border border-[#fecdd3]/80 bg-white/95 p-4 text-xs shadow-xs sm:grid-cols-2">
                <div className="min-w-0 flex items-start gap-2.5">
                  <CalendarDays className="h-4 w-4 text-[var(--primary-button)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="font-bold text-[var(--navy)] block">Date</span>
                    <span className="text-[var(--text-gray)] [overflow-wrap:anywhere]">{dateLabel}</span>
                  </div>
                </div>

                <div className="min-w-0 flex items-start gap-2.5">
                  <Clock className="h-4 w-4 text-[var(--primary-button)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="font-bold text-[var(--navy)] block">Time</span>
                    <span className="text-[var(--text-gray)]">{timeRangeLabel}</span>
                  </div>
                </div>

                <div className="min-w-0 flex items-start gap-2.5 sm:col-span-2">
                  <MapPin className="h-4 w-4 text-[var(--primary-button)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="font-bold text-[var(--navy)] block">Location</span>
                    <span className="text-[var(--text-gray)] [overflow-wrap:anywhere] break-words">
                      {shortLocation}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#book"
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-button)] px-5 py-3 text-xs font-bold text-white shadow-[var(--shadow-primary)] hover:bg-[var(--primary-button-hover)] transition"
                >
                  {isRegClosed ? "Registration Closed" : isSoldOut ? "Sold Out" : "Register Now"}
                  <ArrowDown className="h-3.5 w-3.5" />
                </a>
                <Link
                  href="/women-events"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-3 text-xs font-bold text-[var(--navy)] hover:bg-slate-50 transition"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Events
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Main Two-Column Content */}
        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,0.85fr)]">
            {/* Left Content Column */}
            <div className="min-w-0 space-y-6">
              {/* About This Event */}
              <section className="surface rounded-2xl border border-line p-6 space-y-4">
                <h2 className="text-lg font-bold text-[var(--navy)]">About This Event</h2>
                <div className="max-w-full box-border text-sm leading-relaxed text-slate-700 whitespace-pre-wrap [overflow-wrap:anywhere] break-words">
                  {event.description}
                </div>
              </section>

              {/* Event Details Grid */}
              <section className="surface rounded-2xl border border-line p-6 space-y-4">
                <h2 className="text-lg font-bold text-[var(--navy)]">Event Details</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {detailCards.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className="min-w-0 rounded-xl border border-line bg-[var(--bg-page)] p-3.5 flex items-start gap-3"
                      >
                        <span className="icon-tile h-10 w-10 shrink-0 rounded-xl">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted block">
                            {item.label}
                          </span>
                          <span className="mt-0.5 text-xs font-bold text-[var(--navy)] block [overflow-wrap:anywhere] break-words">
                            {item.value}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Event Highlights (only when organizer provided real highlights/amenities) */}
              {highlights.length > 0 ? (
                <section className="surface rounded-2xl border border-line p-6 space-y-4">
                  <h2 className="text-lg font-bold text-[var(--navy)]">Event Highlights</h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {highlights.map((highlight) => (
                      <div
                        key={highlight}
                        className="min-w-0 flex items-start gap-2.5 rounded-xl border border-line bg-[var(--bg-page)] p-3.5 text-xs"
                      >
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span className="font-semibold text-[var(--navy)] [overflow-wrap:anywhere] break-words">
                          {highlight}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {/* Our Speaker & Organizer (Critical Text-Wrapping Fix) */}
              <section className="surface rounded-2xl border border-line p-6 space-y-4">
                <h2 className="text-lg font-bold text-[var(--navy)]">Our Speaker &amp; Organizer</h2>
                <div className="grid gap-5 md:grid-cols-[minmax(0,220px)_minmax(0,1fr)] items-start">
                  {/* Left: Organizer Avatar & Metadata */}
                  <div className="min-w-0 rounded-2xl border border-[#fecdd3]/70 bg-[#fff1f2]/60 p-4 space-y-3">
                    {hostPhotoId ? (
                      <img
                        src={`/api/files/${hostPhotoId}`}
                        alt={event.organizerName}
                        className="h-20 w-20 rounded-2xl border border-line object-cover"
                      />
                    ) : (
                      <div className="h-20 w-20 rounded-2xl bg-[var(--rose-soft)] border border-[var(--rose-border)] grid place-items-center text-lg font-black text-[var(--primary-button)]">
                        {event.organizerName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-sm font-bold text-[var(--navy)] [overflow-wrap:anywhere] break-words">
                        {event.organizerName}
                      </h3>
                      <p className="text-xs font-semibold text-[var(--primary-button)] [overflow-wrap:anywhere] break-words">
                        {organizerType}
                      </p>
                      {organizerExperience ? (
                        <p className="text-xs text-[var(--text-gray)]">
                          Experience: <strong className="text-[var(--navy)]">{organizerExperience}</strong>
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* Right: Organizer Description & Public Contact */}
                  <div className="min-w-0 max-w-full box-border space-y-3">
                    {organizerBio ? (
                      <div className="max-w-full box-border text-sm leading-relaxed text-slate-700 whitespace-pre-wrap [overflow-wrap:anywhere] break-words">
                        {organizerBio}
                      </div>
                    ) : (
                      <p className="text-xs text-muted">
                        Verified organizer hosting safe and empowering women&apos;s events on Fight D Fear.
                      </p>
                    )}

                    {contactInfo ? (
                      <div className="inline-flex max-w-full items-center gap-2 rounded-xl border border-line bg-[var(--bg-page)] px-3.5 py-2 text-xs">
                        <Phone className="h-3.5 w-3.5 text-[var(--primary-button)] shrink-0" />
                        <span className="font-semibold text-[var(--navy)] [overflow-wrap:anywhere] break-words">
                          {contactInfo}
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>
              </section>

              {/* Organizer Event Photo Gallery */}
              <section className="surface rounded-2xl border border-line p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-[var(--navy)]">
                    Organizer Event Photo Gallery
                  </h2>
                  {galleryIds.length > 0 ? (
                    <span className="text-xs font-semibold text-muted">
                      {galleryIds.length} {galleryIds.length === 1 ? "Photo" : "Photos"}
                    </span>
                  ) : null}
                </div>
                <EventGallery fileIds={galleryIds} eventTitle={event.title} />
              </section>

              {/* Location & Directions */}
              {hasLocationDetails ? (
                <section className="surface rounded-2xl border border-line p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-[var(--navy)]">Location &amp; Directions</h2>
                    {mapsHref ? (
                      <a
                        href={mapsHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> View on Google Maps
                      </a>
                    ) : null}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 text-xs">
                    {venueDisplay ? (
                      <div className="min-w-0 rounded-xl border border-line bg-[var(--bg-page)] p-3.5">
                        <span className="text-[11px] font-semibold uppercase text-muted block">Venue</span>
                        <span className="mt-0.5 font-bold text-[var(--navy)] block [overflow-wrap:anywhere] break-words">
                          {venueDisplay}
                        </span>
                      </div>
                    ) : null}

                    {streetAddress ? (
                      <div className="min-w-0 rounded-xl border border-line bg-[var(--bg-page)] p-3.5">
                        <span className="text-[11px] font-semibold uppercase text-muted block">Address</span>
                        <span className="mt-0.5 font-bold text-[var(--navy)] block [overflow-wrap:anywhere] break-words">
                          {streetAddress}
                        </span>
                      </div>
                    ) : null}

                    {cityName ? (
                      <div className="min-w-0 rounded-xl border border-line bg-[var(--bg-page)] p-3.5">
                        <span className="text-[11px] font-semibold uppercase text-muted block">City</span>
                        <span className="mt-0.5 font-bold text-[var(--navy)] block">{cityName}</span>
                      </div>
                    ) : null}

                    {stateName ? (
                      <div className="min-w-0 rounded-xl border border-line bg-[var(--bg-page)] p-3.5">
                        <span className="text-[11px] font-semibold uppercase text-muted block">State</span>
                        <span className="mt-0.5 font-bold text-[var(--navy)] block">{stateName}</span>
                      </div>
                    ) : null}

                    {pincode ? (
                      <div className="min-w-0 rounded-xl border border-line bg-[var(--bg-page)] p-3.5">
                        <span className="text-[11px] font-semibold uppercase text-muted block">PIN Code</span>
                        <span className="mt-0.5 font-bold text-[var(--navy)] block">{pincode}</span>
                      </div>
                    ) : null}

                    {countryName ? (
                      <div className="min-w-0 rounded-xl border border-line bg-[var(--bg-page)] p-3.5">
                        <span className="text-[11px] font-semibold uppercase text-muted block">Country</span>
                        <span className="mt-0.5 font-bold text-[var(--navy)] block">{countryName}</span>
                      </div>
                    ) : null}
                  </div>
                </section>
              ) : null}

              {/* Participant Guidelines (No Internal Cancellation/Refund Policies) */}
              {hasGuidelines ? (
                <section className="surface rounded-2xl border border-line p-6 space-y-4">
                  <h2 className="text-lg font-bold text-[var(--navy)]">Participant Guidelines</h2>
                  <div className="grid gap-3 text-xs">
                    {ageRestriction ? (
                      <div className="min-w-0 flex items-start gap-3 rounded-xl border border-line bg-[var(--bg-page)] p-4">
                        <UserCheck className="h-4 w-4 text-[var(--primary-button)] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <span className="font-bold text-[var(--navy)] block">Age Restriction</span>
                          <span className="mt-0.5 text-slate-700 block [overflow-wrap:anywhere] break-words">
                            {ageRestriction}
                          </span>
                        </div>
                      </div>
                    ) : null}

                    {whatToBring ? (
                      <div className="min-w-0 flex items-start gap-3 rounded-xl border border-line bg-[var(--bg-page)] p-4">
                        <Backpack className="h-4 w-4 text-[var(--primary-button)] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <span className="font-bold text-[var(--navy)] block">What to Bring</span>
                          <span className="mt-0.5 text-slate-700 block whitespace-pre-wrap [overflow-wrap:anywhere] break-words">
                            {whatToBring}
                          </span>
                        </div>
                      </div>
                    ) : null}

                    {participantRequirements ? (
                      <div className="min-w-0 flex items-start gap-3 rounded-xl border border-line bg-[var(--bg-page)] p-4">
                        <ClipboardList className="h-4 w-4 text-[var(--primary-button)] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <span className="font-bold text-[var(--navy)] block">Participant Requirements</span>
                          <span className="mt-0.5 text-slate-700 block whitespace-pre-wrap [overflow-wrap:anywhere] break-words">
                            {participantRequirements}
                          </span>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </section>
              ) : null}
            </div>

            {/* Right Sticky Booking Card */}
            <aside id="book" className="min-w-0 relative">
              <div className="sticky top-24 overflow-hidden rounded-2xl border border-[#fecdd3] bg-white shadow-[var(--shadow-card)]">
                <div className="border-b border-[#fecdd3] bg-[#ffe4e6]/70 px-6 py-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] uppercase font-bold tracking-wider text-[var(--primary-button)]">
                      Book Your Spot
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        isRegClosed || isSoldOut
                          ? "bg-rose-100 text-rose-700"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {isRegClosed ? "Registration Closed" : isSoldOut ? "Sold Out" : "Registration Open"}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-2xl font-black text-[var(--navy)]">
                      {minPrice === 0 ? "FREE" : formatPaise(minPrice)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-gray)]">
                    Instant confirmation &amp; QR-code digital ticket
                  </p>
                </div>

                <div className="p-6 space-y-5">
                  {/* Event Summary */}
                  <div className="space-y-2.5 rounded-xl bg-[var(--bg-page)] p-3.5 text-xs border border-line">
                    <p className="flex items-center gap-2 text-slate-600">
                      <CalendarDays className="h-3.5 w-3.5 text-[var(--primary-button)] shrink-0" />
                      <span className="font-semibold text-[var(--navy)]">{dateLabel}</span>
                    </p>
                    <p className="flex items-center gap-2 text-slate-600">
                      <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span>{timeRangeLabel}</span>
                    </p>
                    <p className="flex items-start gap-2 text-slate-600">
                      <MapPin className="h-3.5 w-3.5 text-[var(--primary-button)] shrink-0 mt-0.5" />
                      <span className="[overflow-wrap:anywhere] break-words">{venueDisplay}</span>
                    </p>
                    <p className="flex items-start gap-2 text-slate-600 border-t border-line pt-2">
                      <Hourglass className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[var(--navy)]">Registration Closes:</strong>{" "}
                        {isRegClosed ? (
                          <span className="font-bold text-rose-600">Closed ({deadlineLabel})</span>
                        ) : (
                          deadlineLabel
                        )}
                      </span>
                    </p>
                  </div>

                  {/* Registration Action Area */}
                  {existingReg ? (
                    <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs">
                      <p className="flex items-center gap-1.5 font-bold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4" />
                        {existingReg.status === "PENDING_PAYMENT"
                          ? "Payment Pending for Your Booking"
                          : "You Are Registered for This Event"}
                      </p>
                      <Link
                        href={
                          existingReg.status === "PENDING_PAYMENT" && existingReg.paymentOrder?.id
                            ? `/payments/checkout?orderId=${existingReg.paymentOrder.id}`
                            : `/women-events/my-registrations/${existingReg.id}`
                        }
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition"
                      >
                        {existingReg.status === "PENDING_PAYMENT" ? "Complete Payment" : "View My Ticket"}
                      </Link>
                    </div>
                  ) : isRegClosed ? (
                    <button
                      type="button"
                      disabled
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-xs font-bold text-slate-500 cursor-not-allowed"
                    >
                      <ShieldAlert className="h-4 w-4" /> Registration Closed
                    </button>
                  ) : (
                    <div className="space-y-3">
                      <span className="text-xs font-bold text-[var(--navy)] block">Select Ticket</span>
                      {event.tickets.map((ticket) => {
                        const ticketRemaining = Math.max(0, ticket.capacity - ticket.soldCount);
                        const ticketUnlimited = ticket.capacity >= 999999;
                        const ticketSoldOut = !ticketUnlimited && ticketRemaining <= 0;

                        return (
                          <div
                            key={ticket.id}
                            className={`rounded-xl border p-4 space-y-2 transition ${
                              ticketSoldOut
                                ? "border-slate-200 bg-slate-50 opacity-75"
                                : "border-line bg-white hover:border-[var(--rose-border)]"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="font-bold text-xs text-[var(--navy)] block [overflow-wrap:anywhere]">
                                  {ticket.name}
                                </span>
                                <span className="text-[11px] text-muted">
                                  {ticketUnlimited ? "Open registration" : `${ticketRemaining} seats available`}
                                </span>
                              </div>
                              <span className="text-sm font-black text-[var(--navy)] shrink-0">
                                {ticket.priceMinor === 0 ? "FREE" : formatPaise(ticket.priceMinor)}
                              </span>
                            </div>

                            {ticketSoldOut ? (
                              <button
                                type="button"
                                disabled
                                className="w-full rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-500 cursor-not-allowed"
                              >
                                Sold Out
                              </button>
                            ) : !currentUser ? (
                              <Link
                                href={`/login?next=${encodeURIComponent(`/women-events/${event.id}#book`)}`}
                                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] transition"
                              >
                                <LogIn className="h-3.5 w-3.5" /> Login to Register
                              </Link>
                            ) : (
                              <RegisterEventButton
                                eventId={event.id}
                                ticketTypeId={ticket.id}
                                priceMinor={ticket.priceMinor}
                                maxRemaining={ticketUnlimited ? 5 : ticketRemaining}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <EventWishlistButton eventId={event.id} variant="button" />

                  <div className="border-t border-line pt-4 space-y-2 text-[11px] text-muted">
                    <p className="flex items-center gap-1.5 font-semibold text-[var(--navy)]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" /> Unique QR-Code Ticket
                    </p>
                    <p className="flex items-center gap-1.5 font-semibold text-[var(--navy)]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" /> Verified Safe Community Event
                    </p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </main>
      </div>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}
