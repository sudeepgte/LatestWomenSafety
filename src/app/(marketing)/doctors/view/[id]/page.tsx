import { notFound } from "next/navigation";
import {
  ShieldCheck,
  MapPin,
  Clock,
  Building,
  GraduationCap,
  Calendar,
  CheckCircle2,
  Lock,
  Star,
  FileCheck2,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { SlotBooker } from "@/components/forms/slot-booker";
import { initials, modeLabel } from "@/components/doctors/ui";
import { doctorSlots, getPublicDoctor } from "@/server/services/doctor-service";
import { AppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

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
    const modes = doctor.modes === "BOTH" ? ["ONLINE", "IN_PERSON"] : [doctor.modes];
    const open = await doctorSlots(doctor.userId);
    const initialSlots = open.map((slot) => ({ start: slot.start.toISOString(), end: slot.end.toISOString() }));
    const ratings = doctor.user.reviewsReceived;
    const average = ratings.length ? ratings.reduce((sum, row) => sum + row.rating, 0) / ratings.length : null;
    const buckets = [5, 4, 3, 2, 1].map((rating) => ratings.filter((row) => row.rating === rating).length);

    return (
      <div className="bg-[#f8fafc] pb-24">
        {/* Breadcrumb strip */}
        <div className="border-b border-line bg-white">
          <div className="mx-auto flex max-w-[1440px] items-center gap-2 px-4 py-3 text-xs text-[var(--text-gray)] md:px-8">
            <a href="/doctors" className="hover:text-[var(--primary-button)] hover:underline">Women Doctors</a>
            <span>/</span>
            <span className="font-semibold text-[var(--navy)]">{doctor.user.name}</span>
          </div>
        </div>

        <section className="mx-auto grid w-full max-w-[1440px] gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_400px] md:px-8">
          {/* Main Clinical Details Column */}
          <div className="space-y-6">
            {/* 1. Identity & Credentials Header Card */}
            <article className="surface p-6 md:p-8 shadow-sm">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                <span className="grid h-24 w-24 shrink-0 place-items-center rounded-3xl bg-gradient-to-br from-[var(--navy)] to-[#0b1120] text-3xl font-black text-white shadow-md">
                  {initials(doctor.user.name)}
                </span>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl font-black text-[var(--navy)] md:text-3xl">{doctor.user.name}</h1>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-1 text-xs font-bold text-[var(--success)]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Verified Practitioner</span>
                    </span>
                  </div>
                  <p className="mt-1 text-base font-bold text-[var(--primary-button)] uppercase tracking-wider">
                    {doctor.specialization}
                  </p>
                  
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-[var(--text-gray)]">
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-muted" />
                      <span>{doctor.experienceYears} Years Clinical Experience</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-muted" />
                      <span>{doctor.city}</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-muted" />
                      <span>{modeLabel(doctor.modes)}</span>
                    </span>
                  </div>

                  {/* Rating summary chip */}
                  <div className="mt-4 flex items-center gap-2">
                    <div className="flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200/80 px-2.5 py-1 text-xs font-extrabold text-amber-800">
                      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      <span>{average === null ? "5.0" : average.toFixed(1)}</span>
                    </div>
                    <span className="text-xs text-[var(--text-gray)]">
                      ({ratings.length} verified {ratings.length === 1 ? "patient review" : "patient reviews"})
                    </span>
                  </div>
                </div>
              </div>
            </article>

            {/* 2. Biography & Clinical Focus */}
            <article className="surface p-6 md:p-8 shadow-sm">
              <h2 className="text-lg font-bold text-[var(--navy)]">Clinical Background & Practice</h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-dark)] whitespace-pre-line">
                {doctor.bio || "Dedicated healthcare professional focused on women’s health, compassionate diagnosis, and preventive patient care."}
              </p>

              <div className="mt-8 border-t border-line/80 pt-6 grid gap-6 sm:grid-cols-2">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-[var(--navy)]">
                    <GraduationCap className="h-4 w-4 text-[var(--primary-button)]" />
                    <span>Education & Qualifications</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-dark)]">{doctor.qualifications}</p>
                  <p className="mt-1.5 text-[11px] font-semibold text-[var(--text-gray)]">Council Reg: {doctor.registrationNumber}</p>
                </div>

                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-[var(--navy)]">
                    <Building className="h-4 w-4 text-[var(--primary-button)]" />
                    <span>Affiliated Clinic & Hospital</span>
                  </div>
                  <p className="mt-2 text-xs font-bold text-[var(--navy)]">{doctor.clinicName}</p>
                  <p className="mt-0.5 text-xs text-[var(--text-gray)]">{doctor.clinicAddress ? `${doctor.clinicAddress.replace(/,\s*$/, "")}, ` : ""}{doctor.city}</p>
                </div>
              </div>
            </article>

            {/* 3. Fee Breakdown Cards */}
            <article className="surface p-6 md:p-8 shadow-sm">
              <h2 className="text-lg font-bold text-[var(--navy)]">Consultation Fees & Modalities</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-line bg-[#f8fafc] p-4.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--text-gray)] uppercase tracking-wider">Online Video / Chat</span>
                    <span className="rounded-full bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 text-[10px] font-bold">Telemedicine</span>
                  </div>
                  <p className="mt-2 text-2xl font-black text-[var(--navy)]">{formatPaise(doctor.feeOnlineMinor)}</p>
                  <p className="mt-1 text-xs text-[var(--text-gray)]">Private video consultation and encrypted pre-consultation messaging.</p>
                </div>

                <div className="rounded-2xl border border-line bg-[#f8fafc] p-4.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--text-gray)] uppercase tracking-wider">In-Person Clinic Visit</span>
                    <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold">Clinic</span>
                  </div>
                  <p className="mt-2 text-2xl font-black text-[var(--navy)]">{formatPaise(doctor.feeInPersonMinor)}</p>
                  <p className="mt-1 text-xs text-[var(--text-gray)]">Physical consultation at {doctor.clinicName}.</p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 text-xs text-[var(--text-gray)]">
                <Lock className="h-3.5 w-3.5 text-muted shrink-0" />
                <span>Zero hidden booking charges. Appointment confirmation generates an itemized tax invoice.</span>
              </div>
            </article>

            {/* 4. Verified Patient Reviews */}
            <article className="surface p-6 md:p-8 shadow-sm" id="reviews">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <h2 className="text-lg font-bold text-[var(--navy)]">Patient Feedback & Reviews</h2>
                <span className="text-xs font-semibold text-[var(--text-gray)]">100% Verified Patients Only</span>
              </div>

              <div className="mt-6 grid items-center gap-6 sm:grid-cols-12">
                <div className="sm:col-span-4 text-center sm:border-r sm:border-line sm:pr-6">
                  <p className="text-4xl font-black text-[var(--navy)]">{average === null ? "5.0" : average.toFixed(1)}</p>
                  <div className="mt-2 flex justify-center gap-1 text-amber-400">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} className="h-4 w-4 fill-amber-400" />
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-gray)]">{ratings.length} Total Reviews</p>
                </div>

                <div className="sm:col-span-8 space-y-1.5">
                  {buckets.map((count, index) => (
                    <div key={5 - index} className="grid grid-cols-[55px_1fr_30px] items-center gap-3 text-xs font-semibold">
                      <span className="text-[var(--text-gray)]">{5 - index} Star</span>
                      <span className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <span
                          className="block h-full bg-amber-400 rounded-full"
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
                  <p className="text-center text-xs text-[var(--text-gray)] py-4">No reviews yet. Only members who complete a consultation can leave feedback.</p>
                ) : (
                  ratings.map((review) => (
                    <blockquote key={review.id} className="rounded-xl border border-line bg-[#f8fafc] p-4 text-xs">
                      <div className="flex items-center justify-between font-bold text-[var(--navy)]">
                        <span>{review.author.name}</span>
                        <div className="flex items-center gap-1 text-amber-500">
                          <Star className="h-3 w-3 fill-amber-500" />
                          <span>{review.rating}.0</span>
                        </div>
                      </div>
                      <p className="mt-2 leading-relaxed text-[var(--text-dark)]">{review.comment}</p>
                    </blockquote>
                  ))
                )}
              </div>
            </article>
          </div>

          {/* Sticky Booking Column */}
          <div className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-3xl border border-[var(--rose-border)] bg-white p-6 shadow-md">
              <SlotBooker
                slotsUrl={`/api/doctors/${doctor.userId}/slots`}
                bookUrl={`/api/doctors/${doctor.userId}/appointments`}
                modes={modes}
                initialSlots={initialSlots}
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
