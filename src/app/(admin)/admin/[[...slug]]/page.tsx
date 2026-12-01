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
import { AdminDashboardShell } from "@/components/layout/admin-dashboard-shell";
import { StatusBadge } from "@/components/common/status-badge";
import type { DoctorProfessionalData } from "@/lib/doctor-profile";
import type { EventHostProfessionalData } from "@/lib/event-host-profile";
import { FitnessAdminOverview, FitnessAttendanceAdmin, FitnessBookingsAdmin, FitnessClassesAdmin, FitnessFeedbackAdmin, FitnessPackagesAdmin, FitnessSessionsAdmin, FitnessTrainerQueue, FitnessTransactionsAdmin, TrainerApplication } from "@/components/admin/fitness-admin-panels";
import { EnterpriseAdminDashboardView } from "@/components/admin/enterprise-admin-dashboard-view";
import { AdminEntrepreneurDetailClient, AdminEntrepreneurListClient } from "@/components/admin/entrepreneur-admin-panels";
import { AdminInvestorDetailClient, AdminInvestorListClient } from "@/components/admin/investor-admin-panels";
import {
  AdminFundingCoordinationPanel,
  AdminFundingReportsPanel,
  AdminInterestIntroductionPanel,
  AdminProposalReviewPanel,
  AdminRefundDisputePanel,
} from "@/components/admin/funding-admin-panels";
import { getAdminEntrepreneurDetail, listAdminEntrepreneurs } from "@/server/services/entrepreneur-service";
import { getAdminInvestorDetail, listAdminInvestors } from "@/server/services/investor-service";
import { getAdminFundingOverview, listAdminProposals } from "@/server/services/funding-service";
import { getPlatformEnterpriseOverview, checkInfrastructureHealth } from "@/server/services/platform-overview-service";

export const dynamic = "force-dynamic";

const moduleFor: Record<string, string> = {
  "lawyer-verification": "LAWYERS",
  "pending-lawyers": "LAWYERS",
  "pending-providers": "GLOW_SPACE",
  martialManagement: "MARTIAL_ARTS",
  "pending-event-hosts": "EVENTS",
  "pending-entrepreneurs": "ENTREPRENEURS",
  investors: "INVESTORS",
};

export default async function AdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug?: string[] }>;
  searchParams?: Promise<Record<string, string | undefined>>;
}) {
  const user = await requirePageUser(["ADMIN", "SUPER_ADMIN"]);
  if (!isAdmin(user.role)) redirect("/");
  const slug = (await params).slug ?? ["dashboard"];
  const query = searchParams ? await searchParams : {};
  const key = slug[0];

  // Fetch pending review counts across all modules
  const [
    pendingDoctors,
    pendingLawyers,
    pendingTrainers,
    pendingSalons,
    pendingCentres,
    pendingEventHosts,
    pendingEvents,
    pendingEntrepreneurs,
    pendingProposals,
    pendingInvestors,
  ] = await Promise.all([
    prisma.verificationRequest.count({ where: { module: "DOCTORS", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "LAWYERS", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "MARTIAL_ARTS", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "EVENTS", status: "PENDING_REVIEW" } }),
    prisma.event.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "ENTREPRENEURS", status: "PENDING_REVIEW" } }),
    prisma.proposal.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } }),
    prisma.verificationRequest.count({ where: { module: "INVESTORS", status: "PENDING_REVIEW" } }),
  ]);

  const badges: Record<string, number> = {
    pendingDoctors,
    pendingLawyers,
    pendingTrainers,
    pendingSalons,
    pendingCentres,
    pendingEventHosts,
    pendingEvents,
    pendingEntrepreneurs,
    pendingProposals,
    pendingInvestors,
  };

  return (
    <AdminDashboardShell
      name={user.name}
      roleLabel={ROLE_LABELS[user.role] || "Administrator"}
      badges={badges}
    >
      <section className="space-y-6">
        {key !== "dashboard" && (
          <div>
            <h1 className="text-3xl font-black text-[var(--navy)] capitalize tracking-tight">
              {key.replaceAll("-", " ")}
            </h1>
            <p className="mt-1 text-xs text-muted">
              Fight D Fear Enterprise Console · Multi-Module Administration
            </p>
          </div>
        )}
        {key === "dashboard" ? (
          <EnterpriseDashboardWrapper
            range={query.range}
            startDate={query.startDate}
            endDate={query.endDate}
          />
        ) : null}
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
        {key === "lawyer-overview" ? <LawyerOverview /> : null}
        {key === "pending-lawyers" ? <VerificationQueue moduleName="LAWYERS" status="PENDING_REVIEW" /> : null}
        {key === "verified-lawyers" ? <VerificationQueue moduleName="LAWYERS" status="APPROVED" /> : null}
        {key === "changes-requested-lawyers" ? <VerificationQueue moduleName="LAWYERS" status="CHANGES_REQUESTED" /> : null}
        {key === "rejected-lawyers" ? <VerificationQueue moduleName="LAWYERS" status="REJECTED" /> : null}
        {key === "suspended-lawyers" ? <VerificationQueue moduleName="LAWYERS" status="SUSPENDED" /> : null}
        {key === "lawyer-consultations" ? <LawyerConsultationsAdmin /> : null}
        {key === "lawyer-matters" ? <LawyerMattersAdmin /> : null}
        {key === "lawyer-application" && slug[1] ? <LawyerApplication userId={slug[1]} /> : null}
        {key === "event-hosts" ? <EventHostsOverview q={query.q} status={query.status} /> : null}
        {key === "fitness-overview" ? <FitnessAdminOverview /> : null}
        {key === "pending-trainers" ? <FitnessTrainerQueue status="PENDING_REVIEW" /> : null}
        {key === "verified-trainers" ? <FitnessTrainerQueue status="APPROVED" /> : null}
        {key === "changes-requested-trainers" ? <FitnessTrainerQueue status="CHANGES_REQUESTED" /> : null}
        {key === "rejected-trainers" ? <FitnessTrainerQueue status="REJECTED" /> : null}
        {key === "suspended-trainers" ? <FitnessTrainerQueue status="SUSPENDED" /> : null}
        {key === "trainer-application" && slug[1] ? <TrainerApplication userId={slug[1]} /> : null}
        {key === "fitness-bookings" ? <FitnessBookingsAdmin /> : null}
        {key === "fitness-sessions" ? <FitnessSessionsAdmin /> : null}
        {key === "fitness-classes" ? <FitnessClassesAdmin /> : null}
        {key === "fitness-packages" ? <FitnessPackagesAdmin /> : null}
        {key === "fitness-attendance" ? <FitnessAttendanceAdmin /> : null}
        {key === "fitness-transactions" ? <FitnessTransactionsAdmin /> : null}
        {key === "fitness-feedback" ? <FitnessFeedbackAdmin /> : null}
        {key === "event-host-application" && slug[1] ? <EventHostApplication userId={slug[1]} /> : null}
        {key === "event-detail" && slug[1] ? <EventDetailAdmin eventId={slug[1]} /> : null}
        {key === "pending-entrepreneurs" ? <EntrepreneurVerificationQueue /> : null}
        {key === "entrepreneur-application" && slug[1] ? <EntrepreneurApplicationDetail userId={slug[1]} /> : null}
        {key === "investors" ? <InvestorVerificationQueue /> : null}
        {key === "investor-application" && slug[1] ? <InvestorApplicationDetail userId={slug[1]} /> : null}
        {moduleFor[key] && !["pending-lawyers", "pending-entrepreneurs", "investors"].includes(key) ? <VerificationQueue moduleName={moduleFor[key]} /> : null}
        {key === "events" ? <EventQueue /> : null}
        {key === "published-events" ? <EventQueue status="PUBLISHED" /> : null}
        {key === "pending-proposals" ? <AdminProposalManagementView /> : null}
        {key === "investor-interests" ? <AdminInterestsView /> : null}
        {key === "funding-agreements" || key === "funding-coordination" ? <AdminFundingCoordinationView /> : null}
        {key === "refunds-disputes" ? <AdminRefundDisputeView /> : null}
        {key === "funding-reports" ? <AdminFundingReportsView /> : null}
        {key === "members" ? <MemberTable /> : null}
        {key === "transactions" ? <Transactions /> : null}
        {key === "audit" ? <AuditTable /> : null}
      </section>
    </AdminDashboardShell>
  );
}

