"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Dumbbell,
  Calendar,
  Clock,
  ShieldCheck,
  Award,
  ChevronDown,
  ChevronUp,
  MapPin,
  CheckCircle2,
  ArrowRight,
  Star,
  Users,
  Activity,
  CalendarDays,
  Lock,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import {
  ConditionalTrainerBookingDrawer,
  PackageItem,
  SessionItem,
  ClassItem,
} from "@/components/fitness/conditional-trainer-booking-drawer";
import type { getTrainer } from "@/server/services/fitness-service";

type PublicTrainerData = Awaited<ReturnType<typeof getTrainer>>;

interface TrainerReviewItem {
  id: string;
  rating: number;
  comment: string;
  createdAt: Date | string;
  doctorReply?: string | null;
  author: { name: string };
}

interface EligibleReviewBooking {
  id: string;
  resourceType: string;
  startsAt: string;
}

const RATING_LABELS: Record<number, string> = {
  1: "1 Star — Very dissatisfied",
  2: "2 Stars — Needs improvement",
  3: "3 Stars — Average",
  4: "4 Stars — Very good",
  5: "5 Stars — Excellent",
};

export function PremiumTrainerProfileClient({
  trainer,
  reviews: initialReviews,
  initialBookPackageId,
  eligibleBookings: initialEligibleBookings = [],
  hasReviewed: initialHasReviewed = false,
}: {
  trainer: PublicTrainerData;
  reviews: TrainerReviewItem[];
  initialBookPackageId?: string;
  eligibleBookings?: EligibleReviewBooking[];
  hasReviewed?: boolean;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [reviews, setReviews] = useState<TrainerReviewItem[]>(initialReviews);
  const [eligibleBookings, setEligibleBookings] = useState<EligibleReviewBooking[]>(initialEligibleBookings);
  const [hasReviewed, setHasReviewed] = useState(initialHasReviewed);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [selectedBookingId, setSelectedBookingId] = useState(initialEligibleBookings[0]?.id || "");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewPending, setReviewPending] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const profile = trainer.publicProfile;
  const photo = profile.photoFileId ? `/api/media/${profile.photoFileId}` : null;
  const cover = profile.coverFileId ? `/api/media/${profile.coverFileId}` : null;
  const average = reviews.length
    ? (reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(1)
    : null;

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBookingId) {
      setReviewError("Please select an eligible completed session.");
      return;
    }
    const cleanComment = reviewComment.trim();
    if (cleanComment.length < 10 || cleanComment.length > 1000) {
      setReviewError("Written feedback must be between 10 and 1000 characters.");
      return;
    }
    setReviewError("");
    setReviewPending(true);
    try {
      const created = await api<{ id: string; rating: number; comment: string; createdAt: string }>(
        "/api/fitness/member/reviews",
        {
          method: "POST",
          body: JSON.stringify({
            bookingId: selectedBookingId,
            rating: reviewRating,
            comment: cleanComment,
          }),
        }
      );
      setReviews((prev) => [
        {
          id: created.id,
          rating: created.rating,
          comment: created.comment,
          createdAt: created.createdAt || new Date().toISOString(),
          author: { name: "You" },
        },
        ...prev,
      ]);
      const remaining = eligibleBookings.filter((b) => b.id !== selectedBookingId);
      setEligibleBookings(remaining);
      setSelectedBookingId(remaining[0]?.id || "");
      setHasReviewed(true);
      setReviewComment("");
      setReviewModalOpen(false);
      push("Review submitted successfully.", "ok");
      router.refresh();
    } catch (err: unknown) {
      setReviewError((err instanceof Error ? err.message : null) || "Failed to submit review.");
    } finally {
      setReviewPending(false);
    }
  }

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(Boolean(initialBookPackageId));
  const [selectedPackageId, setSelectedPackageId] = useState<string | undefined>(
    initialBookPackageId
  );
  const [bookingType, setBookingType] = useState<"PACKAGE" | "PERSONAL" | "SESSION" | "CLASS">(
    "PACKAGE"
  );

  // Read more / read less state
  const [expandedBio, setExpandedBio] = useState(false);

  // Active section tab
  const [activeTab, setActiveTab] = useState<"overview" | "packages" | "sessions" | "reviews">(
    "overview"
  );

  function openBooking(type: "PACKAGE" | "PERSONAL" | "SESSION" | "CLASS", packId?: string) {
    setBookingType(type);
    setSelectedPackageId(packId);
    setDrawerOpen(true);
  }

  const packages: PackageItem[] = trainer.packages.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    description: p.description,
    priceMinor: p.priceMinor,
    sessions: p.sessions,
    validityDays: p.validityDays,
    deliveryMode: p.deliveryMode,
    benefits: p.benefits,
    cancellationPolicy: p.cancellationPolicy,
    refundPolicy: p.refundPolicy,
  }));

  const sessions: SessionItem[] = trainer.sessions.map((s) => ({
    id: s.id,
    title: s.title,
    startsAt: s.startsAt?.toISOString ? s.startsAt.toISOString() : String(s.startsAt),
    capacity: s.capacity,
    bookedCount: s.bookedCount || 0,
    priceMinor: s.priceMinor,
  }));

  const classes: ClassItem[] = trainer.classes.map((c) => ({
    id: c.id,
    title: c.title,
    startsAt: c.startsAt?.toISOString ? c.startsAt.toISOString() : String(c.startsAt),
    feeMinor: c.feeMinor,
  }));

  return (
    <>
      <ConditionalTrainerBookingDrawer
        trainerUserId={trainer.userId}
        trainerName={profile.fullName}
        sessionFeeMinor={trainer.sessionFeeMinor || 250000}
        packages={packages}
        sessions={sessions}
        classes={classes}
        initialPackageId={selectedPackageId}
        initialType={bookingType}
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />

      <div className="space-y-8">
        {/* Breadcrumbs */}
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#94a3b8]">
          <Link href="/fitness" className="hover:text-[#0f172a] transition">
            Fitness Coaches
          </Link>
          <span>/</span>
          <span className="text-[#64748b] truncate">{profile.fullName}</span>
        </div>

        {/* 1. PROFILE HEADER CARD WITH COVER BANNER */}
        <section className="overflow-hidden rounded-3xl border border-[#fecdd3] bg-white shadow-xs">
          {/* Wide Landscape Cover Banner */}
          <div className="relative h-44 sm:h-56 md:h-64 w-full overflow-hidden bg-gradient-to-br from-[#fff1f2] via-[#ffe4e6] to-[#fecdd3]">
            {cover ? (
              <img
                src={cover}
                alt={`${profile.fullName} studio cover`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="relative flex h-full w-full items-center justify-center">
                <div
                  className="absolute inset-0 opacity-30"
                  style={{
                    backgroundImage: "radial-gradient(#f43f5e 1.2px, transparent 1.2px)",
                    backgroundSize: "18px 18px",
                  }}
                />
                <div className="relative flex items-center gap-2.5 rounded-full border border-[#fecdd3] bg-white/80 px-4 py-2 text-xs font-bold text-[#e11d48] shadow-2xs backdrop-blur-xs">
                  <Dumbbell className="h-4 w-4" />
                  <span>Fight D Fear Coach Studio</span>
                </div>
              </div>
            )}
          </div>

          <div className="relative px-6 pb-6 sm:px-8 sm:pb-8 flex flex-col md:flex-row md:items-start justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-start gap-5">
              {photo ? (
                <img
                  src={photo}
                  alt={profile.fullName}
                  className="-mt-12 sm:-mt-14 h-24 w-24 sm:h-28 sm:w-28 shrink-0 rounded-2xl border-4 border-white bg-white object-cover shadow-md"
                />
              ) : (
                <div className="-mt-12 sm:-mt-14 grid h-24 w-24 sm:h-28 sm:w-28 shrink-0 place-items-center rounded-2xl border-4 border-white bg-[#0f172a] text-2xl font-black text-white shadow-md">
                  {profile.fullName.slice(0, 2).toUpperCase()}
                </div>
              )}

              <div className="pt-2 sm:pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" /> Approved Coach
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                    {profile.experienceYears} Years Experience
                  </span>
                </div>

                <h1 className="mt-2 text-2xl sm:text-3xl font-black text-[#0f172a] tracking-tight">
                  {profile.fullName}
                </h1>

                <p className="text-xs sm:text-sm font-semibold text-[#f43f5e] mt-0.5">
                  {profile.designation} · {profile.categories.join(", ")}
                </p>

                <p className="mt-2 text-xs sm:text-sm text-[#475569] max-w-xl leading-relaxed">
                  {profile.bio.short}
                </p>

                {/* Rating & Reviews */}
                <div className="mt-3 flex items-center gap-3 text-xs text-[#64748b]">
                  <span className="flex items-center gap-1 font-bold text-[#0f172a]">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span>{average ? `${average} / 5` : "New Coach"}</span>
                  </span>
                  <span>·</span>
                  <span>{reviews.length} Verified Reviews</span>
                  <span>·</span>
                  <span>Modes: {profile.delivery.join(", ")}</span>
                </div>
              </div>
            </div>

            {/* Quick Actions Cluster */}
            <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0 self-stretch sm:self-auto">
              <button
                type="button"
                onClick={() => openBooking("PACKAGE")}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-5 py-3 text-xs font-bold text-white shadow-md hover:bg-[#e11d48] transition"
              >
                <Dumbbell className="h-4 w-4" />
                <span>Book Membership Pass</span>
              </button>

              <button
                type="button"
                onClick={() => openBooking("PERSONAL")}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#cbd5e1] bg-white px-5 py-3 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc] transition shadow-2xs"
              >
                <Calendar className="h-4 w-4 text-[#f43f5e]" />
                <span>Book 1-on-1 Session</span>
              </button>
            </div>
          </div>
        </section>

        {/* 2. PROFILE SECTION TABS */}
        <div className="flex border-b border-[#e2e8f0] gap-6 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className={`pb-3 transition border-b-2 ${
              activeTab === "overview"
                ? "border-[#f43f5e] text-[#f43f5e]"
                : "border-transparent text-[#64748b] hover:text-[#0f172a]"
            }`}
          >
            Overview & Philosophy
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("packages")}
            className={`pb-3 transition border-b-2 ${
              activeTab === "packages"
                ? "border-[#f43f5e] text-[#f43f5e]"
                : "border-transparent text-[#64748b] hover:text-[#0f172a]"
            }`}
          >
            Membership Packages ({packages.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("sessions")}
            className={`pb-3 transition border-b-2 ${
              activeTab === "sessions"
                ? "border-[#f43f5e] text-[#f43f5e]"
                : "border-transparent text-[#64748b] hover:text-[#0f172a]"
            }`}
          >
            Sessions & Classes ({sessions.length + classes.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("reviews")}
            className={`pb-3 transition border-b-2 ${
              activeTab === "reviews"
                ? "border-[#f43f5e] text-[#f43f5e]"
                : "border-transparent text-[#64748b] hover:text-[#0f172a]"
            }`}
          >
            Reviews ({reviews.length})
          </button>
        </div>

        {/* 3. TAB CONTENT: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Biography & Philosophy (8 cols) */}
            <div className="lg:col-span-8 space-y-6">
              {/* Detailed Biography with Read More */}
              <div className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
                <h2 className="text-base font-bold text-[#0f172a]">Biography</h2>
                <div
                  className={`mt-3 text-xs sm:text-sm text-[#475569] leading-relaxed whitespace-pre-wrap ${
                    !expandedBio ? "line-clamp-4" : ""
                  }`}
                >
                  {profile.bio.detailed || profile.bio.short}
                </div>
                {profile.bio.detailed && profile.bio.detailed.length > 250 && (
                  <button
                    type="button"
                    onClick={() => setExpandedBio(!expandedBio)}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#f43f5e] hover:underline"
                  >
                    <span>{expandedBio ? "Show Less" : "Read Full Bio"}</span>
                    {expandedBio ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  </button>
                )}

                {/* Training Philosophy */}
                {profile.bio.philosophy && (
                  <div className="mt-6 pt-5 border-t border-[#f1f5f9]">
                    <h3 className="text-sm font-bold text-[#0f172a]">Training Philosophy</h3>
                    <p className="mt-2 text-xs sm:text-sm text-[#475569] leading-relaxed">
                      {profile.bio.philosophy}
                    </p>
                  </div>
                )}

                {/* Quote */}
                {profile.bio.quote && (
                  <blockquote className="mt-5 rounded-xl border-l-4 border-[#f43f5e] bg-[#fff1f2]/40 p-3.5 text-xs sm:text-sm italic text-[#0f172a]">
                    &ldquo;{profile.bio.quote}&rdquo;
                  </blockquote>
                )}
              </div>

              {/* Gallery Section */}
              {profile.gallery && profile.gallery.length > 0 && (
                <div className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
                  <h2 className="text-base font-bold text-[#0f172a]">Studio & Facilities Gallery</h2>
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {profile.gallery.map((img) => (
                      <img
                        key={img.fileId}
                        src={`/api/media/${img.fileId}`}
                        alt={img.caption || "Studio Facility"}
                        className="h-32 w-full rounded-xl object-cover border border-[#e2e8f0]"
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Sidebar Details (4 cols) */}
            <div className="lg:col-span-4 space-y-6">
              {/* Studio & Location Card */}
              <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0f172a]">
                  <MapPin className="h-4 w-4 text-[#f43f5e]" />
                  <span>Studio & Location</span>
                </div>
                {profile.location ? (
                  <div className="text-xs text-[#475569] space-y-1">
                    <p className="font-bold text-[#0f172a]">{profile.location.studioName}</p>
                    <p>{profile.location.address}</p>
                    <p>{profile.location.city}</p>
                  </div>
                ) : (
                  <p className="text-xs text-[#64748b]">
                    Online virtual coaching. A private studio address is not published.
                  </p>
                )}
                {profile.amenities && profile.amenities.length > 0 && (
                  <div className="pt-2 border-t border-[#f1f5f9]">
                    <span className="text-[11px] font-bold text-[#0f172a] block mb-1">
                      Amenities:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {profile.amenities.map((a: string) => (
                        <span
                          key={a}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700"
                        >
                          {a}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Certifications Card */}
              <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0f172a]">
                  <Award className="h-4 w-4 text-[#f43f5e]" />
                  <span>Certifications & Credentials</span>
                </div>
                {profile.certifications && profile.certifications.length > 0 ? (
                  <div className="space-y-2">
                    {profile.certifications.map((c) => (
                      <div key={c.name} className="text-xs text-[#475569]">
                        <p className="font-bold text-[#0f172a]">{c.name}</p>
                        <p className="text-[11px] text-[#64748b]">{c.organization}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#64748b]">No additional certificates published.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 4. TAB CONTENT: MEMBERSHIP PACKAGES */}
        {activeTab === "packages" && (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#0f172a]">Published Membership Packages</h2>
              <p className="text-xs text-[#64748b]">
                Upfront multi-session passes with QR check-in capabilities.
              </p>
            </div>

            {packages.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#cbd5e1] p-10 text-center bg-white">
                <Dumbbell className="mx-auto h-8 w-8 text-[#94a3b8]" />
                <p className="mt-2 text-xs font-bold text-[#0f172a]">No packages published</p>
                <p className="mt-1 text-[11px] text-[#64748b]">Check back soon for new membership offers.</p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {packages.map((pack) => (
                  <div
                    key={pack.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs hover:border-[#fecdd3] hover:shadow-md transition"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[10px] font-bold text-[#f43f5e]">
                          {pack.category}
                        </span>
                        <span className="text-[11px] font-bold text-[#64748b]">
                          {pack.sessions} Sessions
                        </span>
                      </div>

                      <h3 className="mt-3 text-base font-bold text-[#0f172a]">{pack.name}</h3>
                      <p className="mt-1 text-xs text-[#64748b] line-clamp-3 leading-relaxed">
                        {pack.description}
                      </p>

                      <div className="mt-4 pt-3 border-t border-[#f1f5f9] text-[11px] text-[#64748b] space-y-1">
                        <p>Validity: <strong>{pack.validityDays} Days</strong></p>
                        <p>Training Mode: <strong>{pack.deliveryMode}</strong></p>
                      </div>
                    </div>

                    <div className="mt-5 pt-3 border-t border-[#f1f5f9] flex items-center justify-between">
                      <span className="text-lg font-black text-[#0f172a]">
                        {formatPaise(pack.priceMinor)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openBooking("PACKAGE", pack.id)}
                        className="rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#e11d48] transition"
                      >
                        Book Package →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. TAB CONTENT: SESSIONS & CLASSES */}
        {activeTab === "sessions" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-bold text-[#0f172a]">Upcoming Scheduled Sessions</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {sessions.length === 0 ? (
                  <p className="text-xs text-[#64748b] italic">No upcoming sessions scheduled.</p>
                ) : (
                  sessions.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-2xs"
                    >
                      <div>
                        <p className="font-bold text-xs text-[#0f172a]">{s.title}</p>
                        <p className="text-[11px] text-[#64748b] mt-0.5">
                          {formatWhen(s.startsAt)} · Capacity: {s.bookedCount}/{s.capacity}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openBooking("SESSION")}
                        className="rounded-lg bg-[#f43f5e] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#e11d48]"
                      >
                        Enroll
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#0f172a]">Group Classes</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {classes.length === 0 ? (
                  <p className="text-xs text-[#64748b] italic">No group classes scheduled.</p>
                ) : (
                  classes.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-2xs"
                    >
                      <div>
                        <p className="font-bold text-xs text-[#0f172a]">{c.title}</p>
                        <p className="text-[11px] text-[#64748b] mt-0.5">
                          {formatWhen(c.startsAt)} · {formatPaise(c.feeMinor)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openBooking("CLASS")}
                        className="rounded-lg bg-[#f43f5e] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#e11d48]"
                      >
                        Join Class
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* 6. TAB CONTENT: REVIEWS */}
        {activeTab === "reviews" && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-2xs">
              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <h2 className="text-lg font-bold text-[#0f172a]">Verified Trainee Reviews</h2>
                  <p className="text-xs text-[#64748b] mt-0.5">
                    {reviews.length === 0
                      ? "No reviews yet."
                      : `${average} / 5 average from ${reviews.length} verified ${reviews.length === 1 ? "review" : "reviews"}`}
                  </p>
                </div>
                {reviews.length > 0 && (
                  <div className="space-y-1 min-w-[180px]">
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = reviews.filter((r) => r.rating === star).length;
                      const pct = Math.round((count / reviews.length) * 100);
                      return (
                        <div key={star} className="flex items-center gap-2 text-[11px] text-[#64748b]">
                          <span className="w-7 font-semibold">{star}★</span>
                          <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="w-5 text-right">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {eligibleBookings.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(true)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#e11d48] transition"
                >
                  <Star className="h-3.5 w-3.5" />
                  <span>Write a Review</span>
                </button>
              ) : (
                <div className="text-xs text-[#64748b] max-w-xs">
                  <p>
                    {hasReviewed
                      ? "You have already submitted a review for your completed training."
                      : "You can review this Trainer after completing an eligible training session."}
                  </p>
                  <Link href="/fitness/my-bookings" className="text-[#f43f5e] font-bold hover:underline inline-block mt-1">
                    View My Fitness Bookings
                  </Link>
                </div>
              )}
            </div>

            {reviewModalOpen && eligibleBookings.length > 0 && (
              <form
                onSubmit={handleSubmitReview}
                className="rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/35 p-5 shadow-xs space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {photo ? (
                      <img src={photo} alt={profile.fullName} className="h-10 w-10 rounded-xl object-cover border border-[#e2e8f0]" />
                    ) : (
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#0f172a] text-xs font-bold text-white">
                        {profile.fullName.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <div>
                      <h3 className="text-sm font-bold text-[#0f172a]">Review {profile.fullName}</h3>
                      <p className="text-[11px] text-[#64748b]">Share honest feedback from your completed session</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReviewModalOpen(false)}
                    className="text-xs font-semibold text-[#64748b] hover:text-[#0f172a]"
                  >
                    Cancel
                  </button>
                </div>

                {eligibleBookings.length > 1 && (
                  <div>
                    <label className="block text-xs font-bold text-[#0f172a] mb-1">Completed Session</label>
                    <select
                      value={selectedBookingId}
                      onChange={(e) => setSelectedBookingId(e.target.value)}
                      className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-medium"
                    >
                      {eligibleBookings.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.resourceType} · {formatWhen(b.startsAt)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#0f172a] mb-1.5">Overall Rating</label>
                  <div className="flex flex-wrap items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        aria-label={`${star} stars`}
                        className="rounded-lg p-1.5 border border-[#e2e8f0] bg-white hover:border-[#fecdd3] transition"
                      >
                        <Star className={`h-5 w-5 ${star <= reviewRating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
                      </button>
                    ))}
                    <span className="text-xs font-semibold text-[#e11d48] ml-1">
                      {RATING_LABELS[reviewRating]}
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-[#0f172a]">Your Review *</label>
                    <span className="text-[11px] text-[#64748b]">{reviewComment.trim().length}/1000</span>
                  </div>
                  <textarea
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Describe your training experience, coach guidance, and studio environment (min 10 characters)..."
                    className="w-full rounded-xl border border-[#e2e8f0] bg-white p-3 text-xs text-[#0f172a] focus:border-[#f43f5e] focus:outline-none"
                  />
                </div>

                {reviewError && (
                  <p className="text-xs font-semibold text-rose-600">{reviewError}</p>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReviewModalOpen(false)}
                    className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-bold text-[#334155]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={reviewPending}
                    className="rounded-xl bg-[#f43f5e] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#e11d48] disabled:opacity-50"
                  >
                    {reviewPending ? "Submitting…" : "Submit Review"}
                  </button>
                </div>
              </form>
            )}

            {reviews.length === 0 ? (
              <p className="text-xs text-[#64748b] italic">No reviews yet.</p>
            ) : (
              <div className="grid gap-3">
                {reviews.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-[#e2e8f0] bg-white p-4.5 shadow-2xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="grid h-8 w-8 place-items-center rounded-full bg-[#0f172a] text-xs font-bold text-white">
                          {r.author.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <p className="text-xs font-bold text-[#0f172a]">{r.author.name}</p>
                          <p className="text-[10px] text-[#94a3b8]">Verified Member · {formatWhen(r.createdAt)}</p>
                        </div>
                      </div>
                      <span className="flex items-center gap-1 text-xs font-bold text-[#0f172a]">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span>{r.rating}/5</span>
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] leading-relaxed">{r.comment}</p>
                    {r.doctorReply && (
                      <div className="rounded-xl bg-[#f8fafc] p-2.5 text-[11px] text-[#64748b] border-l-2 border-[#f43f5e]">
                        <strong>Coach response:</strong> {r.doctorReply}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
