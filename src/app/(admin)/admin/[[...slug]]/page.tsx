import { redirect } from "next/navigation";
import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { isAdmin } from "@/lib/rbac";
import { prisma } from "@/server/database/prisma";
import { ReviewButtons } from "@/components/forms/review-buttons";
import { formatWhen } from "@/lib/time";
import { formatPaise } from "@/lib/money";
import { ROLE_LABELS } from "@/config/status";
import type { VerificationStatus } from "@prisma/client";
import { AdminDashboardShell } from "@/components/layout/admin-dashboard-shell";
import { StatusBadge } from "@/components/common/status-badge";
import type { DoctorProfessionalData } from "@/lib/doctor-profile";
import type { EventHostProfessionalData } from "@/lib/event-host-profile";
import { FitnessAdminOverview, FitnessAttendanceAdmin, FitnessBookingsAdmin, FitnessClassesAdmin, FitnessFeedbackAdmin, FitnessPackagesAdmin, FitnessSessionsAdmin, FitnessTrainerQueue, FitnessTransactionsAdmin, TrainerApplication } from "@/components/admin/fitness-admin-panels";
import { MartialAdminOverview, MartialAttendanceAdmin, MartialBatchesAdmin, MartialCentreApplication, MartialCentreQueue, MartialComplaintsAdmin, MartialEnrollmentsAdmin, MartialGradingAdmin } from "@/components/admin/martial-admin-panels";
import { EnterpriseAdminDashboardView } from "@/components/admin/enterprise-admin-dashboard-view";
import { AdminEntrepreneurDetailClient, AdminEntrepreneurListClient, AdminEntrepreneurOverviewClient } from "@/components/admin/entrepreneur-admin-panels";
import { AdminInvestorDetailClient, AdminInvestorListClient } from "@/components/admin/investor-admin-panels";
import {
  AdminFundingCoordinationPanel,
  AdminFundingReportsPanel,
  AdminInterestIntroductionPanel,
  AdminProposalReviewPanel,
  AdminRefundDisputePanel,
} from "@/components/admin/funding-admin-panels";
import { getAdminEntrepreneurDetail, getAdminEntrepreneurOverview, listAdminEntrepreneurs } from "@/server/services/entrepreneur-service";
import { getAdminInvestorDetail, listAdminInvestors } from "@/server/services/investor-service";
import { getAdminFundingOverview, listAdminProposals } from "@/server/services/funding-service";
import { AdminMembersClient } from "@/components/admin/admin-members-client";
import { AdminTransactionsClient } from "@/components/admin/admin-transactions-client";
import { AdminAuditClient } from "@/components/admin/admin-audit-client";
import { AdminCommissionClient } from "@/components/admin/admin-commission-client";
import { DoctorOverviewClient } from "@/components/admin/doctors/doctor-overview-client";
import { DoctorQueueClient } from "@/components/admin/doctors/doctor-queue-client";
import { DoctorApplicationClient } from "@/components/admin/doctors/doctor-application-client";
import { DoctorAppointmentsClient } from "@/components/admin/doctors/doctor-appointments-client";
import { DoctorCommissionsClient } from "@/components/admin/doctors/doctor-commissions-client";
import { DoctorReviewsClient } from "@/components/admin/doctors/doctor-reviews-client";
import { DoctorEmptyState } from "@/components/admin/doctors/doctor-shared-ui";
import {
  getDoctorApplicationDetail,
  getDoctorOverview,
  queryDoctorAppointments,
  queryDoctorCommissions,
  queryDoctorReviews,
  queryDoctorVerificationQueue,
} from "@/server/services/doctor-admin-service";
import { LawyerOverviewClient } from "@/components/admin/lawyers/lawyer-overview-client";
import { LawyerQueueClient } from "@/components/admin/lawyers/lawyer-queue-client";
import { LawyerApplicationClient } from "@/components/admin/lawyers/lawyer-application-client";
import { LawyerConsultationsClient } from "@/components/admin/lawyers/lawyer-consultations-client";
import { LawyerMattersClient } from "@/components/admin/lawyers/lawyer-matters-client";
import { LawyerCommissionsClient } from "@/components/admin/lawyers/lawyer-commissions-client";
import { LawyerReviewsClient } from "@/components/admin/lawyers/lawyer-reviews-client";
import { LawyerEmptyState } from "@/components/admin/lawyers/lawyer-shared-ui";
import {
  getLawyerApplicationDetail,
  getLawyerOverview,
  queryLawyerCommissions,
  queryLawyerConsultations,
  queryLawyerMatters,
  queryLawyerReviews,
  queryLawyerVerificationQueue,
} from "@/server/services/lawyer-admin-service";
import { getCommissionWorkspace } from "@/server/services/commission-service";
import { queryAdminAuditLogs, queryAdminMembers, queryAdminTransactions } from "@/server/services/admin-ops-service";
import { getPlatformEnterpriseOverview, checkInfrastructureHealth, type PlatformFilterParams } from "@/server/services/platform-overview-service";
import {
  GlowAdminApplication,
  GlowAdminAppointments,
  GlowAdminOverview,
  GlowAdminPackagesOffers,
  GlowAdminQueue,
  GlowAdminReviews,
  GlowAdminServices,
} from "@/components/admin/glow-admin-panels";
import { CreatorHubAdminPanel } from "@/components/admin/creator-hub-admin-panel";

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
    openCreatorReports,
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
    prisma.contentReport.count({ where: { status: { in: ["OPEN", "UNDER_REVIEW"] } } }),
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
    openCreatorReports,
  };

  return (
    <AdminDashboardShell
      name={user.name}
      roleLabel={ROLE_LABELS[user.role] || "Administrator"}
      badges={badges}
    >
      <section className="space-y-6">
        {![
          "dashboard",
          "members",
          "transactions",
          "audit",
          "commission-management",
          "doctor-overview",
          "pending-doctors",
          "verified-doctors",
          "changes-requested-doctors",
          "rejected-doctors",
          "suspended-doctors",
          "doctor-appointments",
          "doctor-commissions",
          "doctor-reviews",
          "doctor-application",
          "lawyer-overview",
          "lawyer-verification",
          "pending-lawyers",
          "verified-lawyers",
          "changes-requested-lawyers",
          "rejected-lawyers",
          "suspended-lawyers",
          "lawyer-consultations",
          "lawyer-matters",
          "lawyer-commissions",
          "lawyer-reviews",
          "lawyer-application",
          "martial-overview",
          "martial-pending",
          "martial-verified",
          "martial-changes",
          "martial-rejected",
          "martial-suspended",
          "martial-centre",
          "martial-enrollments",
          "martial-batches",
          "martial-attendance",
          "martial-grading",
          "martial-complaints",
          "martialManagement",
          "glow-overview",
          "pending-providers",
          "verified-salons",
          "changes-requested-salons",
          "rejected-salons",
          "suspended-salons",
          "glow-services",
          "glow-packages",
          "glow-appointments",
          "glow-reviews",
          "glow-application",
          "entrepreneur-overview",
          "pending-entrepreneurs",
          "verified-entrepreneurs",
          "changes-requested-entrepreneurs",
          "rejected-entrepreneurs",
          "suspended-entrepreneurs",
          "entrepreneur-application",
        ].includes(key) && (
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
        {key === "creator-hub-overview" ? <CreatorHubAdminPanel section="overview" /> : null}
        {key === "creator-hub-reports" ? <CreatorHubAdminPanel section="reports" /> : null}
        {key === "creator-hub-content" ? <CreatorHubAdminPanel section="content" /> : null}
        {key === "creator-hub-groups" ? <CreatorHubAdminPanel section="groups" /> : null}
        {key === "creator-hub-restricted" ? <CreatorHubAdminPanel section="restricted" /> : null}
        {key === "creator-hub-history" ? <CreatorHubAdminPanel section="history" /> : null}
        {key === "doctor-overview" ? <DoctorOverview range={query.range} startDate={query.startDate} endDate={query.endDate} /> : null}
        {key === "pending-doctors" ? <DoctorQueue status="PENDING_REVIEW" query={query} /> : null}
        {key === "verified-doctors" ? <DoctorQueue status="APPROVED" query={query} /> : null}
        {key === "changes-requested-doctors" ? <DoctorQueue status="CHANGES_REQUESTED" query={query} /> : null}
        {key === "rejected-doctors" ? <DoctorQueue status="REJECTED" query={query} /> : null}
        {key === "suspended-doctors" ? <DoctorQueue status="SUSPENDED" query={query} /> : null}
        {key === "doctor-appointments" ? <DoctorAppointments query={query} /> : null}
        {key === "doctor-commissions" ? <DoctorCommissions query={query} /> : null}
        {key === "doctor-reviews" ? <DoctorReviews query={query} /> : null}
        {key === "doctor-application" && slug[1] ? <DoctorApplication userId={slug[1]} /> : null}
        {key === "lawyer-overview" ? <LawyerOverview range={query.range} startDate={query.startDate} endDate={query.endDate} /> : null}
        {(key === "pending-lawyers" || key === "lawyer-verification") ? <LawyerQueue status="PENDING_REVIEW" query={query} /> : null}
        {key === "verified-lawyers" ? <LawyerQueue status="APPROVED" query={query} /> : null}
        {key === "changes-requested-lawyers" ? <LawyerQueue status="CHANGES_REQUESTED" query={query} /> : null}
        {key === "rejected-lawyers" ? <LawyerQueue status="REJECTED" query={query} /> : null}
        {key === "suspended-lawyers" ? <LawyerQueue status="SUSPENDED" query={query} /> : null}
        {key === "lawyer-consultations" ? <LawyerConsultations query={query} /> : null}
        {key === "lawyer-matters" ? <LawyerMatters query={query} /> : null}
        {key === "lawyer-commissions" ? <LawyerCommissions query={query} /> : null}
        {key === "lawyer-reviews" ? <LawyerReviews query={query} /> : null}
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
        {key === "martial-overview" ? <MartialAdminOverview /> : null}
        {key === "martial-pending" ? <MartialCentreQueue status="PENDING_REVIEW" query={query} /> : null}
        {key === "martial-verified" ? <MartialCentreQueue status="APPROVED" query={query} /> : null}
        {key === "martial-changes" ? <MartialCentreQueue status="CHANGES_REQUESTED" query={query} /> : null}
        {key === "martial-rejected" ? <MartialCentreQueue status="REJECTED" query={query} /> : null}
        {key === "martial-suspended" ? <MartialCentreQueue status="SUSPENDED" query={query} /> : null}
        {key === "martial-centre" && slug[1] ? <MartialCentreApplication userId={slug[1]} /> : null}
        {key === "martial-enrollments" ? <MartialEnrollmentsAdmin query={query} /> : null}
        {key === "martial-batches" ? <MartialBatchesAdmin query={query} /> : null}
        {key === "martial-attendance" ? <MartialAttendanceAdmin query={query} /> : null}
        {key === "martial-grading" ? <MartialGradingAdmin query={query} /> : null}
        {key === "martial-complaints" ? <MartialComplaintsAdmin query={query} /> : null}
        {key === "martialManagement" ? <MartialCentreQueue status="ALL" query={query} /> : null}
        {key === "glow-overview" ? <GlowAdminOverview query={query} /> : null}
        {key === "pending-providers" ? <GlowAdminQueue status="PENDING_REVIEW" query={query} /> : null}
        {key === "verified-salons" ? <GlowAdminQueue status="APPROVED" query={query} /> : null}
        {key === "changes-requested-salons" ? <GlowAdminQueue status="CHANGES_REQUESTED" query={query} /> : null}
        {key === "rejected-salons" ? <GlowAdminQueue status="REJECTED" query={query} /> : null}
        {key === "suspended-salons" ? <GlowAdminQueue status="SUSPENDED" query={query} /> : null}
        {key === "glow-application" && slug[1] ? <GlowAdminApplication requestId={slug[1]} /> : null}
        {key === "glow-appointments" ? <GlowAdminAppointments query={query} /> : null}
        {key === "glow-services" ? <GlowAdminServices query={query} /> : null}
        {key === "glow-packages" ? <GlowAdminPackagesOffers query={query} /> : null}
        {key === "glow-reviews" ? <GlowAdminReviews query={query} /> : null}
        {key === "event-host-application" && slug[1] ? <EventHostApplication userId={slug[1]} /> : null}
        {key === "event-detail" && slug[1] ? <EventDetailAdmin eventId={slug[1]} /> : null}
        {key === "entrepreneur-overview" ? <EntrepreneurAdminOverview /> : null}
        {key === "pending-entrepreneurs" ? <EntrepreneurVerificationQueue status="PENDING_REVIEW" /> : null}
        {key === "verified-entrepreneurs" ? <EntrepreneurVerificationQueue status="APPROVED" /> : null}
        {key === "changes-requested-entrepreneurs" ? <EntrepreneurVerificationQueue status="CHANGES_REQUESTED" /> : null}
        {key === "rejected-entrepreneurs" ? <EntrepreneurVerificationQueue status="REJECTED" /> : null}
        {key === "suspended-entrepreneurs" ? <EntrepreneurVerificationQueue status="SUSPENDED" /> : null}
        {key === "entrepreneur-application" && slug[1] ? <EntrepreneurApplicationDetail userId={slug[1]} /> : null}
        {key === "investors" ? <InvestorVerificationQueue /> : null}
        {key === "investor-application" && slug[1] ? <InvestorApplicationDetail userId={slug[1]} /> : null}
        {moduleFor[key] && !["pending-lawyers", "lawyer-verification", "martialManagement", "pending-entrepreneurs", "investors", "pending-providers"].includes(key) ? <VerificationQueue moduleName={moduleFor[key]} /> : null}
        {key === "events" ? <EventQueue /> : null}
        {key === "published-events" ? <EventQueue status="PUBLISHED" /> : null}
        {key === "pending-proposals" ? <AdminProposalManagementView /> : null}
        {key === "investor-interests" ? <AdminInterestsView /> : null}
        {key === "funding-agreements" || key === "funding-coordination" ? <AdminFundingCoordinationView /> : null}
        {key === "refunds-disputes" ? <AdminRefundDisputeView /> : null}
        {key === "funding-reports" ? <AdminFundingReportsView /> : null}
        {key === "members" ? <MemberTable query={query} /> : null}
        {key === "transactions" ? <Transactions query={query} /> : null}
        {key === "commission-management" ? <CommissionManagement moduleParam={query.module} /> : null}
        {key === "audit" ? <AuditTable query={query} /> : null}
      </section>
    </AdminDashboardShell>
  );
}

async function EntrepreneurAdminOverview() {
  const data = await getAdminEntrepreneurOverview();
  return <AdminEntrepreneurOverviewClient data={data} />;
}

async function EntrepreneurVerificationQueue({ status }: { status: string }) {
  const rows = await listAdminEntrepreneurs(status);
  return <AdminEntrepreneurListClient initialRows={rows} defaultStatus={status} />;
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
      range: (range as PlatformFilterParams["range"]) || "all",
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

function toUrlSearchParams(query?: Record<string, string | undefined>) {
  const sp = new URLSearchParams();
  if (!query) return sp;
  for (const [k, v] of Object.entries(query)) {
    if (typeof v === "string" && v !== "") sp.set(k, v);
  }
  return sp;
}

async function MemberTable({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await queryAdminMembers(toUrlSearchParams(query));
  return <AdminMembersClient initialData={initialData} />;
}

async function Transactions({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await queryAdminTransactions(toUrlSearchParams(query));
  return <AdminTransactionsClient initialData={initialData} />;
}

async function CommissionManagement({ moduleParam }: { moduleParam?: string }) {
  const initialData = await getCommissionWorkspace();
  return <AdminCommissionClient initialData={initialData} initialModule={moduleParam} />;
}

async function AuditTable({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await queryAdminAuditLogs(toUrlSearchParams(query));
  return <AdminAuditClient initialData={initialData} />;
}

async function DoctorOverview({ range, startDate, endDate }: { range?: string; startDate?: string; endDate?: string }) {
  const initialData = await getDoctorOverview(range || "all", startDate, endDate);
  return <DoctorOverviewClient initialData={initialData} />;
}

async function DoctorQueue({
  status,
  query,
}: {
  status: VerificationStatus;
  query?: Record<string, string | undefined>;
}) {
  const initialData = await queryDoctorVerificationQueue(toUrlSearchParams(query), status);
  return (
    <DoctorQueueClient
      initialData={initialData}
      fixedStatus={status as "PENDING_REVIEW" | "APPROVED" | "CHANGES_REQUESTED" | "REJECTED" | "SUSPENDED"}
    />
  );
}

async function DoctorAppointments({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await queryDoctorAppointments(toUrlSearchParams(query));
  return (
    <DoctorAppointmentsClient
      initialData={initialData}
      initialStatus={query?.status || "ALL"}
      initialQuery={query?.q || ""}
    />
  );
}

async function DoctorCommissions({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await queryDoctorCommissions(toUrlSearchParams(query));
  return <DoctorCommissionsClient initialData={initialData} />;
}

async function DoctorReviews({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await queryDoctorReviews(toUrlSearchParams(query));
  return <DoctorReviewsClient initialData={initialData} />;
}

async function DoctorApplication({ userId }: { userId: string }) {
  const detail = await getDoctorApplicationDetail(userId);
  if (!detail) {
    return (
      <div className="p-6">
        <DoctorEmptyState
          title="Doctor Application Not Found"
          description="No Women Doctors verification application was found for the requested account reference."
          icon="search"
          primaryAction={{ label: "Back to Pending Doctors", href: "/admin/pending-doctors" }}
          secondaryAction={{ label: "Doctor Overview", href: "/admin/doctor-overview" }}
        />
      </div>
    );
  }
  return <DoctorApplicationClient initialDetail={detail} />;
}

async function LawyerOverview({ range, startDate, endDate }: { range?: string; startDate?: string; endDate?: string }) {
  const initialData = await getLawyerOverview(range || "all", startDate, endDate);
  return <LawyerOverviewClient initialData={initialData} />;
}

async function LawyerQueue({
  status,
  query,
}: {
  status: VerificationStatus;
  query?: Record<string, string | undefined>;
}) {
  const sp = toUrlSearchParams(query);
  sp.set("status", status);
  const initialData = await queryLawyerVerificationQueue(sp);
  return <LawyerQueueClient status={status} initialData={initialData} />;
}

async function LawyerConsultations({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await queryLawyerConsultations(toUrlSearchParams(query));
  return <LawyerConsultationsClient initialData={initialData} initialQuery={query?.q || ""} />;
}

async function LawyerMatters({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await queryLawyerMatters(toUrlSearchParams(query));
  return <LawyerMattersClient initialData={initialData} />;
}

async function LawyerCommissions({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await queryLawyerCommissions(toUrlSearchParams(query));
  return <LawyerCommissionsClient initialData={initialData} />;
}

async function LawyerReviews({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await queryLawyerReviews(toUrlSearchParams(query));
  return <LawyerReviewsClient initialData={initialData} />;
}

async function LawyerApplication({ userId }: { userId: string }) {
  const detail = await getLawyerApplicationDetail(userId);
  if (!detail) {
    return (
      <div className="p-6">
        <LawyerEmptyState
          title="Advocate Application Not Found"
          description="No Women Lawyers verification application was found for the requested account reference."
          icon="search"
          primaryAction={{ label: "Back to Pending Lawyers", href: "/admin/pending-lawyers" }}
          secondaryAction={{ label: "Lawyer Overview", href: "/admin/lawyer-overview" }}
        />
      </div>
    );
  }
  return <LawyerApplicationClient initialData={detail} />;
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
