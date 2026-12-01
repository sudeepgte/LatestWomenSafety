import Link from "next/link";
import type { VerificationStatus } from "@prisma/client";
import { prisma } from "@/server/database/prisma";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { getFitnessAdminDashboardData } from "@/server/services/fitness-admin-service";
import { FitnessAdminOverviewClient } from "@/components/admin/fitness-overview-client";
import { TrainerVerificationQueueClient } from "@/components/admin/fitness-trainer-queue-client";
import { TrainerApplicationClient } from "@/components/admin/fitness-trainer-application-client";

export async function FitnessAdminOverview() {
  const data = await getFitnessAdminDashboardData("all");
  return <FitnessAdminOverviewClient initialData={data} currentRange="all" />;
}

export async function FitnessTrainerQueue({ status }: { status?: string }) {
  const targetStatus = status || "PENDING_REVIEW";
  const [rows, pending, approved, changesRequested, rejected, suspended, total] = await Promise.all([
    prisma.verificationRequest.findMany({
      where: { module: "FITNESS", ...(status ? { status: status as VerificationStatus } : {}) },
      include: {
        user: {
          include: {
            trainerProfile: true,
          },
        },
        documents: {
          include: { file: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "CHANGES_REQUESTED" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "REJECTED" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "SUSPENDED" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS" } }),
  ]);

  return (
    <TrainerVerificationQueueClient
      initialRows={rows}
      currentStatus={targetStatus}
      summaryCounts={{
        pending,
        approved,
        changesRequested,
        rejected,
        suspended,
        total,
      }}
    />
  );
}

export async function TrainerApplication({ userId }: { userId: string }) {
  const [user, profile, verification] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.fitnessTrainerProfile.findUnique({
      where: { userId },
      include: { packages: true, classes: true, sessions: true },
    }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "FITNESS" } },
      include: {
        documents: { include: { file: true } },
        history: { orderBy: { createdAt: "desc" } },
      },
    }),
  ]);

  if (!user || !verification) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
        <h2 className="text-base font-bold text-[var(--navy)]">Application Not Found</h2>
        <p className="text-xs text-slate-500">
          The requested trainer verification record could not be located in the database.
        </p>
        <Link
          href="/admin/pending-trainers"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-sm"
        >
          Return to Pending Trainers Queue
        </Link>
      </div>
    );
  }

  return (
    <TrainerApplicationClient
      user={user}
      profile={profile}
      verification={verification}
    />
  );
}

export async function FitnessBookingsAdmin() {
  const rows = await prisma.booking.findMany({ where: { module: "FITNESS" }, include: { member: { select: { name: true } }, provider: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 50 });
  return <SimpleTable headers={["Member", "Coach", "When", "Status", "Amount"]} rows={rows.map((row) => [row.member.name, row.provider.name, formatWhen(row.startsAt), row.status, formatPaise(row.amountMinor)])} />;
}

export async function FitnessSessionsAdmin() {
  const rows = await prisma.coachingSession.findMany({ include: { trainer: { include: { user: { select: { name: true } } } } }, orderBy: { startsAt: "desc" }, take: 50 });
  return <SimpleTable headers={["Session", "Coach", "When", "Seats", "Status"]} rows={rows.map((row) => [row.title, row.trainer.user.name, formatWhen(row.startsAt), `${row.bookedCount}/${row.capacity}`, row.status])} />;
}

export async function FitnessClassesAdmin() {
  const rows = await prisma.fitnessClass.findMany({ include: { trainer: { include: { user: { select: { name: true } } } } }, orderBy: { startsAt: "desc" }, take: 50 });
  return <SimpleTable headers={["Class", "Coach", "When", "Seats", "Status"]} rows={rows.map((row) => [row.title, row.trainer.user.name, formatWhen(row.startsAt), `${row.bookedCount}/${row.capacity}`, row.status])} />;
}

export async function FitnessPackagesAdmin() {
  const rows = await prisma.fitnessPackage.findMany({ include: { trainer: { include: { user: { select: { name: true } } } }, _count: { select: { purchases: true } } }, orderBy: { active: "desc" }, take: 50 });
  return <SimpleTable headers={["Package", "Category", "Coach", "Price", "Sessions", "Purchases", "Active"]} rows={rows.map((row) => [row.name, row.category, row.trainer.user.name, formatPaise(row.priceMinor), String(row.sessions), String(row._count.purchases), row.active ? "Yes" : "No"])} />;
}

export async function FitnessAttendanceAdmin() {
  const rows = await prisma.fitnessAttendanceMark.findMany({ include: { member: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 50 });
  return <SimpleTable headers={["Member", "Status", "Method", "Credit", "When"]} rows={rows.map((row) => [row.member.name, row.status, row.method, row.creditApplied ? "1" : "0", formatWhen(row.createdAt)])} />;
}

export async function FitnessTransactionsAdmin() {
  const rows = await prisma.paymentOrder.findMany({ where: { module: "FITNESS" }, include: { user: { select: { name: true } }, commission: true, refunds: true }, orderBy: { createdAt: "desc" }, take: 50 });
  return <SimpleTable headers={["Client", "Gross", "Fee", "Refunds", "Status", "Provider"]} rows={rows.map((row) => [row.user.name, formatPaise(row.amountMinor), formatPaise(row.commission?.amountMinor || 0), formatPaise(row.refunds.reduce((sum, refund) => sum + refund.amountMinor, 0)), row.status, row.provider])} />;
}

export async function FitnessFeedbackAdmin() {
  const [reviews, tickets] = await Promise.all([
    prisma.review.findMany({ where: { module: "FITNESS" }, include: { author: { select: { name: true } }, subject: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.supportTicket.findMany({ where: { subject: { contains: "fitness", mode: "insensitive" } }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  return (
    <div className="space-y-4">
      <SimpleTable headers={["Member", "Coach", "Rating", "Comment"]} rows={reviews.map((review) => [review.author.name, review.subject.name, String(review.rating), review.comment.slice(0, 120)])} />
      <div className="surface p-4 text-sm">
        <h2 className="font-bold">Support tickets mentioning fitness</h2>
        {tickets.length === 0 ? <p className="mt-2 text-muted">No matching tickets.</p> : tickets.map((ticket) => <p key={ticket.id} className="mt-2">{ticket.subject} · {ticket.status}</p>)}
      </div>
    </div>
  );
}

function SimpleTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="data-table min-w-[720px]">
        <thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
        <tbody>{rows.length === 0 ? <tr><td colSpan={headers.length}>No records.</td></tr> : rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
