import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Award,
  Building2,
  Calendar,
  Clock,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  UserCheck,
  Users,
} from "lucide-react";
import { requirePageUser } from "@/server/auth/page-guard";
import { getPublicCentre } from "@/server/services/martial-ops-service";
import { formatPaise } from "@/lib/money";
import { labelAgeGroup, labelMode, labelSkill } from "@/lib/martial-arts";
import { ReviewForm } from "@/components/martial/member-panels";
import {
  CentreGalleryImage,
  CentreProfileLogo,
} from "@/components/martial/centre-media-image";
import { AppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser(["MEMBER", "ADMIN", "SUPER_ADMIN"]);
  const { id } = await params;
  try {
    const centre = await getPublicCentre(id);
    const fullAddress = [
      centre.address,
      centre.mapAddress,
      centre.district,
      centre.city,
      centre.state,
      centre.pincode,
      centre.country,
    ]
      .filter(Boolean)
      .join(", ");

    return (
      <article className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        {/* Header Card */}
        <div className="overflow-hidden rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <CentreProfileLogo fileId={centre.logoFileId} name={centre.name} />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-black tracking-tight text-[#0f172a] sm:text-3xl">
                      {centre.name}
                    </h1>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" /> Verified Centre
                    </span>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#64748b]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#e11d48]" />
                      {centre.city}
                      {centre.state ? `, ${centre.state}` : ""}
                    </span>
                    {centre.centreType ? (
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5 text-[#64748b]" />
                        {centre.centreType}
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0f172a]">
                      <Star className="h-3.5 w-3.5 fill-[#f59e0b] text-[#f59e0b]" />
                      {centre.rating === null
                        ? "No reviews yet"
                        : `${centre.rating}/5 (${centre.reviewCount} review${centre.reviewCount === 1 ? "" : "s"})`}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {centre.googleMapsUrl ? (
                  <a
                    href={centre.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc]"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#e11d48]" /> Google Maps
                  </a>
                ) : null}
                <Link
                  href="#programs"
                  className="inline-flex items-center rounded-xl bg-[#e11d48] px-4 py-2 text-xs font-bold text-white hover:bg-[#be123c]"
                >
                  View Batches
                </Link>
              </div>
            </div>

            {/* Key Badges & Disciplines */}
            <div className="mt-4 flex flex-wrap gap-2">
              {centre.womenOnly ? (
                <span className="rounded-full bg-[#fff1f2] px-3 py-1 text-xs font-bold text-[#e11d48]">
                  Women-Only Batches
                </span>
              ) : null}
              {centre.femaleInstructor ? (
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  Female Instructor Available
                </span>
              ) : null}
              {centre.disciplines.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-[#fecdd3] bg-[#fff1f2]/70 px-3 py-1 text-xs font-bold text-[#9f1239]"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Complete Trainer & Academy Profile Overview (All Fields Except Documents) */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile
            icon={<UserCheck className="h-4 w-4 text-[#e11d48]" />}
            label="Head Coach / Lead"
            value={centre.ownerName || "Lead Instructor"}
            sub={centre.designation || undefined}
          />
          <StatTile
            icon={<Award className="h-4 w-4 text-[#e11d48]" />}
            label="Established & Affiliation"
            value={centre.yearStarted ? `Since ${centre.yearStarted}` : "Established Academy"}
            sub={centre.affiliation || undefined}
          />
          <StatTile
            icon={<Clock className="h-4 w-4 text-[#e11d48]" />}
            label="Operating Hours"
            value={`${centre.openTime} – ${centre.closeTime}`}
            sub={centre.openDays.length ? centre.openDays.join(", ") : "Schedule via batches"}
          />
          <StatTile
            icon={<Phone className="h-4 w-4 text-[#e11d48]" />}
            label="Contact"
            value={centre.phone || centre.whatsapp || "Contact on booking"}
            sub={
              centre.whatsapp && centre.whatsapp !== centre.phone
                ? `WhatsApp: ${centre.whatsapp}`
                : undefined
            }
          />
        </section>

        {/* About, Philosophy & Teaching Methodology */}
        <section className="grid gap-4 md:grid-cols-2">
          <InfoCard title="About Academy & Philosophy">
            {centre.bio || centre.philosophy ? (
              <div className="space-y-2.5 text-sm leading-relaxed text-[#334155]">
                {centre.bio ? <p>{centre.bio}</p> : null}
                {centre.philosophy && centre.philosophy !== centre.bio ? (
                  <p className="rounded-xl border border-[#f1f5f9] bg-[#f8fafc] p-3 text-xs text-[#475569]">
                    <span className="font-bold text-[#0f172a]">Philosophy: </span>
                    {centre.philosophy}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-[#64748b]">No academy bio provided yet.</p>
            )}
          </InfoCard>

          <InfoCard title="Training Methodology & Approach">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#334155]">
              {centre.methodology || "Structured discipline-based progression and practical training."}
            </p>
          </InfoCard>
        </section>

        {/* Venue Address & Training Audience / Facilities */}
        <section className="grid gap-4 md:grid-cols-2">
          <InfoCard title="Full Venue & Address">
            <div className="space-y-2 text-sm text-[#334155]">
              <p className="font-medium text-[#0f172a]">
                {fullAddress || "Address details pending"}
              </p>
              <dl className="grid grid-cols-2 gap-2 pt-2 text-xs">
                {centre.district ? (
                  <div>
                    <dt className="font-bold uppercase text-[#64748b]">District</dt>
                    <dd className="mt-0.5 text-[#0f172a]">{centre.district}</dd>
                  </div>
                ) : null}
                {centre.city ? (
                  <div>
                    <dt className="font-bold uppercase text-[#64748b]">City</dt>
                    <dd className="mt-0.5 text-[#0f172a]">{centre.city}</dd>
                  </div>
                ) : null}
                {centre.state ? (
                  <div>
                    <dt className="font-bold uppercase text-[#64748b]">State</dt>
                    <dd className="mt-0.5 text-[#0f172a]">{centre.state}</dd>
                  </div>
                ) : null}
                {centre.pincode ? (
                  <div>
                    <dt className="font-bold uppercase text-[#64748b]">Pincode</dt>
                    <dd className="mt-0.5 text-[#0f172a]">{centre.pincode}</dd>
                  </div>
                ) : null}
              </dl>
            </div>
          </InfoCard>

          <InfoCard title="Programs, Audience & Facilities">
            <div className="space-y-3 text-xs">
              {centre.audience.length > 0 ? (
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#64748b]">Target Audience</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {centre.audience.map((a) => (
                      <span key={a} className="rounded-lg bg-[#f8fafc] px-2.5 py-1 font-semibold text-[#0f172a] border border-[#e2e8f0]">
                        {a}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {centre.ageGroups.length > 0 ? (
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#64748b]">Age Groups</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {centre.ageGroups.map((g) => (
                      <span key={g} className="rounded-lg bg-[#fff1f2] px-2.5 py-1 font-semibold text-[#9f1239]">
                        {labelAgeGroup(g)}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {centre.offerings.length > 0 ? (
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#64748b]">Training Offerings</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {centre.offerings.map((o) => (
                      <span key={o} className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-[#334155]">
                        {o}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              <div>
                <p className="font-bold uppercase tracking-wider text-[#64748b]">Facilities &amp; Amenities</p>
                {centre.facilities ? (
                  <p className="mt-1 text-sm text-[#334155]">{centre.facilities}</p>
                ) : null}
                {centre.amenities.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {centre.amenities.map((am) => (
                      <span key={am} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                        {am}
                      </span>
                    ))}
                  </div>
                ) : !centre.facilities ? (
                  <p className="mt-1 text-xs text-[#64748b]">Standard training mats &amp; studio setup.</p>
                ) : null}
              </div>
            </div>
          </InfoCard>
        </section>

        {/* Gallery (broken images hidden gracefully) */}
        {centre.galleryFileIds && centre.galleryFileIds.length > 0 ? (
          <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
            <h2 className="text-base font-black text-[#0f172a]">Training Facility Gallery</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {centre.galleryFileIds.map((fileId) => (
                <CentreGalleryImage key={fileId} fileId={fileId} alt={centre.name} />
              ))}
            </div>
          </section>
        ) : null}

        {/* Programs & Open Batches */}
        <section id="programs" className="space-y-3 rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-[#0f172a]">Programs &amp; Open Batches</h2>
            <span className="text-xs font-bold text-[#64748b]">
              {centre.batches.filter((b) => b.status !== "CLOSED").length} active / upcoming
            </span>
          </div>
          {centre.batches.filter((batch) => batch.status !== "CLOSED").length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-5 text-sm text-[#64748b]">
              No open batches published at this centre right now.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {centre.batches
                .filter((batch) => batch.status !== "CLOSED")
                .map((batch) => {
                  const minorBlocked = batch.ageGroup === "GIRLS_5_12" || batch.ageGroup === "TEEN_13_18";
                  const soldOut = batch.seatsRemaining <= 0;
                  return (
                    <article
                      key={batch.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-bold text-[#e11d48]">
                            {batch.discipline}
                          </span>
                          <span className="text-xs font-bold text-[#64748b]">
                            {batch.seatsRemaining} seats left
                          </span>
                        </div>
                        <h3 className="mt-2 text-base font-black text-[#0f172a]">{batch.name}</h3>
                        <p className="mt-1 text-xs text-[#64748b]">
                          {batch.instructorName} · {labelSkill(batch.skillLevel)} · {labelAgeGroup(batch.ageGroup)} · {labelMode(batch.trainingMode)}
                        </p>
                        <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#334155]">
                          <Calendar className="h-3.5 w-3.5 text-[#e11d48]" />
                          {batch.days.join(", ")} · {batch.startTime}–{batch.endTime}
                        </p>
                        <p className="mt-2 text-sm font-black text-[#0f172a]">
                          {formatPaise(batch.monthlyFeeMinor)}/mo + {formatPaise(batch.admissionFeeMinor)} adm
                        </p>
                        {batch.freeTrial ? (
                          <p className="mt-1 text-[11px] text-[#64748b]">
                            Free trial demonstration available before paid enrollment.
                          </p>
                        ) : null}
                        {minorBlocked ? (
                          <p className="mt-1 text-xs font-semibold text-amber-800">
                            Under-18 enrollment requires guardian consent.
                          </p>
                        ) : null}
                      </div>
                      <div className="mt-4">
                        {minorBlocked ? (
                          <span className="inline-block rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
                            Under-18 Unavailable
                          </span>
                        ) : soldOut ? (
                          <span className="inline-block rounded-xl bg-slate-200 px-3 py-2 text-xs font-bold text-slate-600">
                            Batch Full
                          </span>
                        ) : (
                          <Link
                            className="inline-flex rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white hover:bg-[#e11d48]"
                            href={`/centres/apply/${batch.id}`}
                          >
                            Apply for Enrollment
                          </Link>
                        )}
                      </div>
                    </article>
                  );
                })}
            </div>
          )}
        </section>

        {/* Instructors */}
        <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#e11d48]" />
            <h2 className="text-base font-black text-[#0f172a]">Coaching Team &amp; Instructors</h2>
          </div>
          {centre.instructors.length === 0 ? (
            <p className="mt-2 text-sm text-[#64748b]">
              Led by {centre.ownerName || "the Head Coach"}
              {centre.designation ? ` (${centre.designation})` : ""}.
            </p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {centre.instructors.map((item) => (
                <div key={item.id} className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 text-sm">
                  <p className="font-bold text-[#0f172a]">{item.name}</p>
                  <p className="text-xs font-semibold text-[#e11d48]">
                    {item.designation} · {item.specialization}
                  </p>
                  {item.experience ? <p className="mt-1 text-xs text-[#475569]">{item.experience}</p> : null}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Verified Reviews */}
        <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
          <h2 className="text-base font-black text-[#0f172a]">Verified Student Reviews</h2>
          {centre.reviews.length === 0 ? (
            <p className="mt-2 text-sm text-[#64748b]">No reviews yet.</p>
          ) : (
            <div className="mt-3 space-y-3">
              {centre.reviews.map((review) => (
                <article key={review.id} className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#0f172a]">{review.author}</p>
                    <span className="rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-xs font-bold text-[#92400e]">
                      {review.rating}/5 ★
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#334155]">{review.comment}</p>
                  {review.reply ? (
                    <p className="mt-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs text-[#0f172a]">
                      <span className="font-bold text-emerald-700">Trainer Reply: </span>
                      {review.reply}
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
          )}
          <div className="mt-4">
            <ReviewForm centreId={centre.id} />
          </div>
        </section>
      </article>
    );
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
}

function StatTile({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
        {icon}
        <span>{label}</span>
      </div>
      <p className="mt-2 text-sm font-extrabold text-[#0f172a]">{value}</p>
      {sub ? <p className="mt-0.5 text-xs text-[#64748b]">{sub}</p> : null}
    </div>
  );
}

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
      <h2 className="mb-3 text-base font-black text-[#0f172a]">{title}</h2>
      {children}
    </section>
  );
}
