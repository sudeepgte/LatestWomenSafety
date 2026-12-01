import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/server/auth/page-guard";
import { getPublicCentre } from "@/server/services/martial-ops-service";
import { formatPaise } from "@/lib/money";
import { labelAgeGroup, labelMode, labelSkill } from "@/lib/martial-arts";
import { ReviewForm } from "@/components/martial/member-panels";
import { AppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser(["MEMBER", "ADMIN", "SUPER_ADMIN"]);
  const { id } = await params;
  try {
    const centre = await getPublicCentre(id);
    return (
      <article className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        <div className="overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#0f172a,#9f1239)]">
          {centre.coverFileId ? <img alt="" src={`/api/media/${centre.coverFileId}`} className="h-64 w-full object-cover" /> : <div className="h-64" />}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="-mt-16 grid h-20 w-20 place-items-center overflow-hidden rounded-2xl border-4 border-white bg-[#fff1f2] text-2xl font-black text-[#f43f5e]">
              {centre.logoFileId ? <img alt="" src={`/api/media/${centre.logoFileId}`} className="h-full w-full object-cover" /> : centre.name.slice(0, 1)}
            </div>
            <div>
              <h1 className="text-3xl font-black text-[#0f172a]">{centre.name}</h1>
              <p className="text-sm text-[#64748b]">
                {centre.city}{centre.state ? `, ${centre.state}` : ""} · Verified centre · {centre.rating === null ? "No reviews yet" : `${centre.rating}/5 (${centre.reviewCount} reviews)`}
              </p>
              <div className="mt-1 flex flex-wrap gap-2 text-xs">
                {centre.womenOnly ? <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 font-semibold text-[#e11d48]">Women-only batches</span> : null}
                {centre.femaleInstructor ? <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">Female instructor reported</span> : null}
              </div>
            </div>
          </div>
          {centre.googleMapsUrl ? (
            <a href={centre.googleMapsUrl} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc]">
              Open Location in Google Maps
            </a>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {centre.disciplines.map((item) => <span key={item} className="rounded-full bg-[#fff1f2] px-3 py-1 text-xs font-bold text-[#9f1239]">{item}</span>)}
        </div>
        <section className="grid gap-4 md:grid-cols-2">
          <Card title="About">{centre.philosophy || centre.bio}</Card>
          <Card title="How we teach">{centre.methodology}</Card>
        </section>
        <section className="grid gap-4 md:grid-cols-2">
          <Card title="Venue & Address">{[centre.address, centre.mapAddress, centre.city, centre.pincode].filter(Boolean).join(", ") || "Address details pending"}</Card>
          <Card title="Hours & Facilities">{`${centre.openDays.join(", ") || "Hours not published"} · ${centre.openTime}–${centre.closeTime}\nFacilities: ${centre.amenities.join(" · ") || "No facilities listed."}`}</Card>
        </section>
        {centre.galleryFileIds && centre.galleryFileIds.length > 0 ? (
          <section className="rounded-2xl bg-white p-5">
            <h2 className="font-bold text-[#0f172a]">Training Facility Gallery</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {centre.galleryFileIds.map((fileId) => (
                <img key={fileId} alt="" src={`/api/media/${fileId}`} className="h-32 w-full rounded-xl object-cover border border-[#e2e8f0]" />
              ))}
            </div>
          </section>
        ) : null}
        <section id="programs" className="space-y-3">
          <h2 className="text-xl font-bold text-[#0f172a]">Programs & Batches</h2>
          {centre.batches.filter((batch) => batch.status !== "CLOSED").length === 0 ? (
            <p className="rounded-2xl bg-white p-5 text-sm text-[#64748b]">No open batches published at this centre right now.</p>
          ) : (
            centre.batches.filter((batch) => batch.status !== "CLOSED").map((batch) => {
              const minorBlocked = batch.ageGroup === "GIRLS_5_12" || batch.ageGroup === "TEEN_13_18";
              const soldOut = batch.seatsRemaining <= 0;
              return (
                <article key={batch.id} className="rounded-2xl border border-[#e2e8f0] bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-[#0f172a]">{batch.name}</h3>
                      <p className="text-sm text-[#64748b]">{batch.discipline} · {batch.instructorName} · {labelSkill(batch.skillLevel)} · {labelAgeGroup(batch.ageGroup)} · {labelMode(batch.trainingMode)}</p>
                      <p className="mt-1 text-sm text-[#334155]">{batch.days.join(", ")} · {batch.startTime}–{batch.endTime} · {batch.seatsRemaining} seats left</p>
                      <p className="mt-1 text-sm font-semibold text-[#0f172a]">{formatPaise(batch.monthlyFeeMinor)} monthly + {formatPaise(batch.admissionFeeMinor)} admission = {formatPaise(batch.totalMinor)} initially</p>
                      {batch.freeTrial ? <p className="mt-1 text-xs text-[#64748b]">One free demonstration can be requested. It does not start a paid enrollment.</p> : null}
                      {minorBlocked ? <p className="mt-1 text-xs font-semibold text-amber-800">Under-18 enrollment is unavailable until guardian consent is approved.</p> : null}
                    </div>
                    {minorBlocked ? (
                      <span className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">Under-18 Unavailable</span>
                    ) : soldOut ? (
                      <span className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600">Batch Full</span>
                    ) : (
                      <Link className="inline-flex rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white" href={`/centres/apply/${batch.id}`}>
                        Apply for enrollment
                      </Link>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
        <section className="rounded-2xl bg-white p-5">
          <h2 className="font-bold text-[#0f172a]">Instructors</h2>
          {centre.instructors.length === 0 ? (
            <p className="mt-2 text-sm text-[#64748b]">The head coach leads training. Additional instructor contact details are not published.</p>
          ) : (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {centre.instructors.map((item) => (
                <div key={item.id} className="rounded-xl border border-[#e2e8f0] p-3 text-sm">
                  <p className="font-bold text-[#0f172a]">{item.name}</p>
                  <p className="text-xs text-[#64748b]">{item.designation} · {item.specialization}</p>
                  {item.experience ? <p className="mt-1 text-xs text-[#334155]">{item.experience}</p> : null}
                </div>
              ))}
            </div>
          )}
        </section>
        <section className="rounded-2xl bg-white p-5">
          <h2 className="font-bold text-[#0f172a]">Reviews</h2>
          {centre.reviews.length === 0 ? (
            <p className="mt-2 text-sm text-[#64748b]">No reviews yet.</p>
          ) : (
            centre.reviews.map((review) => (
              <article key={review.id} className="mt-3 border-t border-[#e2e8f0] pt-3">
                <p className="font-semibold text-[#0f172a]">{review.rating}/5 · {review.author}</p>
                <p className="mt-1 text-sm text-[#334155]">{review.comment}</p>
                {review.reply ? <p className="mt-1 text-sm text-[#64748b]">Centre reply: {review.reply}</p> : null}
              </article>
            ))
          )}
          <ReviewForm centreId={centre.id} />
        </section>
      </article>
    );
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="rounded-2xl bg-white p-5"><h2 className="font-bold text-[#0f172a]">{title}</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#334155]">{children}</p></section>;
}
