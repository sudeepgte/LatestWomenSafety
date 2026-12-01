import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { myMartialEnrollments } from "@/server/services/martial-ops-service";
import { listMyMartialComplaints } from "@/server/services/martial-admin-service";
import { formatPaise } from "@/lib/money";
import { CheckInForm, MartialComplaintSection, PayButton, WithdrawApplicationButton } from "@/components/martial/member-panels";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Martial Arts | Fight D Fear" };

const APP_STATUS_BADGE: Record<string, string> = {
  PENDING_REVIEW: "Pending Review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

const ENROLL_STATUS_BADGE: Record<string, string> = {
  PENDING: "Application Open",
  PENDING_PAYMENT: "Payment Required",
  CONFIRMED: "Confirmed Active",
  IN_PROGRESS: "Training Active",
  COMPLETED: "Completed",
  REJECTED: "Not Approved",
  CANCELLED: "Cancelled",
};

const PAY_STATUS_BADGE: Record<string, string> = {
  PAID: "Paid (Sandbox)",
  TRIAL: "Free Trial",
  UNPAID: "Not Charged Yet",
  CREATED: "Checkout Started",
  PENDING: "Checkout Pending",
  FAILED: "Payment Failed",
  REFUNDED: "Refunded",
};

export default async function Page() {
  const user = await requirePageUser(["MEMBER"]);
  const [items, complaints] = await Promise.all([
    myMartialEnrollments(user.id),
    listMyMartialComplaints(user.id),
  ]);
  const active = items.filter((item) => ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(item.enrollmentStatus)).length;
  const pending = items.filter((item) => item.applicationStatus === "PENDING_REVIEW").length;
  const awaiting = items.filter((item) => item.canPay).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#e11d48]">Martial Arts</p>
          <h1 className="text-3xl font-black text-[#0f172a]">My Training & Enrollments</h1>
        </div>
        <Link className="rounded-xl border border-[#fecdd3] bg-white px-4 py-2 text-xs font-bold text-[#9f1239]" href="/centres/allcentres">
          Browse Centres
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4"><p className="text-xs uppercase text-[#64748b]">Active Enrollments</p><p className="text-2xl font-black text-[#0f172a]">{active}</p></article>
        <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4"><p className="text-xs uppercase text-[#64748b]">Pending Applications</p><p className="text-2xl font-black text-[#0f172a]">{pending}</p></article>
        <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4"><p className="text-xs uppercase text-[#64748b]">Awaiting Payment</p><p className="text-2xl font-black text-[#0f172a]">{awaiting}</p></article>
      </div>

      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#fecdd3] bg-white p-8 text-center">
          <p className="font-semibold text-[#0f172a]">No applications yet.</p>
          <Link className="mt-3 inline-flex rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white" href="/centres/allcentres">Find a centre</Link>
        </div>
      ) : null}

      <div className="grid gap-4">
        {items.map((item) => (
          <article key={item.id} className="rounded-2xl border border-[#e2e8f0] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#0f172a]">{item.batch.name}</h2>
                <p className="text-sm text-[#64748b]">
                  {item.centre.name} · {item.batch.discipline} · Ref: <span className="font-mono">{item.reference}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                <span className="rounded-full bg-[#fff1f2] px-2.5 py-1 text-[#9f1239]">{APP_STATUS_BADGE[item.applicationStatus] || item.applicationStatus}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[#0f172a]">{ENROLL_STATUS_BADGE[item.enrollmentStatus] || item.enrollmentStatus}</span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">{PAY_STATUS_BADGE[item.paymentStatus] || item.paymentStatus}</span>
              </div>
            </div>

            <p className="text-sm text-[#334155]">
              Current Belt/Rank: <strong>{item.currentRank}</strong> · Fee: <strong>{item.amountMinor ? formatPaise(item.amountMinor) : "No charge"}</strong> · Attendance:{" "}
              <strong>{item.attendanceSummary.rate !== null ? `${item.attendanceSummary.rate}% (${item.attendanceSummary.presentCount + item.attendanceSummary.lateCount}/${item.attendanceSummary.recordedCount})` : "No recorded sessions yet"}</strong>
            </p>

            {item.batch.meetingLink ? (
              <p className="text-xs text-[#0f172a]">
                Live session link:{" "}
                <a href={item.batch.meetingLink} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#e11d48] underline">
                  {item.batch.meetingLink}
                </a>
              </p>
            ) : null}

            {item.rejectionReason ? (
              <p className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3 py-2 text-xs text-[#9f1239]">
                <strong>Centre note:</strong> {item.rejectionReason}
              </p>
            ) : null}

            {item.attendanceSummary.recentMarks.length > 0 ? (
              <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-[#64748b]">Recent Attendance History</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {item.attendanceSummary.recentMarks.map((mark) => (
                    <span key={mark.id} className="rounded-lg border bg-white px-2.5 py-1 text-xs">
                      <strong>{mark.occurrenceDate}</strong> · {mark.status} ({mark.method})
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {item.exams.length > 0 ? (
              <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-[#64748b]">Belt Assessments & Promotions</p>
                <div className="mt-1.5 space-y-1 text-xs text-[#334155]">
                  {item.exams.map((exam) => (
                    <p key={exam.id}>
                      Target: <strong>{exam.targetRank}</strong> ({exam.discipline}) · {exam.status}
                      {exam.overallScore !== null ? ` · Score ${exam.overallScore}%` : ""}
                      {exam.feedback ? ` · "${exam.feedback}"` : ""}
                    </p>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-1">
              <Link className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-xs font-bold" href={`/centres/details/${item.centre.id}`}>
                View centre
              </Link>
              {item.canPay ? <PayButton enrollmentId={item.id} /> : null}
              {(item.applicationStatus === "PENDING_REVIEW" || item.canPay) ? <WithdrawApplicationButton enrollmentId={item.id} /> : null}
              {item.invoiceFileId ? (
                <a className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-xs font-bold text-[#0f172a]" href={`/api/files/${item.invoiceFileId}`} target="_blank" rel="noopener noreferrer">
                  Download receipt
                </a>
              ) : null}
              {item.certificates.map((certificate) =>
                certificate.fileId ? (
                  <a
                    key={certificate.id}
                    href={`/api/files/${certificate.fileId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl bg-[#fff1f2] px-3 py-2 text-xs font-bold text-[#9f1239] hover:bg-[#ffe4e6]"
                  >
                    Download {certificate.rank} Certificate ({certificate.reference})
                  </a>
                ) : (
                  <span key={certificate.id} className="rounded-xl bg-[#fff1f2] px-3 py-2 text-xs font-bold text-[#9f1239]">
                    {certificate.rank}
                  </span>
                ),
              )}
            </div>
          </article>
        ))}
      </div>

      <section className="rounded-2xl border border-[#e2e8f0] bg-white p-5">
        <h2 className="font-bold text-[#0f172a]">Session Check-In (Code, QR PNG, or Camera)</h2>
        <p className="mb-3 text-sm text-[#64748b]">
          Enter or scan your instructor&apos;s active session code. Check-in succeeds only for an eligible paid or confirmed free trial enrollment.
        </p>
        <CheckInForm />
      </section>

      <MartialComplaintSection
        enrollments={items.map((item) => ({
          id: item.id,
          reference: item.reference,
          batchName: item.batch.name,
          centreName: item.centre.name,
        }))}
        initialComplaints={complaints.map((c) => ({
          ...c,
          createdAt: c.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