async function EntrepreneurVerificationQueue() {
  const rows = await listAdminEntrepreneurs();
  return <AdminEntrepreneurListClient initialRows={rows} />;
}

async function InvestorVerificationQueue() {
  const rows = await listAdminInvestors();
  return <AdminInvestorListClient initial={rows} />;
}

async function InvestorApplicationDetail({ userId }: { userId: string }) {
  const detail = await getAdminInvestorDetail(userId);
  return <AdminInvestorDetailClient detail={detail} />;
}

async function AdminProposalManagementView() {
  const proposals = await listAdminProposals();
  return <AdminProposalReviewPanel proposals={proposals} />;
}

async function AdminInterestsView() {
  const overview = await getAdminFundingOverview();
  return <AdminInterestIntroductionPanel interests={overview.interests} />;
}

async function AdminFundingCoordinationView() {
  const overview = await getAdminFundingOverview();
  return <AdminFundingCoordinationPanel agreements={overview.agreements} transactions={overview.transactions} />;
}

async function AdminRefundDisputeView() {
  const overview = await getAdminFundingOverview();
  return <AdminRefundDisputePanel items={overview.refundsAndDisputes} />;
}

async function AdminFundingReportsView() {
  const overview = await getAdminFundingOverview();
  return <AdminFundingReportsPanel summary={overview.summary} auditLogs={overview.auditLogs} />;
}

async function EntrepreneurApplicationDetail({ userId }: { userId: string }) {
  const detail = await getAdminEntrepreneurDetail(userId);
  return (
    <AdminEntrepreneurDetailClient
      userId={userId}
      profile={detail.profile}
      assessment={detail.assessment}
      verification={detail.verification}
    />
  );
}

async function EnterpriseDashboardWrapper({
  range,
  startDate,
  endDate,
}: {
  range?: string;
  startDate?: string;
  endDate?: string;
}) {
  const [initialData, healthData] = await Promise.all([
    getPlatformEnterpriseOverview({
      range: (range as any) || "all",
      startDate,
      endDate,
    }),
    checkInfrastructureHealth(),
  ]);

  return (
    <EnterpriseAdminDashboardView
      initialData={initialData}
      healthData={healthData}
      currentRange={range || "all"}
    />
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
                {moduleName === "DOCTORS" ? <Link className="font-semibold text-[var(--primary-button)] mr-3" href={`/admin/doctor-application/${row.userId}`}>Review application</Link> : null}
                {moduleName === "LAWYERS" ? <Link className="font-semibold text-[var(--primary-button)] mr-3" href={`/admin/lawyer-application/${row.userId}`}>Review credentials</Link> : null}
                {moduleName === "EVENTS" ? <Link className="font-semibold text-[var(--primary-button)] mr-3" href={`/admin/event-host-application/${row.userId}`}>Review host details</Link> : null}
                {moduleName === "FITNESS" ? <Link className="font-semibold text-[var(--primary-button)] mr-3" href={`/admin/trainer-application/${row.userId}`}>Review profile</Link> : null}
                <ReviewButtons requestId={row.id} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function EventQueue({ status }: { status?: "PENDING_REVIEW" | "PUBLISHED" | "REJECTED" } = {}) {
  const where = status ? { status } : { status: { in: ["PENDING_REVIEW", "PUBLISHED", "REJECTED"] as ("PENDING_REVIEW" | "PUBLISHED" | "REJECTED")[] } };
  const rows = await prisma.event.findMany({ where, include: { host: { include: { user: true } }, tickets: true }, orderBy: { updatedAt: "desc" } });
  return (
    <div className="mt-4 grid gap-3">
      {rows.length === 0 ? (
        <p className="text-sm text-muted">No events in this view.</p>
      ) : (
        rows.map((row) => (
          <article key={row.id} className="surface rounded-2xl border border-line p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              {row.coverImage ? (
                <img src={row.coverImage} alt={row.title} className="h-16 w-28 rounded-xl border border-line object-cover shrink-0" />
              ) : null}
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[var(--rose-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--primary-button)] border border-[var(--rose-border)]">
                    {row.category}
                  </span>
                  <StatusBadge status={row.status} />
                </div>
                <h3 className="font-bold text-sm text-[var(--navy)] mt-1">{row.title}</h3>
                <p className="text-xs text-muted">
                  Host: {row.host.user.name} · Starts: {formatWhen(row.startsAt)} · {row.venue || row.mode}
                </p>
                <Link
                  href={`/admin/event-detail/${row.id}`}
                  className="mt-1.5 inline-block text-xs font-bold text-[var(--primary-button)] hover:underline"
                >
                  View Full Event Details →
                </Link>
              </div>
            </div>
            <div className="shrink-0">
              <ReviewButtons eventId={row.id} currentStatus={row.status} />
            </div>
          </article>
        ))
      )}
    </div>
  );
}

