import { redirect } from "next/navigation";
import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { isAdmin } from "@/lib/rbac";
import { prisma } from "@/server/database/prisma";
import { adminOverview } from "@/server/services/admin-service";
import { ReviewButtons } from "@/components/forms/review-buttons";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { ROLE_LABELS } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { StatusBadge } from "@/components/common/status-badge";
import type { DoctorProfessionalData } from "@/lib/doctor-profile";

export const dynamic = "force-dynamic";

const links = [
  ["/admin/dashboard", "Dashboard"],
  ["/admin/doctor-overview", "Doctor overview"],
  ["/admin/pending-doctors", "Pending doctors"],
  ["/admin/verified-doctors", "Verified doctors"],
  ["/admin/changes-requested-doctors", "Doctor changes"],
  ["/admin/rejected-doctors", "Rejected doctors"],
  ["/admin/suspended-doctors", "Suspended doctors"],
  ["/admin/doctor-appointments", "Doctor appointments"],
  ["/admin/doctor-commissions", "Doctor commissions"],
  ["/admin/doctor-reviews", "Doctor reviews"],
  ["/admin/lawyer-verification", "Pending lawyers"],
  ["/admin/pending-trainers", "Pending trainers"],
  ["/admin/pending-providers", "Pending salons"],
  ["/admin/martialManagement", "Martial arts"],
  ["/admin/pending-event-hosts", "Event hosts"],
  ["/admin/events", "Event approvals"],
  ["/admin/pending-entrepreneurs", "Entrepreneurs"],
  ["/admin/pending-proposals", "Proposals"],
  ["/admin/investors", "Investors"],
  ["/admin/members", "Members"],
  ["/admin/transactions", "Transactions"],
  ["/admin/audit", "Audit log"],
];

const moduleFor: Record<string, string> = {
  "lawyer-verification": "LAWYERS",
  "pending-trainers": "FITNESS",
  "pending-providers": "GLOW_SPACE",
  martialManagement: "MARTIAL_ARTS",
  "pending-event-hosts": "EVENTS",
  "pending-entrepreneurs": "ENTREPRENEURS",
  investors: "INVESTORS",
};

export default async function AdminPage({ params }: { params: Promise<{ slug?: string[] }> }) {
  const user = await requirePageUser(["ADMIN", "SUPER_ADMIN"]);
  if (!isAdmin(user.role)) redirect("/");
  const slug = (await params).slug ?? ["dashboard"];
  const key = slug[0];
  return (
    <DashboardShell homeHref="/admin/dashboard" name={user.name} roleLabel={ROLE_LABELS[user.role] || "Administrator"} links={links.map(([href, label]) => ({ href, label }))}>
      <section>
        <h1 className="text-3xl font-bold capitalize">{key.replaceAll("-", " ")}</h1>
        {key === "dashboard" ? <AdminHome /> : null}
        {key === "doctor-overview" ? <DoctorOverview /> : null}
        {key === "pending-doctors" ? <VerificationQueue moduleName="DOCTORS" status="PENDING_REVIEW" /> : null}
        {key === "verified-doctors" ? <VerificationQueue moduleName="DOCTORS" status="APPROVED" /> : null}
        {key === "changes-requested-doctors" ? <VerificationQueue moduleName="DOCTORS" status="CHANGES_REQUESTED" /> : null}
        {key === "rejected-doctors" ? <VerificationQueue moduleName="DOCTORS" status="REJECTED" /> : null}
        {key === "suspended-doctors" ? <VerificationQueue moduleName="DOCTORS" status="SUSPENDED" /> : null}
        {key === "doctor-appointments" ? <DoctorAppointments /> : null}
        {key === "doctor-commissions" ? <DoctorCommissions /> : null}
        {key === "doctor-reviews" ? <DoctorReviews /> : null}
        {key === "doctor-application" && slug[1] ? <DoctorApplication userId={slug[1]} /> : null}
        {moduleFor[key] ? <VerificationQueue moduleName={moduleFor[key]} /> : null}
        {key === "events" ? <EventQueue /> : null}
        {key === "pending-proposals" ? <ProposalQueue /> : null}
        {key === "members" ? <MemberTable /> : null}
        {key === "transactions" ? <Transactions /> : null}
        {key === "audit" ? <AuditTable /> : null}
      </section>
    </DashboardShell>
  );
}

