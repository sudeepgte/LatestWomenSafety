import Link from "next/link";
import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { getCurrentUser } from "@/server/auth/session";
import { LawyerSlotBooker } from "@/components/forms/lawyer-slot-booker";
import { getPublicLawyer } from "@/server/services/lawyer-service";
import {
  ShieldCheck,
  MapPin,
  GraduationCap,
  Briefcase,
  CheckCircle2,
  Lock,
  Star,
  Languages,
  Clock,
  ArrowLeft,
  Calendar,
} from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  try {
    const lawyer = await getPublicLawyer((await params).id);
    return {
      title: `Adv. ${lawyer.user.name} | Verified Women Lawyer | Fight D Fear`,
      description: lawyer.bio.slice(0, 160),
    };
  } catch {
    return { title: "Lawyer Profile | Fight D Fear" };
  }
}

export default async function LawyerProfileViewPage({ params }: { params: Promise<{ id: string }> }) {
  try {
    const [lawyer, currentUser] = await Promise.all([
      getPublicLawyer((await params).id),
      getCurrentUser(),
    ]);
    const modes = lawyer.modes === "BOTH" ? ["ONLINE", "IN_PERSON"] : [lawyer.modes];
    const pData = (lawyer.professionalData && typeof lawyer.professionalData === "object"
      ? lawyer.professionalData
      : null) as {
      personal?: { avatarFileId?: string; designation?: string; languages?: string[]; chamberPhotoIds?: string[] };
      education?: { qualificationsList?: Array<{ degreeName?: string; university?: string; completionYear?: number }> };
      practice?: { areas?: string[]; clientFocus?: string[]; primary?: string };
      office?: { country?: string; state?: string; city?: string; pinCode?: string; latitude?: string; longitude?: string; facilities?: string[] };
      consultation?: {
        durationMinutes?: number;
        schedule?: Array<{ day: string; enabled: boolean; slots?: Array<{ startTime: string; endTime: string }> }>;
      };
      courts?: { primaryCourts?: string[]; barAssociationMemberships?: string };
    } | null;

    const avatarFileId = pData?.personal?.avatarFileId;
    const chamberPhotoIds = Array.isArray(pData?.personal?.chamberPhotoIds) ? pData.personal.chamberPhotoIds : [];
    const designation = pData?.personal?.designation || "Advocate";
    const languages = Array.isArray(pData?.personal?.languages) ? pData.personal.languages : [];
    const practiceList = Array.isArray(pData?.practice?.areas) && pData.practice.areas.length > 0
      ? pData.practice.areas
      : lawyer.practiceAreas.split(",").map((s) => s.trim()).filter(Boolean);
    const clientFocus = Array.isArray(pData?.practice?.clientFocus) ? pData.practice.clientFocus : [];
    const facilities = Array.isArray(pData?.office?.facilities) ? pData.office.facilities : [];
    const availableDays = Array.isArray(pData?.consultation?.schedule)
      ? pData.consultation.schedule.filter((d) => d.enabled).map((d) => d.day)
      : [];
    const feeOnline = lawyer.feeOnlineMinor > 0 ? lawyer.feeOnlineMinor : lawyer.feeMinor;
    const feeInPerson = lawyer.feeInPersonMinor > 0 ? lawyer.feeInPersonMinor : lawyer.feeMinor;
    const hasCoords = Boolean(pData?.office?.latitude && pData?.office?.longitude);

    return (
      <div className="min-h-screen bg-[var(--page-background)] pb-16">
        {/* EDITORIAL ADVOCATE HEADER */}
        <section className="bg-[var(--navy)] text-white py-10 px-4 sm:px-6 lg:px-8 border-b border-line">
          <div className="mx-auto max-w-6xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link href="/lawyers" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition">
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Search
              </Link>
              <div className="flex items-center gap-2">
                <a href="#book" className="rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-hover)] transition">
                  Book Consultation
                </a>
                <a href="#book" className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20 transition">
                  View Available Slots
                </a>
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-start gap-5">
                {avatarFileId ? (
                  <img
                    src={`/api/files/${avatarFileId}`}
                    alt={lawyer.user.name}
                    className="h-24 w-24 shrink-0 rounded-3xl border-2 border-white/20 object-cover shadow-md"
                  />
                ) : (
                  <div className="grid h-24 w-24 shrink-0 place-items-center rounded-3xl bg-[var(--rose-soft)] text-[var(--primary-button)] font-black text-2xl shadow-md">
                    {lawyer.user.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                  </div>
                )}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5" /> Bar Council Verified
                    </span>
                    <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-amber-300 inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                      {lawyer.reviewCount > 0
                        ? `${lawyer.averageRating.toFixed(1)} (${lawyer.reviewCount} verified reviews)`
                        : "Verified Advocate"}
                    </span>
                  </div>
                  <h1 className="text-3xl font-black text-white sm:text-4xl">
                    {lawyer.user.name.startsWith("Adv.") ? lawyer.user.name : `Adv. ${lawyer.user.name}`}
                  </h1>
                  <p className="text-sm text-rose-300 font-semibold">
                    {designation} · {lawyer.practiceAreas}
                  </p>
                  <div className="text-xs text-slate-300 flex flex-wrap items-center gap-3 pt-1">
                    <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {lawyer.city}{pData?.office?.state ? `, ${pData.office.state}` : ""}</span>
                    <span>·</span>
                    <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {lawyer.experienceYears} Years Practice</span>
                    {languages.length > 0 && (
                      <>
                        <span>·</span>
                        <span className="flex items-center gap-1"><Languages className="h-3.5 w-3.5" /> {languages.join(", ")}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-white/10 p-4 border border-white/15 backdrop-blur-xs text-xs space-y-1.5 min-w-[220px]">
                <span className="text-slate-300 block">Consultation Tariffs</span>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-slate-300">Online Video:</span>
                  <span className="text-lg font-black text-white">{formatPaise(feeOnline)}</span>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-slate-300">In-Person Chamber:</span>
                  <span className="text-lg font-black text-white">{formatPaise(feeInPerson)}</span>
                </div>
                {lawyer.nextAvailableSlot && (
                  <p className="text-[11px] text-emerald-300 pt-1 flex items-center gap-1">
                    <Clock className="h-3 w-3 shrink-0" /> Next: {formatWhen(new Date(lawyer.nextAvailableSlot))}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* MAIN PROFILE BODY & STICKY BOOKING PANEL */}
        <main className="mx-auto max-w-6xl px-4 pt-10">
          <div className="grid gap-8 lg:grid-cols-12">
            {/* LEFT PROFILE EDITORIAL (7 Cols) */}
            <div className="lg:col-span-7 space-y-6">
              {/* A & B. ADVOCATE IDENTITY & LEGAL EXPERTISE */}
              <article className="surface rounded-3xl border border-line p-6 md:p-8 space-y-4">
                <h2 className="text-base font-bold uppercase tracking-wider text-[var(--primary-button)]">Legal Expertise &amp; Biography</h2>
                <p className="text-sm text-[var(--navy)] leading-relaxed whitespace-pre-line">{lawyer.bio}</p>

                <div className="space-y-2 pt-2">
                  <p className="text-xs font-bold text-[var(--navy)] uppercase">Practice Areas &amp; Specializations</p>
                  <div className="flex flex-wrap gap-2">
                    {practiceList.map((area) => (
                      <span key={area} className="rounded-full bg-[var(--rose-soft)] border border-[var(--rose-border)] px-3 py-1 text-xs font-semibold text-[var(--primary-button)]">
                        {area}
                      </span>
                    ))}
                  </div>
                </div>

                {clientFocus.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-bold text-[var(--navy)] uppercase">Client Focus</p>
                    <div className="flex flex-wrap gap-2">
                      {clientFocus.map((cf) => (
                        <span key={cf} className="rounded-xl bg-slate-100 px-3 py-1 text-xs font-semibold text-[var(--navy)]">
                          {cf}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </article>

              {/* LICENSURE & BAR CREDENTIALS */}
              <article className="surface rounded-3xl border border-line p-6 md:p-8 space-y-4">
                <h2 className="text-base font-bold uppercase tracking-wider text-[var(--primary-button)]">Licensure &amp; Bar Credentials</h2>
                <dl className="grid gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded-xl border border-line p-3">
                    <dt className="text-muted text-[10px] uppercase font-bold">Bar Council Enrollment ID</dt>
                    <dd className="mt-1 font-mono font-bold text-[var(--navy)] text-sm">{lawyer.barCouncilId}</dd>
                  </div>
                  <div className="rounded-xl border border-line p-3">
                    <dt className="text-muted text-[10px] uppercase font-bold">Years at the Bar</dt>
                    <dd className="mt-1 font-bold text-[var(--navy)] text-sm">{lawyer.experienceYears} Years</dd>
                  </div>
                  {pData?.consultation?.durationMinutes && (
                    <div className="rounded-xl border border-line p-3">
                      <dt className="text-muted text-[10px] uppercase font-bold">Consultation Duration</dt>
                      <dd className="mt-1 font-bold text-[var(--navy)] text-sm">{pData.consultation.durationMinutes} Minutes</dd>
                    </div>
                  )}
                  {availableDays.length > 0 && (
                    <div className="rounded-xl border border-line p-3">
                      <dt className="text-muted text-[10px] uppercase font-bold">Available Days</dt>
                      <dd className="mt-1 font-bold text-[var(--navy)] text-xs flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-[var(--primary-button)] shrink-0" />
                        {availableDays.join(", ")}
                      </dd>
                    </div>
                  )}
                </dl>
              </article>

              {/* EDUCATION & DEGREES */}
              <article className="surface rounded-3xl border border-line p-6 md:p-8 space-y-4">
                <h2 className="text-base font-bold uppercase tracking-wider text-[var(--primary-button)]">Education &amp; Legal Qualifications</h2>
                <div className="space-y-2">
                  {pData?.education?.qualificationsList && pData.education.qualificationsList.length > 0 ? (
                    pData.education.qualificationsList.map((q, idx) => (
                      <div key={idx} className="flex items-center gap-3 rounded-xl border border-line p-3 text-xs">
                        <GraduationCap className="h-5 w-5 text-[var(--primary-button)] shrink-0" />
                        <div>
                          <p className="font-bold text-[var(--navy)]">{q.degreeName}</p>
                          <p className="text-muted text-[11px]">{q.university} ({q.completionYear})</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center gap-3 rounded-xl border border-line p-3 text-xs">
                      <GraduationCap className="h-5 w-5 text-[var(--primary-button)] shrink-0" />
                      <p className="font-bold text-[var(--navy)]">{lawyer.qualifications}</p>
                    </div>
                  )}
                </div>
              </article>

              {/* C. CHAMBER INFORMATION */}
              <article className="surface rounded-3xl border border-line p-6 md:p-8 space-y-4">
                <h2 className="text-base font-bold uppercase tracking-wider text-[var(--primary-button)]">Chambers / Office Practice</h2>
                <div className="text-xs text-[var(--navy)] space-y-1">
                  <p className="font-semibold">{lawyer.officeAddress}</p>
                  <p className="text-muted">
                    {[lawyer.city, pData?.office?.state, pData?.office?.country, pData?.office?.pinCode].filter(Boolean).join(", ")}
                  </p>
                  {hasCoords && (
                    <a
                      href={`https://maps.google.com/?q=${encodeURIComponent(`${pData?.office?.latitude},${pData?.office?.longitude}`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--primary-button)] font-bold hover:underline pt-1"
                    >
                      <MapPin className="h-3.5 w-3.5" /> View Chamber on Map
                    </a>
                  )}
                </div>

                {facilities.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[var(--navy)] uppercase">Chamber Facilities</p>
                    <div className="flex flex-wrap gap-2">
                      {facilities.map((fac) => (
                        <span key={fac} className="rounded-xl border border-line bg-slate-50 px-3 py-1 text-xs font-medium text-[var(--navy)]">
                          ✓ {fac}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {chamberPhotoIds.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[var(--navy)] uppercase">Chamber Photos</p>
                    <div className="flex flex-wrap gap-2">
                      {chamberPhotoIds.map((fid) => (
                        <img
                          key={fid}
                          src={`/api/files/${fid}`}
                          alt="Advocate chamber"
                          className="h-20 w-28 rounded-xl border border-line object-cover"
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-rose-200 bg-[var(--rose-soft)]/50 p-3 text-xs text-[var(--navy)] flex items-center gap-2">
                  <Lock className="h-4 w-4 text-[var(--primary-button)] shrink-0" />
                  <span>All consultations, communications, and uploaded documents are protected under professional legal privilege.</span>
                </div>
              </article>

              {/* E. RATINGS & VERIFIED CLIENT REVIEWS */}
              <article className="surface rounded-3xl border border-line p-6 md:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold uppercase tracking-wider text-[var(--primary-button)]">Client Ratings &amp; Reviews</h2>
                    <p className="text-xs text-muted mt-0.5">
                      {lawyer.reviewCount > 0
                        ? `${lawyer.averageRating.toFixed(1)} average from ${lawyer.reviewCount} verified completed consultations`
                        : "No verified reviews yet."}
                    </p>
                  </div>
                  {lawyer.reviewCount > 0 && (
                    <div className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-sm font-black text-amber-800">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      {lawyer.averageRating.toFixed(1)} / 5
                    </div>
                  )}
                </div>

                {lawyer.reviewCount > 0 && (
                  <div className="space-y-2">
                    {lawyer.ratingDistribution.map((b) => {
                      const pct = Math.round((b.count / lawyer.reviewCount) * 100);
                      return (
                        <div key={b.rating} className="flex items-center gap-3 text-xs">
                          <span className="w-10 font-semibold text-[var(--navy)]">{b.rating} ★</span>
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="w-12 text-right text-muted">{b.count}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {lawyer.reviews.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-line">
                    {lawyer.reviews.map((rev) => (
                      <div key={rev.id} className="rounded-2xl border border-line bg-white p-4 text-xs space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[var(--navy)]">{rev.author.name}</span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-bold text-amber-700">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> {rev.rating}/5
                          </span>
                        </div>
                        {rev.title && <p className="font-semibold text-[var(--navy)]">{rev.title}</p>}
                        <p className="text-[var(--text-dark)] leading-relaxed">{rev.comment}</p>
                        {rev.doctorReply && (
                          <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)]/40 p-3 space-y-1">
                            <p className="font-bold text-[var(--primary-button)]">Advocate’s Reply</p>
                            <p className="text-[var(--text-dark)]">{rev.doctorReply}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </article>
            </div>

            {/* RIGHT STICKY BOOKING PANEL (5 Cols) */}
            <div id="book" className="lg:col-span-5 relative scroll-mt-24">
              <div className="sticky top-24 surface rounded-3xl border border-[var(--rose-border)] p-6 md:p-8 shadow-sm space-y-6 z-10">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--primary-button)]">Request Consultation</span>
                  <h3 className="mt-1 text-xl font-black text-[var(--navy)]">Select Date &amp; Time</h3>
                  <p className="mt-1 text-xs text-muted">Real-time schedule synchronization. Zero double-booking.</p>
                </div>

                <LawyerSlotBooker
                  slotsUrl={`/api/marketplace/providers/${lawyer.userId}/slots`}
                  bookUrl={`/api/marketplace/providers/${lawyer.userId}/bookings`}
                  modes={modes}
                  lawyerName={lawyer.user.name.startsWith("Adv.") ? lawyer.user.name : `Adv. ${lawyer.user.name}`}
                  lawyerUserId={lawyer.userId}
                  feeOnlineMinor={feeOnline}
                  feeInPersonMinor={feeInPerson}
                  currentUser={
                    currentUser
                      ? { name: currentUser.name, email: currentUser.email, phone: currentUser.phone }
                      : null
                  }
                />

                <div className="border-t border-line pt-4 space-y-2 text-[11px] text-muted">
                  <p className="flex items-center gap-1.5 font-semibold text-[var(--navy)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> 100% Confidential Client Intake
                  </p>
                  <p className="flex items-center gap-1.5 font-semibold text-[var(--navy)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Conflict-of-Interest Screening
                  </p>
                  <p className="flex items-center gap-1.5 font-semibold text-[var(--navy)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Secure Razorpay Verification
                  </p>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}
