import Link from "next/link";
import { Star } from "lucide-react";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { myReviews } from "@/server/services/review-service";
import { initials, modeLabel } from "@/components/doctors/ui";
import type { DoctorProfessionalData } from "@/lib/doctor-profile";

export const dynamic = "force-dynamic";

export default async function MemberReviewsPage() {
  const user = await requirePageUser(["MEMBER"]);
  const reviews = await myReviews(user.id);

  return (
    <section className="mx-auto max-w-4xl space-y-5">
      <div>
        <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">
          Feedback History
        </p>
        <h1 className="page-title mt-1">My Reviews</h1>
        <p className="mt-1 text-sm text-muted">
          Reviews can be submitted after a consultation is marked completed.
        </p>
      </div>

      {reviews.length === 0 ? (
        <div className="surface p-6 text-center text-sm text-muted">
          <p>You have not submitted any reviews yet.</p>
          <Link href="/doctors/myAppointments?tab=completed" className="bg-brand mt-4 inline-flex text-xs font-bold">
            View Completed Appointments
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {reviews.map((review) => {
            const isLawyer = review.module === "LAWYERS";
            const docAvatar = (
              review.subject.doctorProfile?.professionalData as DoctorProfessionalData | null
            )?.personal?.avatarFileId;
            const lawAvatar = (
              review.subject.lawyerProfile?.professionalData as { personal?: { avatarFileId?: string } } | null
            )?.personal?.avatarFileId;
            const avatarId = isLawyer ? lawAvatar : docAvatar;

            return (
              <article key={review.id} className="surface p-5 space-y-3 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {avatarId ? (
                      <img
                        src={`/api/files/${avatarId}`}
                        alt={review.subject.name}
                        className="h-12 w-12 rounded-xl border border-line object-cover"
                      />
                    ) : (
                      <span className="grid h-12 w-12 place-items-center rounded-xl bg-[var(--navy)] text-xs font-bold text-white">
                        {initials(review.subject.name)}
                      </span>
                    )}
                    <div>
                      <p className="font-bold text-[var(--navy)]">{review.subject.name}</p>
                      <p className="text-xs text-muted">
                        {isLawyer
                          ? review.subject.lawyerProfile?.practiceAreas || "Legal Advocate"
                          : review.subject.doctorProfile?.specialization || "Specialist"}
                        {review.booking ? ` · ${modeLabel(review.booking.mode)} · ${formatWhen(review.booking.startsAt)}` : ""}
                      </p>
                      {review.bookingId ? (
                        <p className="font-mono text-[11px] text-muted">Appt ID: {review.bookingId}</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      <span>{review.rating} / 5</span>
                    </span>
                    <p className="mt-1 text-[11px] text-muted">
                      Submitted {review.createdAt.toLocaleDateString("en-IN")}
                    </p>
                  </div>
                </div>

                {review.title ? (
                  <p className="font-semibold text-[var(--navy)]">{review.title}</p>
                ) : null}
                <p className="text-[var(--text-dark)] leading-6">{review.comment}</p>

                {review.doctorReply ? (
                  <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)]/50 p-3.5 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--primary-button)]">
                        {isLawyer ? "Advocate’s Reply" : "Doctor’s Reply"}
                      </span>
                      {review.doctorRepliedAt ? (
                        <span className="text-muted">
                          {review.doctorRepliedAt.toLocaleDateString("en-IN")}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[var(--text-dark)] leading-relaxed">{review.doctorReply}</p>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
