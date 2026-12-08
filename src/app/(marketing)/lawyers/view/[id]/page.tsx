import Link from "next/link";
import { notFound } from "next/navigation";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { getCurrentUser } from "@/server/auth/session";
import { LawyerSlotBooker } from "@/components/forms/lawyer-slot-booker";
import { getPublicLawyer, lawyerSlots } from "@/server/services/lawyer-service";
import {
  ArrowLeft,
  Building2,
  Calendar,
  Clock,
  Languages,
  MapPin,
  Scale,
  ShieldCheck,
  Star,
  Video,
} from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  try {
    const lawyer = await getPublicLawyer((await params).id);
    const displayName = lawyer.user.name.startsWith("Adv.") ? lawyer.user.name : `Adv. ${lawyer.user.name}`;
    return {
      title: `${displayName} | Verified Women Lawyer | Fight D Fear`,
      description: `Consult ${displayName} in ${lawyer.city} across ${lawyer.practiceAreas}.`,
    };
  } catch {
    return { title: "Lawyer Profile | Fight D Fear" };
  }
}

export default async function LawyerProfileViewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ practiceArea?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  let lawyer: Awaited<ReturnType<typeof getPublicLawyer>>;
  let currentUser: Awaited<ReturnType<typeof getCurrentUser>>;
  let initialSlots: Array<{ start: Date; end: Date }> = [];

  try {
    [lawyer, currentUser, initialSlots] = await Promise.all([
      getPublicLawyer(id),
      getCurrentUser(),
      lawyerSlots(id).catch(() => []),
    ]);
  } catch {
    notFound();
  }

  const modes = lawyer.modes === "BOTH" ? ["ONLINE", "IN_PERSON"] : [lawyer.modes];
  const pData = (lawyer.professionalData && typeof lawyer.professionalData === "object"
    ? lawyer.professionalData
    : null) as {
    personal?: { avatarFileId?: string; languages?: string[]; galleryImages?: Array<{ fileId: string }>; chamberPhotoIds?: string[] };
    practice?: { areas?: string[] };
    office?: { state?: string; city?: string; facilities?: string[] };
    consultation?: { durationMinutes?: number };
  } | null;

  const displayName = lawyer.user.name.startsWith("Adv.") ? lawyer.user.name : `Adv. ${lawyer.user.name}`;
  const avatarFileId = pData?.personal?.avatarFileId;
  const languages = Array.isArray(pData?.personal?.languages) ? pData.personal.languages : [];
  const practiceList =
    Array.isArray(pData?.practice?.areas) && pData.practice.areas.length > 0
      ? pData.practice.areas
      : lawyer.practiceAreas
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

  const feeOnline = lawyer.feeOnlineMinor;
  const feeInPerson = lawyer.feeInPersonMinor;
  const hasOnline = modes.includes("ONLINE");
  const hasInPerson = modes.includes("IN_PERSON");
  const galleryIds = Array.isArray(pData?.personal?.galleryImages)
    ? pData.personal.galleryImages.map((g) => g.fileId).filter(Boolean)
    : Array.isArray(pData?.personal?.chamberPhotoIds)
      ? pData.personal.chamberPhotoIds.filter(Boolean)
      : [];

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      {/* CLEAN PROFILE HEADER */}
      <section className="border-b border-[#E2E8F0] bg-white py-8 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-5">
          <Link
            href="/lawyers"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748B] hover:text-[#F43F5E] transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Available Lawyers</span>
          </Link>

          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4 sm:gap-5">
              {avatarFileId ? (
                <img
                  src={`/api/files/${avatarFileId}`}
                  alt={displayName}
                  className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 rounded-2xl border border-[#E2E8F0] object-cover shadow-xs"
                />
              ) : (
                <div className="grid h-20 w-20 sm:h-24 sm:w-24 shrink-0 place-items-center rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] text-2xl font-black text-[#F43F5E]">
                  {lawyer.user.name
                    .replace(/^adv\.?\s*/i, "")
                    .split(" ")
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((n) => n[0]?.toUpperCase())
                    .join("")}
                </div>
              )}

              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Verified Advocate</span>
                  </span>
                  {lawyer.reviewCount > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      <span>
                        {lawyer.averageRating.toFixed(1)} ({lawyer.reviewCount})
                      </span>
                    </span>
                  ) : null}
                </div>

                <h1 className="text-2xl font-black text-[#0F172A] sm:text-3xl [overflow-wrap:anywhere]">
                  {displayName}
                </h1>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB]">
                    <MapPin className="h-4 w-4 shrink-0" />
                    <span>
                      {lawyer.city}
                      {pData?.office?.state ? `, ${pData.office.state}` : ""}
                    </span>
                  </span>
                  {lawyer.nextAvailableSlot ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#0D9488]">
                      <Clock className="h-4 w-4 shrink-0" />
                      <span>Next slot: {formatWhen(new Date(lawyer.nextAvailableSlot))}</span>
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <a
              href="#book"
              className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-[#F43F5E] px-6 text-sm font-bold text-white shadow-sm hover:bg-[#E11D48] transition"
            >
              Book Appointment
            </a>
          </div>
        </div>
      </section>

      {/* MAIN TWO-COLUMN DETAILS & BOOKING */}
      <main className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-8">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* LEFT PROFILE DETAILS */}
          <div className="lg:col-span-7 space-y-6">
            {/* Languages Known */}
            <article className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Languages className="h-4 w-4 text-[#4F46E5]" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#0F172A]">Languages Known</h2>
              </div>
              {languages.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {languages.map((lang) => (
                    <span
                      key={lang}
                      className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-[#4338CA]"
                    >
                      {lang}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">Consultation languages configured in profile.</p>
              )}
            </article>

            {/* Legal Practice Areas */}
            <article className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-[#7C3AED]" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#0F172A]">Legal Practice Areas</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {practiceList.map((area) => (
                  <span
                    key={area}
                    className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-3 py-1 text-xs font-semibold text-[#6B21A8]"
                  >
                    <Scale className="h-3 w-3" />
                    <span>{area}</span>
                  </span>
                ))}
              </div>
            </article>

            {/* Consultation Pricing & Modes */}
            <article className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#0D9488]" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#0F172A]">
                  Consultation Modes &amp; Charges
                </h2>
              </div>
              <div className={`grid gap-3 ${hasOnline && hasInPerson ? "sm:grid-cols-2" : "grid-cols-1"}`}>
                {hasOnline ? (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 space-y-1">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E40AF]">
                      <Video className="h-4 w-4" />
                      <span>Online Consultation</span>
                    </p>
                    <p className="text-lg font-black text-[#059669]">
                      {feeOnline === 0 ? "Free (Pro Bono)" : `${formatPaise(feeOnline)} per consultation`}
                    </p>
                  </div>
                ) : null}

                {hasInPerson ? (
                  <div className="rounded-xl border border-purple-200 bg-purple-50/60 p-4 space-y-1">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6B21A8]">
                      <Building2 className="h-4 w-4" />
                      <span>In-Person Consultation</span>
                    </p>
                    <p className="text-lg font-black text-[#059669]">
                      {feeInPerson === 0 ? "Free (Pro Bono)" : `${formatPaise(feeInPerson)} per consultation`}
                    </p>
                    {lawyer.officeAddress ? (
                      <p className="text-[11px] text-[#64748B] pt-1">{lawyer.officeAddress}</p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </article>

            {/* Public Chamber Gallery (only if approved public images exist) */}
            {galleryIds.length > 0 ? (
              <article className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#0F172A]">Chamber Gallery</h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {galleryIds.map((fid, idx) => (
                    <img
                      key={fid}
                      src={`/api/files/${fid}`}
                      alt={`${displayName} office ${idx + 1}`}
                      className="aspect-[4/3] w-full rounded-xl border border-[#E2E8F0] object-cover"
                    />
                  ))}
                </div>
              </article>
            ) : null}

            {/* Client Reviews */}
            {lawyer.reviews.length > 0 ? (
              <article className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#0F172A]">
                  Verified Client Reviews ({lawyer.reviewCount})
                </h2>
                <div className="space-y-3">
                  {lawyer.reviews.slice(0, 5).map((rev) => (
                    <div key={rev.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0F172A]">{rev.author.name}</span>
                        <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {rev.rating}/5
                        </span>
                      </div>
                      <p className="text-[#334155] leading-relaxed">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              </article>
            ) : null}
          </div>

          {/* RIGHT BOOKING PANEL */}
          <aside id="book" className="lg:col-span-5">
            <div className="sticky top-20 rounded-2xl border border-[#FECDD3] bg-white p-5 sm:p-6 shadow-sm space-y-4">
              <div className="border-b border-[#E2E8F0] pb-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F43F5E]">Schedule Consultation</p>
                <h2 className="text-lg font-extrabold text-[#0F172A]">Book Appointment with {displayName}</h2>
              </div>

              <LawyerSlotBooker
                slotsUrl={`/api/marketplace/providers/${lawyer.userId}/slots`}
                bookUrl={`/api/marketplace/providers/${lawyer.userId}/bookings`}
                modes={modes}
                initialSlots={initialSlots.map((s) => ({ start: s.start.toISOString(), end: s.end.toISOString() }))}
                lawyerName={displayName}
                lawyerUserId={lawyer.userId}
                feeOnlineMinor={feeOnline}
                feeInPersonMinor={feeInPerson}
                practiceAreas={practiceList}
                initialPracticeArea={sp.practiceArea}
                durationMinutes={pData?.consultation?.durationMinutes || 45}
                currentUser={
                  currentUser
                    ? { name: currentUser.name, email: currentUser.email, phone: currentUser.phone }
                    : null
                }
              />
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
