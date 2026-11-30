import Link from "next/link";
import { formatWhen } from "@/lib/time";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { myConsultations } from "@/server/services/lawyer-service";
import { CancelButton } from "@/components/forms/cancel-button";
import { ReviewForm } from "@/components/forms/review-form";
import { Scale, Calendar, MessageSquare, Briefcase, CreditCard, Star } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Legal Consultations | Fight D Fear",
};

function paymentStatusLabel(item: Awaited<ReturnType<typeof myConsultations>>[number]) {
  if (item.amountMinor === 0) return "Free (₹0)";
  const refundStatus = item.paymentOrder?.refunds?.[0]?.status;
  if (refundStatus === "PENDING") return "Refund Pending";
  if (refundStatus === "REFUNDED" || item.paymentOrder?.status === "REFUNDED") return "Refunded";
  if (item.paymentOrder?.status === "PAID") return "Paid";
  if (item.paymentOrder?.status === "FAILED") return "Payment Failed";
  if (item.paymentOrder?.status === "PENDING" || item.paymentOrder?.status === "CREATED") return "Pending";
  return "Unpaid";
}

export default async function MemberLegalConsultationsPage() {
  const user = await requirePageUser(["MEMBER"]);
  const items = await myConsultations(user.id);

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
            <Scale className="h-3.5 w-3.5" /> CONFIDENTIAL LEGAL COUNSEL
          </div>
          <h1 className="mt-2 text-3xl font-black text-[var(--navy)]">My Legal Appointments</h1>
          <p className="mt-1 text-sm text-muted">
            Track your scheduled advocate consultations, payment statuses, legal matter files, and verified reviews.
          </p>
        </div>
        <Link
          href="/lawyers"
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-hover)] transition"
        >
          Find an Advocate
        </Link>
      </div>

      <div className="surface rounded-3xl border border-line overflow-hidden">
        {items.length === 0 ? (
          <div className="p-12 text-center text-xs text-muted space-y-3">
            <Scale className="mx-auto h-12 w-12 text-slate-300" />
            <h3 className="text-base font-bold text-[var(--navy)]">No legal consultations scheduled yet</h3>
            <p className="max-w-md mx-auto text-xs text-muted">
              Connect confidentially with verified women lawyers specializing in family law, domestic violence protection, workplace harassment, and civil remedies.
            </p>
            <div className="pt-2">
              <Link
                href="/lawyers"
                className="inline-block rounded-xl bg-[var(--primary-button)] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-hover)]"
              >
                Browse Verified Advocates →
              </Link>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-line text-xs">
            {items.map((item) => {
              const pd = (item.provider.lawyerProfile?.professionalData &&
              typeof item.provider.lawyerProfile.professionalData === "object"
                ? item.provider.lawyerProfile.professionalData
                : null) as { personal?: { avatarFileId?: string } } | null;
              const avatarFileId = pd?.personal?.avatarFileId;
              const payLabel = paymentStatusLabel(item);
              const lawyerDisplayName = item.provider.name.startsWith("Adv.")
                ? item.provider.name
                : `Adv. ${item.provider.name}`;

              return (
                <div key={item.id} className="p-5 space-y-3 hover:bg-slate-50/70 transition">
                  <div className="sm:flex sm:items-start sm:justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      {avatarFileId ? (
                        <img
                          src={`/api/files/${avatarFileId}`}
                          alt={lawyerDisplayName}
                          className="h-12 w-12 rounded-xl border border-line object-cover shrink-0"
                        />
                      ) : (
                        <div className="grid h-12 w-12 place-items-center rounded-xl bg-[var(--navy)] text-xs font-bold text-white shrink-0">
                          {item.provider.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-[var(--navy)]">{lawyerDisplayName}</span>
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                            Appointment: {item.status.replaceAll("_", " ")}
                          </span>
                          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700">
                            Payment: {payLabel}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--primary-button)] font-semibold">
                          {item.legalMatter?.category || item.provider.lawyerProfile?.practiceAreas || "General Legal Advocacy"}
                        </p>
                        <p className="text-muted text-[11px] flex flex-wrap items-center gap-2">
                          <Calendar className="h-3 w-3" /> {formatWhen(item.startsAt)} · Mode: {item.mode || "ONLINE"} · {formatPaise(item.amountMinor)}
                        </p>
                        <p className="text-[11px] text-muted font-mono">
                          Appointment ID: {item.id} · Booked: {item.createdAt.toLocaleDateString("en-IN")}
                        </p>
                        {item.legalMatter && (
                          <p className="text-[11px] font-mono text-slate-600">
                            Case Dossier: {item.legalMatter.matterNumber} ({item.legalMatter.title})
                          </p>
                        )}
                        {item.cancelReason && (
                          <p className="text-[11px] text-rose-700">
                            Cancellation reason: {item.cancelReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 sm:mt-0 flex flex-wrap items-center gap-2 shrink-0">
                      {(item.status === "PENDING_PAYMENT" || item.paymentOrder?.status === "FAILED") && item.paymentOrder && (
                        <Link
                          href={`/payments/checkout?orderId=${item.paymentOrder.id}`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-3.5 py-1.5 font-bold text-white hover:bg-[var(--primary-hover)]"
                        >
                          <CreditCard className="h-3.5 w-3.5" /> {item.paymentOrder.status === "FAILED" ? "Retry Payment" : "Pay Now"}
                        </Link>
                      )}
                      {["CONFIRMED", "IN_PROGRESS"].includes(item.status) && (
                        <Link
                          href={`/messages?with=${item.provider.id}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 font-bold text-[var(--navy)] hover:bg-slate-50"
                        >
                          <MessageSquare className="h-3.5 w-3.5" /> Message
                        </Link>
                      )}
                      {item.legalMatter && (
                        <Link
                          href={`/lawyers/matters/${item.legalMatter.id}`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--rose-soft)] px-3.5 py-1.5 font-bold text-[var(--primary-button)] hover:bg-rose-100"
                        >
                          <Briefcase className="h-3.5 w-3.5" /> View Details
                        </Link>
                      )}
                      {["CONFIRMED", "PENDING_PAYMENT", "PENDING"].includes(item.status) && (
                        <CancelButton bookingId={item.id} />
                      )}
                    </div>
                  </div>

                  {item.status === "COMPLETED" && !item.review && (
                    <div className="pt-2 border-t border-line">
                      <ReviewForm
                        bookingId={item.id}
                        doctorName={lawyerDisplayName}
                        doctorAvatarFileId={avatarFileId}
                        consultationDate={formatWhen(item.startsAt)}
                        consultationMode={item.mode}
                        patientName={user.name}
                        providerLabel="Lawyer"
                      />
                    </div>
                  )}

                  {item.status === "COMPLETED" && item.review && (
                    <div className="rounded-xl border border-line bg-[#f8fafc] p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 font-bold text-[var(--navy)]">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          Your Review · {item.review.rating}/5
                        </span>
                        <Link href="/reviews" className="font-semibold text-[var(--primary-button)] hover:underline">
                          View in My Reviews →
                        </Link>
                      </div>
                      {item.review.title && <p className="font-semibold text-[var(--navy)]">{item.review.title}</p>}
                      <p className="text-[var(--text-dark)]">{item.review.comment}</p>
                      {item.review.doctorReply && (
                        <div className="mt-2 rounded-lg border border-[var(--rose-border)] bg-[var(--rose-soft)]/50 p-2.5 space-y-0.5">
                          <p className="font-bold text-[var(--primary-button)]">Advocate’s Reply</p>
                          <p className="text-[var(--text-dark)]">{item.review.doctorReply}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
