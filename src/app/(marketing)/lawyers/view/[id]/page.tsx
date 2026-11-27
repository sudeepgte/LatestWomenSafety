import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { LawyerSlotBooker } from "@/components/forms/lawyer-slot-booker";
import { getPublicLawyer } from "@/server/services/lawyer-service";
import {
  ShieldCheck,
  MapPin,
  GraduationCap,
  Briefcase,
  CheckCircle2,
  Lock,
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
    const lawyer = await getPublicLawyer((await params).id);
    const modes = lawyer.modes === "BOTH" ? ["ONLINE", "IN_PERSON"] : [lawyer.modes];
    const pData = (lawyer.professionalData && typeof lawyer.professionalData === "object"
      ? lawyer.professionalData
      : null) as {
      education?: { qualificationsList?: Array<{ degreeName?: string; university?: string; completionYear?: number }> };
      courts?: { primaryCourts?: string[]; barAssociationMemberships?: string };
    } | null;

    return (
      <div className="min-h-screen bg-[var(--page-background)] pb-16">
        {/* EDITORIAL ADVOCATE HEADER */}
        <section className="bg-[var(--navy)] text-white py-12 px-4 sm:px-6 lg:px-8 border-b border-line">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-start gap-5">
                <div className="grid h-20 w-20 shrink-0 place-items-center rounded-3xl bg-[var(--rose-soft)] text-[var(--primary-button)] font-black text-2xl shadow-md">
                  {lawyer.user.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5" /> Bar Council Verified
                    </span>
                    {lawyer.isDemo && (
                      <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                        Demo Advocate
                      </span>
                    )}
                  </div>
                  <h1 className="text-3xl font-black text-white sm:text-4xl">
                    <span className="text-white">
                      {lawyer.user.name.startsWith("Adv.") ? lawyer.user.name : `Adv. ${lawyer.user.name}`}
                    </span>
                  </h1>
                  <p className="text-sm text-rose-300 font-semibold">{lawyer.practiceAreas}</p>
                  <p className="text-xs text-slate-300 flex items-center gap-3 pt-1">
                    <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {lawyer.city}</span>
                    <span>·</span>
                    <span className="flex items-center gap-1"><Briefcase className="h-3 w-3" /> {lawyer.experienceYears} Years Practice</span>
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white/10 p-4 border border-white/15 backdrop-blur-xs text-xs space-y-1">
                <span className="text-slate-300 block">Consultation Tariff</span>
                <p className="text-2xl font-black text-white">
                  {formatPaise(lawyer.feeOnlineMinor > 0 ? lawyer.feeOnlineMinor : lawyer.feeMinor)}
                </p>
                <p className="text-[10px] text-slate-400">Strictly confidential & encrypted</p>
              </div>
            </div>
          </div>
        </section>

        {/* MAIN PROFILE BODY & STICKY BOOKING PANEL */}
        <main className="mx-auto max-w-6xl px-4 pt-10">
          <div className="grid gap-8 lg:grid-cols-12">
            {/* LEFT PROFILE EDITORIAL (7 Cols) */}
            <div className="lg:col-span-7 space-y-6">
              {/* 1. PROFESSIONAL BIOGRAPHY */}
              <article className="surface rounded-3xl border border-line p-6 md:p-8 space-y-3">
                <h2 className="text-base font-bold uppercase tracking-wider text-[var(--primary-button)]">Professional Biography</h2>
                <p className="text-sm text-[var(--navy)] leading-relaxed whitespace-pre-line">
                  {lawyer.bio}
                </p>
              </article>

              {/* 2. BAR ENROLLMENT & CREDENTIALS */}
              <article className="surface rounded-3xl border border-line p-6 md:p-8 space-y-4">
                <h2 className="text-base font-bold uppercase tracking-wider text-[var(--primary-button)]">Licensure & Bar Credentials</h2>
                <dl className="grid gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded-xl border border-line p-3">
                    <dt className="text-muted text-[10px] uppercase font-bold">Bar Council Registration</dt>
                    <dd className="mt-1 font-mono font-bold text-[var(--navy)] text-sm">{lawyer.barCouncilId}</dd>
                  </div>
                  <div className="rounded-xl border border-line p-3">
                    <dt className="text-muted text-[10px] uppercase font-bold">Years at the Bar</dt>
                    <dd className="mt-1 font-bold text-[var(--navy)] text-sm">{lawyer.experienceYears} Years</dd>
                  </div>
                </dl>
              </article>

              {/* 3. EDUCATION & DEGREES */}
              <article className="surface rounded-3xl border border-line p-6 md:p-8 space-y-4">
                <h2 className="text-base font-bold uppercase tracking-wider text-[var(--primary-button)]">Education & Legal Qualifications</h2>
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

              {/* 4. COURTS & JURISDICTIONS */}
              {pData?.courts?.primaryCourts && pData.courts.primaryCourts.length > 0 && (
                <article className="surface rounded-3xl border border-line p-6 md:p-8 space-y-4">
                  <h2 className="text-base font-bold uppercase tracking-wider text-[var(--primary-button)]">Courts & Jurisdictions</h2>
                  <div className="flex flex-wrap gap-2">
                    {pData.courts.primaryCourts.map((c) => (
                      <span key={c} className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-[var(--navy)]">
                        {c}
                      </span>
                    ))}
                  </div>
                  {pData.courts.barAssociationMemberships && (
                    <p className="text-xs text-muted pt-2 border-t border-line">
                      <strong>Bar Associations:</strong> {pData.courts.barAssociationMemberships}
                    </p>
                  )}
                </article>
              )}

              {/* 5. CHAMBER LOCATION */}
              <article className="surface rounded-3xl border border-line p-6 md:p-8 space-y-3">
                <h2 className="text-base font-bold uppercase tracking-wider text-[var(--primary-button)]">Chambers / Office Practice</h2>
                <p className="text-xs text-[var(--navy)] leading-relaxed">
                  {lawyer.officeAddress}, {lawyer.city}
                </p>
                <div className="rounded-xl border border-rose-200 bg-[var(--rose-soft)]/50 p-3 text-xs text-[var(--navy)] flex items-center gap-2">
                  <Lock className="h-4 w-4 text-[var(--primary-button)] shrink-0" />
                  <span>All consultations, communications, and uploaded documents are protected under professional legal privilege.</span>
                </div>
              </article>
            </div>

            {/* RIGHT STICKY BOOKING PANEL (5 Cols) */}
            <div className="lg:col-span-5 relative">
              <div className="sticky top-24 surface rounded-3xl border border-[var(--rose-border)] p-6 md:p-8 shadow-sm space-y-6 z-10">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--primary-button)]">Request Consultation</span>
                  <h3 className="mt-1 text-xl font-black text-[var(--navy)]">Select Date & Time</h3>
                  <p className="mt-1 text-xs text-muted">Real-time schedule synchronization. Zero double-booking.</p>
                </div>

                <LawyerSlotBooker
                  slotsUrl={`/api/marketplace/providers/${lawyer.userId}/slots`}
                  bookUrl={`/api/marketplace/providers/${lawyer.userId}/bookings`}
                  modes={modes}
                />

                <div className="border-t border-line pt-4 space-y-2 text-[11px] text-muted">
                  <p className="flex items-center gap-1.5 font-semibold text-[var(--navy)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> 100% Confidential Client Intake
                  </p>
                  <p className="flex items-center gap-1.5 font-semibold text-[var(--navy)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Conflict-of-Interest Screening
                  </p>
                  <p className="flex items-center gap-1.5 font-semibold text-[var(--navy)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Free Cancellation up to 4 Hours Prior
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