async function AdminHome() {
  const stats = await adminOverview();
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2">
      <div className="surface p-5 text-sm"><p className="text-muted">Users</p><p className="mt-2 font-semibold text-[var(--navy)]">{stats.users.map((row) => `${row.role} ${row._count}`).join(", ") || "none"}</p></div>
      <div className="surface p-5 text-sm"><p className="text-muted">Pending reviews</p><p className="mt-2 font-semibold text-[var(--navy)]">{stats.pending.map((row) => `${row.module} ${row._count}`).join(", ") || "none"}</p></div>
      <div className="surface p-5 text-sm"><p className="text-muted">Paid orders</p><p className="mt-2 text-2xl font-bold text-[var(--navy)]">{stats.paid._count}</p><p>{formatPaise(stats.paid._sum.amountMinor || 0)}</p></div>
      <div className="surface p-5 text-sm"><p className="text-muted">Open support tickets</p><p className="mt-2 text-2xl font-bold text-[var(--navy)]">{stats.openTickets}</p></div>
    </div>
  );
}

async function VerificationQueue({ moduleName, status }: { moduleName: string; status?: "PENDING_REVIEW" | "APPROVED" | "CHANGES_REQUESTED" | "REJECTED" | "SUSPENDED" }) {
  const rows = await prisma.verificationRequest.findMany({
    where: { module: moduleName as "DOCTORS", ...(status ? { status } : {}) },
    include: { user: true, documents: true },
    orderBy: { updatedAt: "desc" },
  });
  return (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="data-table min-w-[720px]">
        <thead>
          <tr><th>Applicant</th><th>Status</th><th>Documents</th><th></th></tr>
        </thead>
        <tbody>
          {rows.length === 0 ? <tr><td colSpan={4}>No applications in this queue.</td></tr> : rows.map((row) => (
            <tr key={row.id}>
              <td>
                <p className="font-semibold">{row.user.name}</p>
                <p className="text-muted">{row.user.email}{row.user.isDemo ? " · Demo" : ""}</p>
              </td>
              <td><StatusBadge status={row.status} /></td>
              <td>{row.documents.length}</td>
              <td>
                {moduleName === "DOCTORS" ? <Link className="font-semibold text-[var(--primary-button)]" href={`/admin/doctor-application/${row.userId}`}>Review application</Link> : null}
                <ReviewButtons requestId={row.id} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function EventQueue() {
  const rows = await prisma.event.findMany({ where: { status: { in: ["PENDING_REVIEW", "PUBLISHED", "REJECTED"] } }, include: { host: { include: { user: true } } }, orderBy: { updatedAt: "desc" } });
  return <div className="mt-4 grid gap-3">{rows.map((row) => <article key={row.id} className="rounded-2xl bg-white p-4 text-sm"><p>{row.title} · {row.status} · {row.host.user.name}</p><ReviewButtons eventId={row.id} /></article>)}</div>;
}

async function ProposalQueue() {
  const rows = await prisma.proposal.findMany({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW", "PUBLISHED", "REJECTED"] } }, include: { entrepreneur: { include: { user: true } } } });
  return <div className="mt-4 grid gap-3">{rows.map((row) => <article key={row.id} className="rounded-2xl bg-white p-4 text-sm"><p>{row.title} · {row.status} · {row.entrepreneur.user.name}</p><ReviewButtons proposalId={row.id} /></article>)}</div>;
}

async function MemberTable() {
  const users = await prisma.user.findMany({ where: { role: "MEMBER" }, take: 50, orderBy: { createdAt: "desc" } });
  return <div className="mt-4 grid gap-2 text-sm">{users.map((user) => <p key={user.id}>{user.name} · {user.email} · {user.status}</p>)}</div>;
}

async function Transactions() {
  const rows = await prisma.paymentOrder.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  return <div className="mt-4 grid gap-2 text-sm">{rows.map((row) => <p key={row.id}>{row.module} · {row.status} · {formatPaise(row.amountMinor)} · {row.provider}</p>)}</div>;
}

async function AuditTable() {
  const rows = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  return <div className="mt-4 grid gap-2 text-sm">{rows.map((row) => <p key={row.id}>{row.createdAt.toISOString()} · {row.action} · {row.resourceType} · {row.reason || ""}</p>)}</div>;
}

async function DoctorOverview() {
  const [statuses, appointments, commissions] = await Promise.all([
    prisma.verificationRequest.groupBy({ by: ["status"], where: { module: "DOCTORS" }, _count: true }),
    prisma.booking.count({ where: { module: "DOCTORS", status: "COMPLETED" } }),
    prisma.commission.aggregate({ where: { module: "DOCTORS" }, _sum: { amountMinor: true } }),
  ]);
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-3">
      {statuses.map((row) => <article key={row.status} className="surface p-4 text-sm"><StatusBadge status={row.status} /><p className="mt-2 text-2xl font-bold">{row._count}</p></article>)}
      <article className="surface p-4 text-sm"><p className="text-muted">Completed consultations</p><p className="mt-2 text-2xl font-bold">{appointments}</p></article>
      <article className="surface p-4 text-sm"><p className="text-muted">Recorded commission</p><p className="mt-2 text-2xl font-bold">{formatPaise(commissions._sum.amountMinor || 0)}</p></article>
    </div>
  );
}

async function DoctorAppointments() {
  const rows = await prisma.booking.findMany({
    where: { module: "DOCTORS" },
    include: { member: { select: { name: true } }, provider: { select: { name: true } }, paymentOrder: { select: { status: true, amountMinor: true } } },
    orderBy: { startsAt: "desc" },
    take: 50,
  });
  return <div className="mt-4 grid gap-3">{rows.length === 0 ? <p className="text-sm text-muted">No doctor appointments.</p> : rows.map((row) => <article key={row.id} className="surface p-4 text-sm"><p>{row.provider.name} · {row.member.name}</p><p>{formatWhen(row.startsAt)} · {row.mode} · {row.status} · {row.paymentOrder ? formatPaise(row.paymentOrder.amountMinor) : formatPaise(row.amountMinor)}</p></article>)}</div>;
}

async function DoctorCommissions() {
  const rows = await prisma.commission.findMany({ where: { module: "DOCTORS" }, include: { order: true }, orderBy: { createdAt: "desc" }, take: 50 });
  return <div className="mt-4 grid gap-3">{rows.length === 0 ? <p className="text-sm text-muted">No doctor commission rows.</p> : rows.map((row) => <article key={row.id} className="surface p-4 text-sm"><p>Gross {formatPaise(row.order.amountMinor)} · Commission {formatPaise(row.amountMinor)} · {(row.rateBps / 100).toFixed(2)}%</p><p className="text-muted">{row.createdAt.toLocaleString("en-IN")} · Order {row.order.status}</p></article>)}</div>;
}

async function DoctorReviews() {
  const rows = await prisma.review.findMany({ where: { module: "DOCTORS" }, include: { author: { select: { name: true } }, subject: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 50 });
  return <div className="mt-4 grid gap-3">{rows.length === 0 ? <p className="text-sm text-muted">No doctor reviews.</p> : rows.map((row) => <article key={row.id} className="surface p-4 text-sm"><p>{row.rating}/5 · {row.subject.name} · {row.author.name} {row.isDemo ? "· Demo" : ""}</p><p className="mt-1">{row.comment}</p></article>)}</div>;
}

async function DoctorApplication({ userId }: { userId: string }) {
  const row = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId, module: "DOCTORS" } },
    include: { user: { include: { doctorProfile: true } }, documents: { include: { file: true } }, history: { orderBy: { createdAt: "desc" } } },
  });
  if (!row) return <p className="mt-4 text-sm text-muted">No doctor application for this account.</p>;
  const profile = row.user.doctorProfile;
  const pData = (profile?.professionalData && typeof profile.professionalData === "object"
    ? (profile.professionalData as DoctorProfessionalData)
    : null);

  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
      <article className="surface p-5 text-sm space-y-4">
        <div className="flex flex-wrap items-start gap-4 border-b border-line pb-4">
          {pData?.personal?.avatarFileId ? (
            <img
              src={`/api/files/${pData.personal.avatarFileId}`}
              alt={row.user.name}
              className="h-16 w-16 rounded-2xl border border-line object-cover"
            />
          ) : null}
          <div>
            <p className="font-bold text-base text-[var(--navy)]">{row.user.name}</p>
            <p className="text-xs text-muted">
              {row.user.email} · Phone: {row.user.phone || "Not provided"}
              {pData?.personal?.gender ? ` · Gender: ${pData.personal.gender}` : ""}
            </p>
            <div className="mt-2"><StatusBadge status={row.status} /></div>
          </div>
        </div>

        {profile ? (
          <div className="space-y-4">
            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--primary-button)]">1. Professional & Licensure</h3>
              <dl className="mt-1.5 grid gap-1 text-xs">
                <div><strong>Specialization:</strong> {profile.specialization}</div>
                <div><strong>Medical Registration Number:</strong> <span className="font-mono font-bold">{profile.registrationNumber}</span></div>
                <div><strong>Years of Experience:</strong> {profile.experienceYears} Years</div>
                <div><strong>Qualifications:</strong> {profile.qualifications}</div>
                {pData?.education?.qualificationsList?.map((q, i: number) => (
                  <div key={i} className="pl-2 border-l-2 border-line text-muted">
                    {q.degreeName} {q.stream ? `(${q.stream})` : ""} · {q.university || "—"} ({q.completionYear || "—"})
                  </div>
                ))}
              </dl>
            </div>

            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--primary-button)]">2. Clinic / Hospital & Map Location</h3>
              <dl className="mt-1.5 grid gap-1 text-xs">
                <div><strong>Clinic / Hospital Name:</strong> {profile.clinicName}</div>
                <div><strong>Address:</strong> {profile.clinicAddress}</div>
                <div>
                  <strong>Location:</strong>{" "}
                  {[pData?.clinic?.district || profile.city, pData?.clinic?.state, pData?.clinic?.country, pData?.clinic?.pinCode]
                    .filter(Boolean)
                    .join(", ")}
                </div>
                {pData?.clinic?.googleMapsUrl ? (
                  <div>
                    <strong>Map Location:</strong>{" "}
                    <a href={pData.clinic.googleMapsUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--primary-button)] hover:underline">
                      {pData.clinic.mapAddress || `${pData.clinic.latitude}, ${pData.clinic.longitude}`}
                    </a>
                  </div>
                ) : null}
              </dl>
            </div>

            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--primary-button)]">3. Consultation Modes, Languages, Services & Fees</h3>
              <dl className="mt-1.5 grid gap-1 text-xs">
                <div><strong>Modes:</strong> {pData?.consultation?.selectedModes?.join(", ") || profile.modes}</div>
                <div>
                  <strong>Fees:</strong> In-Person {formatPaise(profile.feeInPersonMinor)} · Video {formatPaise(profile.feeOnlineMinor)}
                  {pData?.consultation?.feeChat ? ` · Chat ₹${pData.consultation.feeChat}` : ""}
                </div>
                <div><strong>Languages:</strong> {pData?.personal?.languages?.join(", ") || "Not specified"}</div>
                <div><strong>Services Offered:</strong> {pData?.specialization?.services?.join(", ") || "Not specified"}</div>
                <div><strong>Professional Bio:</strong> {profile.bio}</div>
              </dl>
            </div>

            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--primary-button)]">4. Availability & Schedule Settings</h3>
              <dl className="mt-1.5 grid gap-1 text-xs">
                <div>
                  <strong>Slot Duration:</strong> {pData?.consultation?.durationMinutes ?? 30} min ·{" "}
                  <strong>Buffer:</strong> {pData?.consultation?.bufferMinutes ?? 0} min ·{" "}
                  <strong>Break:</strong> {pData?.consultation?.breakStart || "—"} to {pData?.consultation?.breakEnd || "—"}
                </div>
                <div>
                  <strong>Auto-confirm:</strong> {pData?.consultation?.autoConfirm ? "Yes" : "No"} ·{" "}
                  <strong>Emergency Consultation:</strong> {pData?.consultation?.emergencyAvailable ? "Available" : "No"}
                </div>
                <div>
                  <strong>Blocked Dates:</strong>{" "}
                  {pData?.consultation?.blockedDates?.length ? pData.consultation.blockedDates.join(", ") : "None"}
                </div>
                {pData?.consultation?.schedule?.filter((d) => d.enabled).map((d) => (
                  <div key={d.day} className="pl-2 border-l-2 border-line text-muted">
                    <strong>{d.day}:</strong> {d.slots.map((s) => `${s.startTime}-${s.endTime}`).join(", ")}
                  </div>
                ))}
              </dl>
            </div>

            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--primary-button)]">5. Payout & Bank Details (Masked)</h3>
              <dl className="mt-1.5 grid gap-1 text-xs">
                <div><strong>UPI ID:</strong> {pData?.payout?.upiId || "Not provided"}</div>
                <div><strong>Account Type:</strong> {pData?.payout?.accountType || "—"} · <strong>Holder:</strong> {pData?.payout?.accountHolderName || "—"}</div>
                <div><strong>Bank / Branch:</strong> {pData?.payout?.bankName || "—"} / {pData?.payout?.branchName || "—"}</div>
                <div><strong>Account Number:</strong> <span className="font-mono">{pData?.payout?.accountNumberMasked || "Not provided"}</span> · <strong>IFSC:</strong> {pData?.payout?.ifscCode || "—"}</div>
              </dl>
            </div>
          </div>
        ) : <p className="mt-4">Professional profile has not been saved.</p>}

        <div className="border-t border-line pt-4">
          <h2 className="font-bold text-xs uppercase tracking-wider text-[var(--navy)]">Submitted Credential Documents</h2>
          {row.documents.length === 0 ? <p className="mt-2 text-xs text-muted">No documents uploaded.</p> : row.documents.map((document) => (
            <p key={document.id} className="mt-2 text-xs">
              <Link className="font-semibold text-[var(--primary-button)] hover:underline" href={`/api/files/${document.fileId}`} target="_blank">
                📄 {document.kind}: {document.file.fileName}
              </Link>
            </p>
          ))}
        </div>

        <div className="border-t border-line pt-4">
          <h2 className="font-bold text-xs uppercase tracking-wider text-[var(--navy)]">Verification History</h2>
          {row.history.map((item) => (
            <p key={item.id} className="mt-1.5 text-xs text-muted">
              {item.createdAt.toLocaleString("en-IN")} · <StatusBadge status={item.toStatus} /> {item.note ? `— "${item.note}"` : ""}
            </p>
          ))}
        </div>
      </article>

      <article className="surface h-fit p-5 lg:sticky lg:top-24">
        <h2 className="font-semibold">Review Decision</h2>
        <p className="mt-2 text-xs text-muted">
          Review all submitted profile details, clinic location, and credential documents before approving, requesting changes, or rejecting.
        </p>
        <div className="mt-4">
          <ReviewButtons requestId={row.id} currentStatus={row.status} />
        </div>
      </article>
    </div>
  );
}