async function EventDetailAdmin({ eventId }: { eventId: string }) {
  const row = await prisma.event.findUnique({
    where: { id: eventId },
    include: { host: { include: { user: true } }, tickets: true },
  });
  if (!row) return <p className="mt-4 text-sm text-muted">Event not found.</p>;
  const details = (row.detailsJson as Record<string, unknown> | null) ?? {};

  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
      <article className="surface p-5 text-sm space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <h2 className="text-lg font-black text-[var(--navy)]">{row.title}</h2>
            <p className="text-xs text-muted">
              {row.category} · Organized by {row.organizerName} ({row.host.user.email})
            </p>
          </div>
          <StatusBadge status={row.status} />
        </div>

        {row.coverImage ? (
          <div>
            <p className="text-xs font-bold text-[var(--navy)] mb-1.5">Event Banner</p>
            <img src={row.coverImage} alt={row.title} className="max-h-60 w-full rounded-xl border border-line object-cover" />
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <div><strong>Format:</strong> {row.mode}</div>
          <div><strong>Starts:</strong> {formatWhen(row.startsAt)}</div>
          <div><strong>Ends:</strong> {formatWhen(row.endsAt)}</div>
          <div><strong>Registration Closes:</strong> {formatWhen(row.registrationDeadline)}</div>
          <div className="sm:col-span-2"><strong>Venue / Location:</strong> {row.venue || "Online"}</div>
          {row.meetingLink ? <div className="sm:col-span-2"><strong>Meeting Link:</strong> {row.meetingLink}</div> : null}
          {details.googleMapsUrl ? (
            <div className="sm:col-span-2">
              <strong>Map:</strong>{" "}
              <a href={String(details.googleMapsUrl)} target="_blank" rel="noreferrer" className="text-[var(--primary-button)] hover:underline">
                Open Google Maps ({String(details.latitude ?? "")}, {String(details.longitude ?? "")})
              </a>
            </div>
          ) : null}
          <div className="sm:col-span-2"><strong>Description:</strong> {row.description}</div>
          <div>
            <strong>Entry Fee &amp; Capacity:</strong>{" "}
            {row.tickets.map((t) => `${t.name}: ${t.priceMinor === 0 ? "Free" : formatPaise(t.priceMinor)} (Cap: ${t.capacity >= 999999 ? "Unlimited" : t.capacity})`).join(", ")}
          </div>
          <div><strong>Contact Info:</strong> {String(details.contactInfo || row.host.user.phone || "—")}</div>
          <div><strong>Cancellation Policy:</strong> {row.cancellationPolicy}</div>
          <div><strong>Refund Policy:</strong> {String(details.refundPolicy || "—")}</div>
          <div><strong>Age Restriction:</strong> {String(details.ageRestriction || "—")}</div>
          <div><strong>What to Bring:</strong> {String(details.whatToBring || "—")}</div>
        </div>
      </article>

      <article className="surface h-fit p-5 lg:sticky lg:top-24">
        <h2 className="font-semibold">Event Approval Decision</h2>
        <p className="mt-2 text-xs text-muted">
          Approve to publish on the public Women Events marketplace, or reject with a mandatory reason.
        </p>
        <div className="mt-4">
          <ReviewButtons eventId={row.id} currentStatus={row.status} />
        </div>
      </article>
    </div>
  );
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

            {Boolean(pData?.declarations) && (
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wider text-emerald-700">6. Signed Declarations</h3>
                <p className="mt-1 text-xs text-muted">✓ Accurate information confirmed · ✓ Credential ownership confirmed · ✓ Partner terms accepted</p>
              </div>
            )}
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

async function LawyerOverview() {
  const [statuses, consultations, matters, pendingList, recentMatters] = await Promise.all([
    prisma.verificationRequest.groupBy({ by: ["status"], where: { module: "LAWYERS" }, _count: true }),
    prisma.booking.count({ where: { module: "LAWYERS", status: "COMPLETED" } }),
    prisma.legalMatter.count(),
    prisma.verificationRequest.findMany({
      where: { module: "LAWYERS", status: "PENDING_REVIEW" },
      include: { user: { include: { lawyerProfile: true } }, documents: true },
      take: 5,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.legalMatter.findMany({
      include: {
        clientUser: { select: { name: true } },
        lawyerUser: { select: { name: true } },
      },
      take: 5,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const statusMap = Object.fromEntries(statuses.map((s) => [s.status, s._count]));

  return (
    <div className="space-y-6">
      {/* KPI METRIC CARDS */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <article className="surface rounded-2xl border border-line p-5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">Applications In Progress</span>
          <p className="mt-2 text-3xl font-black text-amber-600">{statusMap["PENDING_REVIEW"] || 0}</p>
          <p className="mt-1 text-xs text-muted">Awaiting Bar Council verification</p>
        </article>

        <article className="surface rounded-2xl border border-line p-5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">Verified Advocates</span>
          <p className="mt-2 text-3xl font-black text-emerald-700">{statusMap["APPROVED"] || 0}</p>
          <p className="mt-1 text-xs text-muted">Active in public directory</p>
        </article>

        <article className="surface rounded-2xl border border-line p-5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">Active Legal Matters</span>
          <p className="mt-2 text-3xl font-black text-[var(--navy)]">{matters}</p>
          <p className="mt-1 text-xs text-muted">Confidential case dossiers</p>
        </article>

        <article className="surface rounded-2xl border border-line p-5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">Completed Consultations</span>
          <p className="mt-2 text-3xl font-black text-[var(--primary-button)]">{consultations}</p>
          <p className="mt-1 text-xs text-muted">Closed counsel hearings</p>
        </article>
      </div>

      {/* OPERATIONAL QUEUE & RECENT ACTIVITY WORKSPACE */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pending Advocates Queue Preview */}
        <article className="surface rounded-2xl border border-line p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <h2 className="text-base font-bold text-[var(--navy)]">Pending Advocate Verifications</h2>
              <p className="text-xs text-muted">Bar Council enrollment check required</p>
            </div>
            <Link
              href="/admin/pending-lawyers"
              className="text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              View Full Queue →
            </Link>
          </div>

          {pendingList.length === 0 ? (
            <p className="text-xs text-muted py-6 text-center">No pending advocate applications.</p>
          ) : (
            <div className="divide-y divide-line">
              {pendingList.map((row) => (
                <div key={row.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-[var(--navy)]">
                      {row.user.name.startsWith("Adv.") ? row.user.name : `Adv. ${row.user.name}`}
                    </p>
                    <p className="text-[11px] text-muted">
                      {row.user.lawyerProfile?.city || "Chamber"} · {row.documents.length} credentials uploaded
                    </p>
                  </div>
                  <Link
                    href={`/admin/lawyer-application/${row.userId}`}
                    className="rounded-xl bg-[var(--rose-soft)] px-3 py-1.5 font-bold text-[var(--primary-button)] hover:bg-rose-100 transition shrink-0"
                  >
                    Review Credentials
                  </Link>
                </div>
              ))}
            </div>
          )}
        </article>

        {/* Recent Legal Matters Dossier Activity */}
        <article className="surface rounded-2xl border border-line p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <h2 className="text-base font-bold text-[var(--navy)]">Recent Confidential Matters</h2>
              <p className="text-xs text-muted">Case dossiers & conflict status</p>
            </div>
            <Link
              href="/admin/lawyer-matters"
              className="text-xs font-bold text-[var(--primary-button)] hover:underline"
            >
              All Matters →
            </Link>
          </div>

          {recentMatters.length === 0 ? (
            <p className="text-xs text-muted py-6 text-center">No recent legal matter activity.</p>
          ) : (
            <div className="divide-y divide-line">
              {recentMatters.map((matter) => (
                <div key={matter.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[10px] text-[var(--primary-button)]">
                        {matter.matterNumber}
                      </span>
                      {matter.conflictStatus === "CLEARED" ? (
                        <span className="rounded-full bg-emerald-100 px-1.5 py-0.2 text-[9px] font-bold text-emerald-800">Cleared</span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-1.5 py-0.2 text-[9px] font-bold text-amber-800">Review</span>
                      )}
                    </div>
                    <p className="font-semibold text-slate-800 mt-0.5">{matter.title}</p>
                    <p className="text-[11px] text-muted">Advocate: {matter.lawyerUser.name} · Client: {matter.clientUser.name}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 shrink-0">
                    {matter.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </article>
      </div>

      {/* Quick Actions Panel */}
      <div className="surface rounded-2xl border border-line p-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--navy)] mb-3">Quick Navigation & Operational Actions</h3>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/admin/pending-lawyers" className="rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition">
            📋 Pending Verification Queue
          </Link>
          <Link href="/admin/verified-lawyers" className="rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition">
            ⚖️ Verified Advocates List
          </Link>
          <Link href="/admin/lawyer-consultations" className="rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition">
            📅 Consultation Schedules
          </Link>
          <Link href="/admin/lawyer-matters" className="rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition">
            📁 Legal Matters Directory
          </Link>
        </div>
      </div>
    </div>
  );
}

async function LawyerConsultationsAdmin() {
  const rows = await prisma.booking.findMany({
    where: { module: "LAWYERS" },
    include: {
      member: { select: { name: true } },
      provider: { select: { name: true } },
      paymentOrder: { select: { status: true, amountMinor: true } },
      legalMatter: { select: { matterNumber: true, title: true, status: true } },
    },
    orderBy: { startsAt: "desc" },
    take: 50,
  });
  return (
    <div className="mt-4 grid gap-3">
      {rows.length === 0 ? (
        <p className="text-sm text-muted">No lawyer consultations recorded.</p>
      ) : (
        rows.map((row) => (
          <article key={row.id} className="surface p-4 text-sm space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[var(--navy)]">{row.provider.name} · Client: {row.member.name}</span>
              <StatusBadge status={row.status} />
            </div>
            <p className="text-muted text-xs">
              {formatWhen(row.startsAt)} · Mode: {row.mode} · Fee: {formatPaise(row.amountMinor)}
            </p>
            {row.legalMatter && (
              <p className="text-[11px] font-mono text-[var(--primary-button)]">
                Matter: {row.legalMatter.matterNumber} ({row.legalMatter.title})
              </p>
            )}
          </article>
        ))
      )}
    </div>
  );
}

async function LawyerMattersAdmin() {
  const rows = await prisma.legalMatter.findMany({
    include: {
      clientUser: { select: { name: true } },
      lawyerUser: { select: { name: true } },
      documents: { select: { id: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });
  return (
    <div className="mt-4 grid gap-3">
      {rows.length === 0 ? (
        <p className="text-sm text-muted">No legal matters recorded.</p>
      ) : (
        rows.map((row) => (
          <article key={row.id} className="surface p-4 text-sm flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-xs text-[var(--primary-button)]">{row.matterNumber}</span>
                {row.conflictStatus === "CLEARED" ? (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">Conflict Cleared</span>
                ) : (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">Conflict Review</span>
                )}
              </div>
              <p className="font-bold text-[var(--navy)] mt-0.5">{row.title}</p>
              <p className="text-muted text-xs">Advocate: {row.lawyerUser.name} · Client: {row.clientUser.name} · Category: {row.category}</p>
            </div>
            <div className="text-right">
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{row.status}</span>
              <p className="text-[11px] text-muted mt-1">{row.documents.length} confidential files</p>
            </div>
          </article>
        ))
      )}
    </div>
  );
}

async function LawyerApplication({ userId }: { userId: string }) {
  const row = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId, module: "LAWYERS" } },
    include: {
      user: { include: { lawyerProfile: true } },
      documents: { include: { file: true } },
      history: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!row) return <p className="mt-4 text-sm text-muted">No lawyer application for this account.</p>;
  const profile = row.user.lawyerProfile;
  const pData = (profile?.professionalData && typeof profile.professionalData === "object"
    ? (profile.professionalData as Record<string, unknown>)
    : null) as {
    personal?: {
      firstName?: string;
      lastName?: string;
      designation?: string;
      phone?: string;
      whatsapp?: string;
      city?: string;
      state?: string;
      pinCode?: string;
      languages?: string[];
      avatarFileId?: string;
      chamberPhotoIds?: string[];
    };
    enrollment?: { stateBarCouncil?: string; enrollmentNumber?: string; enrollmentYear?: number; placeOfEnrollment?: string; copNumber?: string; aibeStatus?: string };
    education?: { qualificationsList?: Array<{ degreeName?: string; stream?: string; university?: string; college?: string; country?: string; completionYear?: string | number }> };
    practice?: { primary?: string; additional?: string[]; areas?: string[]; clientFocus?: string[]; professionalExpertise?: string[]; servicesOffered?: string; bio?: string; approach?: string };
    experience?: { totalYears?: number; currentDesignation?: string; currentChambers?: string; history?: Array<{ organization?: string; designation?: string; practiceArea?: string; currentlyWorking?: boolean; startDate?: string; endDate?: string }> };
    courts?: { primaryCourts?: string[]; jurisdictionStates?: string[]; barAssociationMemberships?: string };
    office?: { name?: string; practiceType?: string; address?: string; country?: string; city?: string; state?: string; pinCode?: string; landmark?: string; facilities?: string[] };
    consultation?: {
      modes?: string;
      selectedModes?: string[];
      feeOnline?: string;
      feeInPerson?: string;
      durationMinutes?: number;
      bufferMinutes?: number;
      breakStart?: string;
      breakEnd?: string;
      blockedDates?: string[];
      schedule?: Record<string, { enabled?: boolean; start?: string; end?: string }>;
      cancellationPolicy?: string;
    };
    payout?: { upiId?: string; accountType?: string; accountHolderName?: string; bankName?: string; branchName?: string; ifscCode?: string; accountLast4?: string };
    declarations?: { accurateInfo?: boolean; ownershipOfCredentials?: boolean; agreeToPartnerTerms?: boolean; advocateConductAgreement?: boolean; clientConfidentialityAgreement?: boolean };
  } | null;

  const avatarFileId = pData?.personal?.avatarFileId;
  const chamberPhotoIds = Array.isArray(pData?.personal?.chamberPhotoIds) ? pData.personal.chamberPhotoIds : [];
  const enabledDays = pData?.consultation?.schedule
    ? Object.entries(pData.consultation.schedule)
        .filter(([, v]) => v?.enabled)
        .map(([day, v]) => `${day}: ${v?.start || "09:00"}-${v?.end || "18:00"}`)
    : [];

  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
      <article className="surface p-5 text-sm space-y-4">
        <div className="border-b border-line pb-3 flex items-start gap-4">
          {avatarFileId ? (
            <img
              src={`/api/files/${avatarFileId}`}
              alt={row.user.name}
              className="h-16 w-16 rounded-2xl border border-line object-cover shrink-0"
            />
          ) : null}
          <div>
            <p className="font-bold text-base text-[var(--navy)]">
              {row.user.name.startsWith("Adv.") ? row.user.name : `Adv. ${row.user.name}`}
              {pData?.personal?.designation ? ` · ${pData.personal.designation}` : ""}
            </p>
            <p className="text-xs text-muted">
              {row.user.email} · Phone: {row.user.phone || "Not provided"}
              {pData?.personal?.whatsapp ? ` · WhatsApp: ${pData.personal.whatsapp}` : ""}
            </p>
            {pData?.personal?.languages && pData.personal.languages.length > 0 ? (
              <p className="text-xs text-muted mt-0.5">Languages: {pData.personal.languages.join(", ")}</p>
            ) : null}
            <div className="mt-2"><StatusBadge status={row.status} /></div>
          </div>
        </div>

        {profile ? (
          <div className="space-y-4">
            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--primary-button)]">1. Bar Council Licensure &amp; Enrollment</h3>
              <dl className="mt-1.5 grid gap-1 text-xs">
                <div><strong>State Bar Council:</strong> {pData?.enrollment?.stateBarCouncil || "Not specified"}</div>
                <div><strong>Enrollment Number:</strong> <span className="font-mono font-bold">{profile.barCouncilId}</span></div>
                {pData?.enrollment?.enrollmentYear ? <div><strong>Enrollment Year:</strong> {pData.enrollment.enrollmentYear}</div> : null}
                {pData?.enrollment?.aibeStatus ? <div><strong>AIBE Status:</strong> {pData.enrollment.aibeStatus}</div> : null}
                {pData?.enrollment?.placeOfEnrollment ? <div><strong>Place of Enrollment:</strong> {pData.enrollment.placeOfEnrollment}</div> : null}
                {pData?.enrollment?.copNumber && <div><strong>Certificate of Practice (COP):</strong> {pData.enrollment.copNumber}</div>}
              </dl>
            </div>

            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--primary-button)]">2. Legal Specialization &amp; Practice Scope</h3>
              <dl className="mt-1.5 grid gap-1 text-xs">
                <div>
                  <strong>Practice Areas:</strong>{" "}
                  {pData?.practice?.areas && pData.practice.areas.length > 0
                    ? pData.practice.areas.join(", ")
                    : pData?.practice?.primary || profile.practiceAreas}
                </div>
                {pData?.practice?.clientFocus && pData.practice.clientFocus.length > 0 && (
                  <div><strong>Client Focus:</strong> {pData.practice.clientFocus.join(", ")}</div>
                )}
                {pData?.practice?.additional && pData.practice.additional.length > 0 && (
                  <div><strong>Additional Practice Areas:</strong> {pData.practice.additional.join(", ")}</div>
                )}
                {pData?.practice?.professionalExpertise && pData.practice.professionalExpertise.length > 0 && (
                  <div><strong>Core Expertise:</strong> {pData.practice.professionalExpertise.join(", ")}</div>
                )}
                <div><strong>Cumulative Experience:</strong> {profile.experienceYears} Years at the Bar</div>
                <div><strong>Current Designation:</strong> {pData?.personal?.designation || pData?.experience?.currentDesignation || "Advocate"}</div>
                {pData?.experience?.currentChambers ? <div><strong>Current Chambers:</strong> {pData.experience.currentChambers}</div> : null}
                {pData?.practice?.servicesOffered ? <div><strong>Services Offered:</strong> {pData.practice.servicesOffered}</div> : null}
                <div><strong>Biography:</strong> {profile.bio}</div>
              </dl>
            </div>

            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--primary-button)]">3. Academic &amp; Legal Qualifications</h3>
              <dl className="mt-1.5 grid gap-1 text-xs">
                <div><strong>Qualifications Listed:</strong> {profile.qualifications}</div>
                {pData?.education?.qualificationsList && pData.education.qualificationsList.length > 0 ? (
                  pData.education.qualificationsList.map((q, i: number) => (
                    <div key={i} className="pl-2 border-l-2 border-line text-muted">
                      <strong>{q.degreeName}</strong> ({q.stream || "General Law"}) · {q.university} {q.college ? `[${q.college}]` : ""} ({q.completionYear})
                    </div>
                  ))
                ) : (
                  <p className="text-muted">Standard legal qualifications on record.</p>
                )}
              </dl>
            </div>

            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--primary-button)]">4. Chambers, Facilities &amp; Consultation Tariffs</h3>
              <dl className="mt-1.5 grid gap-1 text-xs">
                <div>
                  <strong>Chambers Address:</strong> {profile.officeAddress}, {profile.city}
                  {pData?.office?.state ? `, ${pData.office.state}` : ""}
                  {pData?.office?.country ? `, ${pData.office.country}` : ""}
                  {pData?.office?.pinCode ? ` - ${pData.office.pinCode}` : ""}
                </div>
                {pData?.office?.facilities && pData.office.facilities.length > 0 && (
                  <div><strong>Chamber Facilities:</strong> {pData.office.facilities.join(", ")}</div>
                )}
                <div><strong>Permitted Modes:</strong> {profile.modes}</div>
                <div><strong>Online Video Fee:</strong> {formatPaise(profile.feeOnlineMinor > 0 ? profile.feeOnlineMinor : profile.feeMinor)}</div>
                <div><strong>In-Person Fee:</strong> {formatPaise(profile.feeInPersonMinor > 0 ? profile.feeInPersonMinor : profile.feeMinor)}</div>
                {pData?.consultation?.durationMinutes && (
                  <div>
                    <strong>Session &amp; Buffer:</strong> {pData.consultation.durationMinutes} mins
                    {typeof pData.consultation.bufferMinutes === "number" ? ` (+${pData.consultation.bufferMinutes} min buffer)` : ""}
                    {pData.consultation.breakStart && pData.consultation.breakEnd ? ` · Break ${pData.consultation.breakStart}-${pData.consultation.breakEnd}` : ""}
                  </div>
                )}
                {enabledDays.length > 0 && (
                  <div><strong>Weekly Schedule:</strong> {enabledDays.join(" · ")}</div>
                )}
                {pData?.consultation?.blockedDates && pData.consultation.blockedDates.length > 0 && (
                  <div><strong>Blocked Dates:</strong> {pData.consultation.blockedDates.join(", ")}</div>
                )}
              </dl>
              {chamberPhotoIds.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs font-semibold text-[var(--navy)] mb-1.5">Chamber Photos ({chamberPhotoIds.length})</p>
                  <div className="flex flex-wrap gap-2">
                    {chamberPhotoIds.map((fid) => (
                      <Link key={fid} href={`/api/files/${fid}`} target="_blank">
                        <img
                          src={`/api/files/${fid}`}
                          alt="Chamber photo"
                          className="h-16 w-24 rounded-xl border border-line object-cover hover:opacity-90"
                        />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {pData?.payout && (pData.payout.bankName || pData.payout.upiId) ? (
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--primary-button)]">5. Payout &amp; Banking Details</h3>
                <dl className="mt-1.5 grid gap-1 text-xs">
                  {pData.payout.accountHolderName && <div><strong>Account Holder:</strong> {pData.payout.accountHolderName}</div>}
                  {pData.payout.bankName && (
                    <div>
                      <strong>Bank:</strong> {pData.payout.bankName}
                      {pData.payout.branchName ? ` (${pData.payout.branchName})` : ""}
                      {pData.payout.accountLast4 ? ` · ****${pData.payout.accountLast4}` : ""}
                    </div>
                  )}
                  {pData.payout.ifscCode && <div><strong>IFSC:</strong> {pData.payout.ifscCode}</div>}
                  {pData.payout.upiId && <div><strong>UPI ID:</strong> {pData.payout.upiId}</div>}
                </dl>
              </div>
            ) : null}

            {Boolean(pData?.declarations) && (
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wider text-emerald-700">6. Signed Legal Declarations (All 5 Affirmed)</h3>
                <p className="mt-1 text-xs text-muted">
                  ✓ Accurate information confirmed · ✓ Active Bar Council license affirmed · ✓ Fight D Fear partner terms accepted · ✓ BCI professional conduct standards accepted · ✓ Client legal privilege &amp; confidentiality affirmed
                </p>
              </div>
            )}
          </div>
        ) : <p className="mt-4">Professional lawyer profile has not been saved.</p>}

        <div className="border-t border-line pt-4">
          <h2 className="font-bold text-xs uppercase tracking-wider text-[var(--navy)]">Submitted Bar Council Documents</h2>
          {row.documents.length === 0 ? (
            <p className="mt-2 text-xs text-muted">No credential documents uploaded.</p>
          ) : (
            row.documents.map((document) => (
              <p key={document.id} className="mt-2 text-xs">
                <Link className="font-semibold text-[var(--primary-button)] hover:underline" href={`/api/files/${document.fileId}`} target="_blank">
                  📄 {document.kind}: {document.file.fileName}
                </Link>
              </p>
            ))
          )}
        </div>

        <div className="border-t border-line pt-4">
          <h2 className="font-bold text-xs uppercase tracking-wider text-[var(--navy)]">Verification Audit History</h2>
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
          Review the submitted State Bar Council enrollment certificate and law degree documents before making an official approval determination.
        </p>
        <div className="mt-4">
          <ReviewButtons requestId={row.id} currentStatus={row.status} />
        </div>
      </article>
    </div>
  );
}

async function EventHostsOverview({ q, status }: { q?: string; status?: string }) {
  const hosts = await prisma.user.findMany({
    where: {
      role: "EVENT_HOST",
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { eventHostProfile: { organization: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    include: {
      eventHostProfile: true,
      verificationRequests: { where: { module: "EVENTS" } },
    },
    orderBy: { createdAt: "desc" },
  });

  const allReqs = hosts.map((h) => h.verificationRequests[0]?.status || "INCOMPLETE");
  const totalHosts = hosts.length;
  const pendingCount = allReqs.filter((s) => s === "PENDING_REVIEW").length;
  const approvedCount = allReqs.filter((s) => s === "APPROVED").length;
  const rejectedCount = allReqs.filter((s) => s === "REJECTED" || s === "CHANGES_REQUESTED").length;
  const incompleteCount = allReqs.filter((s) => s === "INCOMPLETE" || s === "DRAFT").length;

  const filtered = status
    ? hosts.filter((h) => (h.verificationRequests[0]?.status || "INCOMPLETE") === status)
    : hosts;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <article className="surface p-4 text-sm">
          <p className="text-xs text-muted">Total Registered Hosts</p>
          <p className="mt-1 text-2xl font-black text-[var(--navy)]">{totalHosts}</p>
        </article>
        <article className="surface p-4 text-sm">
          <p className="text-xs text-muted">Pending Verification</p>
          <p className="mt-1 text-2xl font-black text-amber-600">{pendingCount}</p>
        </article>
        <article className="surface p-4 text-sm">
          <p className="text-xs text-muted">Approved Hosts</p>
          <p className="mt-1 text-2xl font-black text-emerald-700">{approvedCount}</p>
        </article>
        <article className="surface p-4 text-sm">
          <p className="text-xs text-muted">Rejected Hosts</p>
          <p className="mt-1 text-2xl font-black text-rose-600">{rejectedCount}</p>
        </article>
        <article className="surface p-4 text-sm">
          <p className="text-xs text-muted">Incomplete Profiles</p>
          <p className="mt-1 text-2xl font-black text-slate-600">{incompleteCount}</p>
        </article>
      </div>

      <form method="get" className="surface p-4 flex flex-wrap items-center gap-3">
        <input
          name="q"
          defaultValue={q || ""}
          placeholder="Search host name, email, or organization..."
          className="flex-1 min-w-[200px] text-xs"
        />
        <select name="status" defaultValue={status || ""} className="text-xs">
          <option value="">All Statuses</option>
          <option value="PENDING_REVIEW">Pending Verification</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="INCOMPLETE">Incomplete</option>
        </select>
        <button type="submit" className="rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white">
          Filter
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="data-table min-w-[760px]">
          <thead>
            <tr>
              <th>Host &amp; Organization</th>
              <th>City</th>
              <th>Verification Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4}>No event hosts match this filter.</td>
              </tr>
            ) : (
              filtered.map((h) => {
                const vStatus = h.verificationRequests[0]?.status || "INCOMPLETE";
                return (
                  <tr key={h.id}>
                    <td>
                      <p className="font-semibold text-[var(--navy)]">{h.name}</p>
                      <p className="text-xs text-muted">
                        {h.eventHostProfile?.organization || "No organization yet"} · {h.email}
                      </p>
                    </td>
                    <td className="text-xs">{h.eventHostProfile?.city || "—"}</td>
                    <td>
                      <StatusBadge status={vStatus} />
                    </td>
                    <td>
                      <Link
                        href={`/admin/event-host-application/${h.id}`}
                        className="inline-flex items-center rounded-xl bg-[var(--navy)] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function EventHostApplication({ userId }: { userId: string }) {
  const row = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId, module: "EVENTS" } },
    include: {
      user: { include: { eventHostProfile: true } },
      documents: { include: { file: true } },
      history: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!row) return <p className="mt-4 text-sm text-muted">No event host application found for this account.</p>;

  const profile = row.user.eventHostProfile;
  const pData = (profile?.professionalData && typeof profile.professionalData === "object"
    ? (profile.professionalData as EventHostProfessionalData)
    : null);

  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
      <article className="surface p-5 text-sm space-y-5">
        <div className="flex flex-wrap items-start gap-4 border-b border-line pb-4">
          {pData?.visuals?.profilePhotoFileId ? (
            <img
              src={`/api/files/${pData.visuals.profilePhotoFileId}`}
              alt={row.user.name}
              className="h-16 w-16 rounded-2xl border border-line object-cover"
            />
          ) : null}
          {pData?.visuals?.brandLogoFileId ? (
            <img
              src={`/api/files/${pData.visuals.brandLogoFileId}`}
              alt="Brand Logo"
              className="h-16 w-16 rounded-2xl border border-line object-contain bg-white"
            />
          ) : null}
          <div>
            <p className="font-bold text-base text-[var(--navy)]">{row.user.name}</p>
            <p className="text-xs text-muted">{row.user.email} · Phone: {row.user.phone || "Not provided"}</p>
            <div className="mt-2"><StatusBadge status={row.status} /></div>
          </div>
        </div>

        {profile ? (
          <div className="space-y-4 text-xs">
            <div>
              <h3 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">1. Host Identity &amp; Organization Details</h3>
              <dl className="mt-1.5 grid gap-1 sm:grid-cols-2">
                <div><strong>Full Name:</strong> {pData?.identity?.fullName || row.user.name}</div>
                <div><strong>Organization Type:</strong> {pData?.identity?.organizationType || "—"}</div>
                <div><strong>Organization Name:</strong> {pData?.identity?.organizationName || profile.organization || "—"}</div>
                <div><strong>Official Phone:</strong> {pData?.identity?.officialPhone || row.user.phone || "—"}</div>
                <div><strong>WhatsApp:</strong> {pData?.identity?.whatsappNumber || "—"}</div>
                <div><strong>Credential / GST / NGO No:</strong> <span className="font-mono font-bold">{pData?.identity?.credentialNumber || "—"}</span></div>
                <div><strong>Years of Experience:</strong> {pData?.identity?.yearsOfExperience ?? "—"}</div>
                <div><strong>Previous Events:</strong> {pData?.identity?.previousEventsConducted ?? "—"}</div>
              </dl>
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">2. Venue Base &amp; Operational Location</h3>
              <dl className="mt-1.5 grid gap-1">
                <div>
                  <strong>Address:</strong> {[pData?.location?.streetAddress, pData?.location?.city || profile.city, pData?.location?.state, pData?.location?.country, pData?.location?.pincode].filter(Boolean).join(", ") || "—"}
                </div>
                {pData?.location?.latitude != null && pData?.location?.longitude != null ? (
                  <div><strong>Coordinates:</strong> {pData.location.latitude}, {pData.location.longitude}</div>
                ) : null}
                {pData?.location?.googleMapsLink ? (
                  <div>
                    <a href={pData.location.googleMapsLink} target="_blank" rel="noreferrer" className="font-semibold text-[var(--primary-button)] hover:underline">
                      Open Location on Google Maps →
                    </a>
                  </div>
                ) : null}
              </dl>
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">3. Event Categories Offered</h3>
              <p className="mt-1">{pData?.categories?.selected?.join(", ") || "—"}</p>
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">4. Target Audience &amp; Session Modality</h3>
              <p className="mt-1"><strong>Target Groups:</strong> {pData?.audience?.targetGroups?.join(", ") || "—"}</p>
              <p className="mt-1"><strong>Modalities:</strong> {pData?.audience?.sessionModalities?.join(", ") || "—"}</p>
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">5. Venue Amenities &amp; Facilities</h3>
              <p className="mt-1">{pData?.amenities?.selected?.join(", ") || "—"}</p>
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">6. Operating Days &amp; Schedule</h3>
              <p className="mt-1">
                <strong>Days:</strong> {pData?.schedule?.openDays?.join(", ") || "—"} ·{" "}
                <strong>Hours:</strong> {pData?.schedule?.openingTime || "—"} to {pData?.schedule?.closingTime || "—"}
              </p>
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">7. About Organization &amp; Mission Bio</h3>
              <p className="mt-1">{pData?.bio?.missionBio || profile.bio || "—"}</p>
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">8. Typical Event Offering &amp; Pricing</h3>
              <p className="mt-1">
                Duration: {pData?.offering?.typicalDurationMinutes || "—"} mins · Capacity: {pData?.offering?.expectedParticipants || "—"} seats · Typical Price: ₹{pData?.offering?.typicalTicketPriceInr ?? "0"}
              </p>
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">9. Payout &amp; Financial Settlement Details</h3>
              <p className="mt-1">
                <strong>UPI ID:</strong> {pData?.payout?.upiId || "—"} ·{" "}
                <strong>Bank:</strong> {pData?.payout?.bankName || "—"} ({pData?.payout?.accountType || "—"}) ·{" "}
                <strong>Account:</strong> {pData?.payout?.accountMasked || "—"} ·{" "}
                <strong>IFSC:</strong> {pData?.payout?.ifscCode || "—"}
              </p>
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">10. Visuals, Brand &amp; Verification Documents</h3>
              {pData?.visuals?.idProofFileId ? (
                <p className="mt-1">
                  <Link href={`/api/files/${pData.visuals.idProofFileId}`} target="_blank" className="font-semibold text-[var(--primary-button)] hover:underline">
                    📄 Open {pData.visuals.idProofType || "ID Proof"} Document
                  </Link>
                </p>
              ) : null}
              {pData?.visuals?.galleryFileIds && pData.visuals.galleryFileIds.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {pData.visuals.galleryFileIds.map((fid) => (
                    <Link key={fid} href={`/api/files/${fid}`} target="_blank">
                      <img src={`/api/files/${fid}`} alt="Event gallery" className="h-16 w-24 rounded-xl border border-line object-cover" />
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>

            <div>
              <h3 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">11. Social Media &amp; Web Presence</h3>
              <p className="mt-1">
                Website: {pData?.social?.website || "—"} · Instagram: {pData?.social?.instagram || "—"} · Facebook: {pData?.social?.facebook || "—"} · LinkedIn: {pData?.social?.linkedin || "—"}
              </p>
            </div>
          </div>
        ) : <p className="mt-4">Event Host profile has not been completed.</p>}

        <div className="border-t border-line pt-4">
          <h2 className="font-bold text-xs uppercase tracking-wider text-[var(--navy)]">Uploaded Verification Documents</h2>
          {row.documents.length === 0 ? (
            <p className="mt-2 text-xs text-muted">No credential documents uploaded.</p>
          ) : (
            row.documents.map((document) => (
              <p key={document.id} className="mt-2 text-xs">
                <Link className="font-semibold text-[var(--primary-button)] hover:underline" href={`/api/files/${document.fileId}`} target="_blank">
                  📄 {document.kind}: {document.file.fileName}
                </Link>
              </p>
            ))
          )}
        </div>

        <div className="border-t border-line pt-4">
          <h2 className="font-bold text-xs uppercase tracking-wider text-[var(--navy)]">Verification Audit History</h2>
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
          Review all 11 sections and uploaded documents before approving or rejecting (reason mandatory for rejection).
        </p>
        <div className="mt-4">
          <ReviewButtons requestId={row.id} currentStatus={row.status} />
        </div>
      </article>
    </div>
  );
}
