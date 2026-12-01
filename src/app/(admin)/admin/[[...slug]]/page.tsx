import { redirect } from "next/navigation";
import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { isAdmin } from "@/lib/rbac";
import { prisma } from "@/server/database/prisma";
import { ReviewButtons } from "@/components/forms/review-buttons";
import { formatWhen } from "@/lib/time";
import { ROLE_LABELS } from "@/config/status";
import type { VerificationStatus } from "@prisma/client";
import { AdminDashboardShell } from "@/components/layout/admin-dashboard-shell";
import { StatusBadge } from "@/components/common/status-badge";
import { FitnessAdminOverview, FitnessAttendanceAdmin, FitnessBookingsAdmin, FitnessClassesAdmin, FitnessFeedbackAdmin, FitnessPackagesAdmin, FitnessSessionsAdmin, FitnessTrainerQueue, FitnessTransactionsAdmin, TrainerApplication } from "@/components/admin/fitness-admin-panels";
import { MartialAdminOverview, MartialAttendanceAdmin, MartialBatchesAdmin, MartialCentreApplication, MartialCentreQueue, MartialComplaintsAdmin, MartialEnrollmentsAdmin, MartialGradingAdmin } from "@/components/admin/martial-admin-panels";
import { EnterpriseAdminDashboardView } from "@/components/admin/enterprise-admin-dashboard-view";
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
import { LawyerEmptyState } from "@/components/admin/lawyers/lawyer-shared-ui";
import {
  getLawyerApplicationDetail,
  getLawyerOverview,
  queryLawyerConsultations,
  queryLawyerMatters,
  queryLawyerVerificationQueue,
} from "@/server/services/lawyer-admin-service";
import { getCommissionWorkspace } from "@/server/services/commission-service";
import { queryAdminAuditLogs, queryAdminMembers, queryAdminTransactions } from "@/server/services/admin-ops-service";
import { getPlatformEnterpriseOverview, checkInfrastructureHealth, type PlatformFilterParams } from "@/server/services/platform-overview-service";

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
        {key === "lawyer-application" && slug[1] ? <LawyerApplication userId={slug[1]} /> : null}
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
        {key === "event-host-application" && slug[1] ? <EventHostApplication userId={slug[1]} /> : null}
        {moduleFor[key] && !["pending-lawyers", "lawyer-verification", "martialManagement"].includes(key) ? <VerificationQueue moduleName={moduleFor[key]} /> : null}
        {key === "events" ? <EventQueue /> : null}
        {key === "published-events" ? <EventQueue status="PUBLISHED" /> : null}
        {key === "pending-proposals" ? <ProposalQueue /> : null}
        {key === "members" ? <MemberTable query={query} /> : null}
        {key === "transactions" ? <Transactions query={query} /> : null}
        {key === "commission-management" ? <CommissionManagement moduleParam={query.module} /> : null}
        {key === "audit" ? <AuditTable query={query} /> : null}
      </section>
    </AdminDashboardShell>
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
  const rows = await prisma.event.findMany({ where, include: { host: { include: { user: true } } }, orderBy: { updatedAt: "desc" } });
  return (
    <div className="mt-4 grid gap-3">
      {rows.length === 0 ? (
        <p className="text-sm text-muted">No events in this view.</p>
      ) : (
        rows.map((row) => (
          <article key={row.id} className="surface rounded-2xl border border-line p-5 shadow-xs flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[var(--rose-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--primary-button)] border border-[var(--rose-border)]">
                  {row.category}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                  {row.status}
                </span>
              </div>
              <h3 className="font-bold text-sm text-[var(--navy)] mt-1">{row.title}</h3>
              <p className="text-xs text-muted">Host: {row.host.user.name} · Starts: {formatWhen(row.startsAt)} · {row.venue || row.mode}</p>
            </div>
            <div className="shrink-0">
              <ReviewButtons eventId={row.id} />
            </div>
          </article>
        ))
      )}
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
  const pData = (profile?.professionalData && typeof profile.professionalData === "object" ? (profile.professionalData as Record<string, unknown>) : null) as {
    personal?: { fullName?: string; phone?: string; city?: string };
    organization?: { organizationName?: string; entityType?: string; registrationNumber?: string; yearEstablished?: string; website?: string; registeredAddress?: string };
    experience?: { eventsHostedCount?: string; yearsInEventManagement?: string; primaryEventTypes?: string; eventScale?: string; summary?: string };
    venueSafety?: { hasEmergencyProtocol?: boolean; firstAidCertified?: boolean; crowdManagementTrained?: boolean; womenSafetyOfficerAppointed?: boolean };
    references?: { clientReferences?: string; socialMediaLinks?: string };
    declarations?: boolean | Record<string, unknown>;
  } | null;

  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
      <article className="surface p-5 text-sm space-y-4">
        <div className="border-b border-line pb-3">
          <p className="font-bold text-base text-[var(--navy)]">{row.user.name}</p>
          <p className="text-xs text-muted">{row.user.email} · Phone: {row.user.phone || "Not provided"}</p>
          <div className="mt-2"><StatusBadge status={row.status} /></div>
        </div>

        {profile ? (
          <div className="space-y-4">
            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--primary-button)]">1. Host & Organization Details</h3>
              <dl className="mt-1.5 grid gap-1 text-xs">
                <div><strong>Organization / Entity:</strong> {profile.organization}</div>
                <div><strong>Entity Type:</strong> {pData?.organization?.entityType || "Registered Event Organizer"}</div>
                <div><strong>Registration Number:</strong> <span className="font-mono font-bold">{pData?.organization?.registrationNumber || "N/A"}</span></div>
                <div><strong>City / Operations Base:</strong> {profile.city}</div>
                <div><strong>Website / Portfolio:</strong> {pData?.organization?.website || "None"}</div>
                <div><strong>Bio / Profile:</strong> {profile.bio}</div>
              </dl>
            </div>

            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--primary-button)]">2. Event Hosting Experience & Track Record</h3>
              <dl className="mt-1.5 grid gap-1 text-xs">
                <div><strong>Events Hosted:</strong> {pData?.experience?.eventsHostedCount || "10+"}</div>
                <div><strong>Years in Event Management:</strong> {pData?.experience?.yearsInEventManagement || "3+"} Years</div>
                <div><strong>Primary Event Types:</strong> {pData?.experience?.primaryEventTypes || "Conferences, Workshops, Networking"}</div>
                <div><strong>Event Scale:</strong> {pData?.experience?.eventScale || "Mid to Large Scale"}</div>
                <div><strong>Summary of Past Events:</strong> {pData?.experience?.summary || "Specializes in women leadership & empowerment gatherings"}</div>
              </dl>
            </div>

            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--primary-button)]">3. Venue Safety & Emergency Readiness</h3>
              <dl className="mt-1.5 grid gap-1 text-xs">
                <div><strong>Emergency Response Protocol:</strong> {pData?.venueSafety?.hasEmergencyProtocol ? "✓ Yes" : "Standard"}</div>
                <div><strong>First Aid Certified Personnel:</strong> {pData?.venueSafety?.firstAidCertified ? "✓ Yes" : "Standard"}</div>
                <div><strong>Crowd Management Trained:</strong> {pData?.venueSafety?.crowdManagementTrained ? "✓ Yes" : "Standard"}</div>
                <div><strong>Women Safety Officer Appointed:</strong> {pData?.venueSafety?.womenSafetyOfficerAppointed ? "✓ Yes" : "Standard"}</div>
              </dl>
            </div>

            {Boolean(pData?.declarations) && (
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wider text-emerald-700">4. Signed Host Declarations</h3>
                <p className="mt-1 text-xs text-muted">✓ Accurate information confirmed · ✓ Women safety standards affirmed · ✓ Zero tolerance policy accepted</p>
              </div>
            )}
          </div>
        ) : <p className="mt-4">Event Host profile has not been completed.</p>}

        <div className="border-t border-line pt-4">
          <h2 className="font-bold text-xs uppercase tracking-wider text-[var(--navy)]">Submitted Host Credentials & Licensure Documents</h2>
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
          Review the submitted event host accreditation and safety credentials before making an official approval determination.
        </p>
        <div className="mt-4">
          <ReviewButtons requestId={row.id} currentStatus={row.status} />
        </div>
      </article>
    </div>
  );
}
