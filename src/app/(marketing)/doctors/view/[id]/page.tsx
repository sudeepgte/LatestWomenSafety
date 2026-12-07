import { notFound } from "next/navigation";
import {
  MapPin,
  Clock,
  Building,
  GraduationCap,
  Calendar,
  CheckCircle2,
  Lock,
  Star,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { SlotBooker } from "@/components/forms/slot-booker";
import { initials, modeLabel } from "@/components/doctors/ui";
import { DoctorGalleryViewer } from "@/components/doctors/doctor-gallery-viewer";
import { DoctorBioExpandable } from "@/components/doctors/doctor-bio-expandable";
import type { DoctorProfessionalData } from "@/lib/doctor-profile";
import { getCurrentUser } from "@/server/auth/session";
import { doctorSlots, getPublicDoctor } from "@/server/services/doctor-service";
import { getDoctorAvailabilitySnapshot } from "@/server/services/doctor-availability-service";
import { DoctorLiveStatusBadge } from "@/components/doctors/doctor-live-status-badge";
import { AppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const WRAP_TEXT = "min-w-0 max-w-full [overflow-wrap:anywhere] break-words";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const doctor = await getPublicDoctor(id);
    return {
      title: `${doctor.user.name} — ${doctor.specialization} | Fight D Fear`,
      description: `Book consultation with ${doctor.user.name}, verified ${doctor.specialization} in ${doctor.city}.`,
    };
  } catch {
    return { title: "Doctor Profile | Fight D Fear" };
  }
}

export default async function DoctorProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const doctor = await getPublicDoctor(id);
    const sessionUser = await getCurrentUser();
    const pData = doctor.professionalData as DoctorProfessionalData | null;
    const galleryImages = pData?.gallery?.images || [];
    const selectedModes = pData?.consultation?.selectedModes;
    const modes =
      Array.isArray(selectedModes) && selectedModes.length > 0
        ? selectedModes
        : doctor.modes === "BOTH"
          ? ["ONLINE", "IN_PERSON"]
          : [doctor.modes];
    const [open, initialAvailability] = await Promise.all([
      doctorSlots(doctor.userId),
      getDoctorAvailabilitySnapshot(doctor.userId),
    ]);
    const initialSlots = open.map((slot) => ({ start: slot.start.toISOString(), end: slot.end.toISOString() }));
    const ratings = doctor.user.reviewsReceived;
    const average = ratings.length ? ratings.reduce((sum, row) => sum + row.rating, 0) / ratings.length : null;
    const buckets = [5, 4, 3, 2, 1].map((rating) => ratings.filter((row) => row.rating === rating).length);
    const avatarFileId = pData?.personal?.avatarFileId;
    const chatFeeMinor =
      pData?.consultation?.feeChat !== undefined
        ? Math.round(Number(pData.consultation.feeChat) * 100)
        : 0;
    const bioText =
      doctor.bio?.trim() ||
      "Dedicated healthcare professional focused on women’s health, compassionate diagnosis, and preventive patient care.";
    const fullAddress = [
      doctor.clinicAddress,
      pData?.clinic?.district || doctor.city,
      pData?.clinic?.state,
      pData?.clinic?.country,
      pData?.clinic?.pinCode,
    ]
      .filter(Boolean)
      .join(", ");

    return (
      <div className="min-w-0 bg-[#f8fafc] pb-24">
        {/* Breadcrumb strip */}
        <div className="border-b border-line bg-white">
          <div className="mx-auto flex min-w-0 max-w-[1440px] flex-wrap items-center gap-2 px-4 py-3 text-xs text-[var(--text-gray)] md:px-8">
            <a href="/doctors" className="shrink-0 hover:text-[var(--primary-button)] hover:underline">
              Women Doctors
            </a>
            <span className="shrink-0">/</span>
            <span className={`font-semibold text-[var(--navy)] ${WRAP_TEXT}`}>{doctor.user.name}</span>
          </div>
        </div>

        <section className="mx-auto grid w-full min-w-0 max-w-[1440px] gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_400px] md:px-8">
          {/* Main Clinical Details Column */}
          <div className="min-w-0 max-w-full space-y-6">
            {/* 1. Identity & Credentials Header Card */}
            <article className="surface min-w-0 max-w-full p-6 md:p-8 shadow-sm">
              <div className="flex min-w-0 flex-col gap-6 sm:flex-row sm:items-start">
                {avatarFileId ? (
                  <img
                    src={`/api/files/${avatarFileId}`}
                    alt={doctor.user.name}
                    className="h-24 w-24 shrink-0 rounded-3xl border border-line object-cover shadow-md"
                  />
                ) : (
                  <span className="grid h-24 w-24 shrink-0 place-items-center rounded-3xl bg-gradient-to-br from-[var(--navy)] to-[#0b1120] text-3xl font-black text-white shadow-md">
                    {initials(doctor.user.name)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                    <h1 className={`text-2xl font-black text-[var(--navy)] md:text-3xl ${WRAP_TEXT}`}>
                      {doctor.user.name}
                    </h1>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-1 text-xs font-bold text-[var(--success)]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Verified Practitioner</span>
                    </span>
                    <DoctorLiveStatusBadge
                      doctorUserId={doctor.userId}
                      initialStatus={initialAvailability}
                      variant="pill"
                    />
                  </div>
                  <p className={`mt-1 text-base font-bold uppercase tracking-wider text-[var(--primary-button)] ${WRAP_TEXT}`}>
                    {doctor.specialization}
                  </p>

                  <div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-[var(--text-gray)]">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Clock className="h-4 w-4 shrink-0 text-muted" />
                      <span className={WRAP_TEXT}>{doctor.experienceYears} Years Clinical Experience</span>
                    </span>
                    <span className="flex min-w-0 items-center gap-1.5">
                      <MapPin className="h-4 w-4 shrink-0 text-muted" />
                      <span className={WRAP_TEXT}>{doctor.city}</span>
                    </span>
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Calendar className="h-4 w-4 shrink-0 text-muted" />
                      <span className={WRAP_TEXT}>{modeLabel(doctor.modes)}</span>
                    </span>
                  </div>

                  {/* Rating summary chip */}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {average !== null ? (
                      <>
                        <div className="flex items-center gap-1 rounded-lg border border-amber-200/80 bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-800">
                          <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                          <span>{average.toFixed(1)}</span>
                        </div>
                        <span className="text-xs text-[var(--text-gray)]">
                          ({ratings.length} verified {ratings.length === 1 ? "patient review" : "patient reviews"})
                        </span>
                      </>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-slate-50 px-2.5 py-1 text-xs font-semibold text-[var(--text-gray)]">
                        <Star className="h-3.5 w-3.5 text-slate-400" />
                        <span>No reviews yet.</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </article>

            {/* 2. Biography & Clinical Focus */}
            <article className="surface min-w-0 max-w-full p-6 md:p-8 shadow-sm">
              <h2 className="text-lg font-bold text-[var(--navy)]">Clinical Background & Practice</h2>
              <DoctorBioExpandable bio={bioText} />

              <div className="mt-8 grid min-w-0 gap-6 border-t border-line/80 pt-6 sm:grid-cols-2">
                <div className="min-w-0 max-w-full">
                  <div className="flex items-center gap-2 text-sm font-bold text-[var(--navy)]">
                    <GraduationCap className="h-4 w-4 shrink-0 text-[var(--primary-button)]" />
                    <span>Education & Qualifications</span>
                  </div>
                  <p className={`mt-2 text-xs leading-relaxed text-[var(--text-dark)] ${WRAP_TEXT}`}>
                    {doctor.qualifications}
                  </p>
                  <p className={`mt-1.5 text-[11px] font-semibold text-[var(--text-gray)] ${WRAP_TEXT}`}>
                    Council Reg: {doctor.registrationNumber}
                  </p>
                </div>

                <div className="min-w-0 max-w-full">
                  <div className="flex items-center gap-2 text-sm font-bold text-[var(--navy)]">
                    <Building className="h-4 w-4 shrink-0 text-[var(--primary-button)]" />
                    <span>Affiliated Clinic & Hospital</span>
                  </div>
                  <p className={`mt-2 text-xs font-bold text-[var(--navy)] ${WRAP_TEXT}`}>{doctor.clinicName}</p>
                  <p className={`mt-0.5 text-xs leading-relaxed text-[var(--text-gray)] ${WRAP_TEXT}`}>
                    {fullAddress}
                  </p>
                  {pData?.clinic?.googleMapsUrl ? (
                    <a
                      href={pData.clinic.googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`mt-1.5 inline-block text-xs font-semibold text-[var(--primary-button)] hover:underline ${WRAP_TEXT}`}
                    >
                      View Clinic on Google Maps →
                    </a>
                  ) : null}
                </div>
              </div>

              {(pData?.personal?.languages?.length || pData?.specialization?.services?.length || pData?.consultation?.schedule?.length) ? (
                <div className="mt-6 grid min-w-0 gap-6 border-t border-line/80 pt-6 text-xs sm:grid-cols-2">
                  <div className="min-w-0 max-w-full">
                    <p className="font-bold text-[var(--navy)]">Languages & Services</p>
                    {pData?.personal?.languages?.length ? (
                      <p className={`mt-1.5 leading-relaxed text-[var(--text-gray)] ${WRAP_TEXT}`}>
                        <strong>Languages:</strong> {pData.personal.languages.join(", ")}
                      </p>
                    ) : null}
                    {pData?.specialization?.services?.length ? (
                      <p className={`mt-1 leading-relaxed text-[var(--text-gray)] ${WRAP_TEXT}`}>
                        <strong>Services:</strong> {pData.specialization.services.join(", ")}
                      </p>
                    ) : null}
                    {pData?.consultation?.emergencyAvailable ? (
                      <span className="mt-2 inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        Emergency / Instant Consultation Available
                      </span>
                    ) : null}
                  </div>
                  <div className="min-w-0 max-w-full">
                    <p className="font-bold text-[var(--navy)]">Weekly Availability & Timings</p>
                    <p className={`mt-1 text-[var(--text-gray)] ${WRAP_TEXT}`}>
                      Slot Duration: {pData?.consultation?.durationMinutes ?? 30} min
                      {pData?.consultation?.breakStart && pData?.consultation?.breakEnd
                        ? ` · Break: ${pData.consultation.breakStart}–${pData.consultation.breakEnd}`
                        : ""}
                    </p>
                    {pData?.consultation?.schedule?.filter((d) => d.enabled).map((d) => (
                      <p key={d.day} className={`mt-0.5 text-[var(--text-gray)] ${WRAP_TEXT}`}>
                        <strong>{d.day.slice(0, 3)}:</strong> {d.slots.map((s) => `${s.startTime}–${s.endTime}`).join(", ")}
                      </p>
                    ))}
                  </div>
                </div>
              ) : null}
            </article>

            {/* 3. Fee Breakdown Cards */}
            <article className="surface min-w-0 max-w-full p-6 md:p-8 shadow-sm">
              <h2 className="text-lg font-bold text-[var(--navy)]">Consultation Fees & Modalities</h2>
              <div className="mt-4 grid min-w-0 gap-4 sm:grid-cols-2">
                <div className="min-w-0 max-w-full rounded-2xl border border-line bg-[#f8fafc] p-4.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-gray)]">Online Video / Chat</span>
                    <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">Telemedicine</span>
                  </div>
                  <p className="mt-2 text-2xl font-black text-[var(--navy)]">{formatPaise(doctor.feeOnlineMinor)}</p>
                  <p className="mt-1 text-xs text-[var(--text-gray)]">Private video consultation and encrypted pre-consultation messaging.</p>
                </div>

                <div className="min-w-0 max-w-full rounded-2xl border border-line bg-[#f8fafc] p-4.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-gray)]">In-Person Clinic Visit</span>
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Clinic</span>
                  </div>
                  <p className="mt-2 text-2xl font-black text-[var(--navy)]">{formatPaise(doctor.feeInPersonMinor)}</p>
                  <p className={`mt-1 text-xs text-[var(--text-gray)] ${WRAP_TEXT}`}>
                    Physical consultation at {doctor.clinicName}.
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-start gap-2 text-xs text-[var(--text-gray)]">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" />
                <span>Zero hidden booking charges. Appointment confirmation generates an itemized tax invoice.</span>
              </div>
            </article>

            {/* 3b. Hospital / Clinic Gallery (Authenticated Members Only) */}
            {sessionUser && galleryImages.length > 0 ? (
              <DoctorGalleryViewer images={galleryImages} clinicName={doctor.clinicName} />
            ) : null}

            {/* 4. Verified Patient Reviews */}
            <article className="surface min-w-0 max-w-full p-6 md:p-8 shadow-sm" id="reviews">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                <h2 className="text-lg font-bold text-[var(--navy)]">Patient Feedback & Reviews</h2>
                <span className="text-xs font-semibold text-[var(--text-gray)]">100% Verified Patients Only</span>
              </div>

              <div className="mt-6 grid min-w-0 items-center gap-6 sm:grid-cols-12">
                <div className="min-w-0 text-center sm:col-span-4 sm:border-r sm:border-line sm:pr-6">
                  {average !== null ? (
                    <>
                      <p className="text-4xl font-black text-[var(--navy)]">{average.toFixed(1)}</p>
                      <div className="mt-2 flex justify-center gap-1 text-amber-400">
                        {[1, 2, 3, 4, 5].map((i) => (
                          <Star
                            key={i}
                            className={`h-4 w-4 ${
                              i <= Math.round(average) ? "fill-amber-400 text-amber-400" : "text-slate-300"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-gray)]">
                        {ratings.length} {ratings.length === 1 ? "Total Review" : "Total Reviews"}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-base font-bold text-[var(--navy)]">No reviews yet.</p>
                      <div className="mt-2 flex justify-center gap-1 text-slate-300">
                        {[1, 2, 3, 4, 5].map((i) => (
                          <Star key={i} className="h-4 w-4" />
                        ))}
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-gray)]">0 Total Reviews</p>
                    </>
                  )}
                </div>

                <div className="min-w-0 space-y-1.5 sm:col-span-8">
                  {buckets.map((count, index) => (
                    <div key={5 - index} className="grid grid-cols-[55px_minmax(0,1fr)_30px] items-center gap-3 text-xs font-semibold">
                      <span className="text-[var(--text-gray)]">{5 - index} Star</span>
                      <span className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <span
                          className="block h-full rounded-full bg-amber-400"
                          style={{ width: ratings.length ? `${(count / ratings.length) * 100}%` : "0%" }}
                        />
                      </span>
                      <span className="text-right text-muted">{count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-8 space-y-3">
                {ratings.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[var(--text-gray)]">
                    No reviews yet. Only members who complete a consultation can leave feedback.
                  </p>
                ) : (
                  ratings.map((review) => (
                    <blockquote key={review.id} className="min-w-0 max-w-full space-y-2 rounded-xl border border-line bg-[#f8fafc] p-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[var(--navy)]">
                        <span className={WRAP_TEXT}>{review.author.name}</span>
                        <div className="flex shrink-0 items-center gap-1 text-amber-500">
                          <Star className="h-3 w-3 fill-amber-500" />
                          <span>{review.rating}.0</span>
                        </div>
                      </div>
                      {review.title ? <p className={`font-semibold text-[var(--navy)] ${WRAP_TEXT}`}>{review.title}</p> : null}
                      <p className={`whitespace-pre-wrap leading-relaxed text-[var(--text-dark)] ${WRAP_TEXT}`}>
                        {review.comment}
                      </p>
                      {review.doctorReply ? (
                        <div className={`whitespace-pre-wrap rounded-lg border border-[var(--rose-border)] bg-[var(--rose-soft)]/50 p-2.5 text-[11px] text-[var(--navy)] ${WRAP_TEXT}`}>
                          <span className="font-bold text-[var(--primary-button)]">Doctor’s Reply:</span>{" "}
                          {review.doctorReply}
                        </div>
                      ) : null}
                    </blockquote>
                  ))
                )}
              </div>
            </article>
          </div>

          {/* Sticky Booking Column */}
          <div className="min-w-0 max-w-full lg:sticky lg:top-24 lg:self-start">
            <div className="min-w-0 max-w-full rounded-3xl border border-[var(--rose-border)] bg-white p-6 shadow-md">
              <SlotBooker
                slotsUrl={`/api/doctors/${doctor.userId}/slots`}
                bookUrl={`/api/doctors/${doctor.userId}/appointments`}
                modes={modes}
                initialSlots={initialSlots}
                doctorUserId={doctor.userId}
                initialAvailability={initialAvailability}
                doctorInfo={{
                  name: doctor.user.name,
                  avatarFileId,
                  specialization: doctor.specialization,
                  clinicName: doctor.clinicName,
                  clinicAddress: `${doctor.clinicName}, ${doctor.clinicAddress}, ${doctor.city}`,
                  feeInPersonMinor: doctor.feeInPersonMinor,
                  feeOnlineMinor: doctor.feeOnlineMinor,
                  feeChatMinor: chatFeeMinor,
                  durationMinutes: pData?.consultation?.durationMinutes ? Number(pData.consultation.durationMinutes) : 30,
                }}
              />
            </div>
          </div>
        </section>
      </div>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}
