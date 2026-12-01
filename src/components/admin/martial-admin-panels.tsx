import type { VerificationStatus } from "@prisma/client";
import { adminOverview } from "@/server/services/martial-ops-service";
import {
  getAdminMartialCentreDetail,
  listAdminMartialAttendance,
  listAdminMartialBatches,
  listAdminMartialComplaints,
  listAdminMartialEnrollments,
  listAdminMartialGrading,
  listAdminMartialQueues,
} from "@/server/services/martial-admin-service";
import {
  MartialAttendanceAdminClient,
  MartialBatchesAdminClient,
  MartialCentreApplicationClient,
  MartialComplaintsAdminClient,
  MartialEnrollmentsAdminClient,
  MartialGradingAdminClient,
  MartialOverviewClient,
  MartialQueueClient,
} from "@/components/admin/martial-admin-client";

function toSearchParams(query?: Record<string, string | undefined>) {
  const sp = new URLSearchParams();
  if (!query) return sp;
  for (const [k, v] of Object.entries(query)) {
    if (typeof v === "string" && v !== "") sp.set(k, v);
  }
  return sp;
}

export async function MartialAdminOverview() {
  const initialData = await adminOverview();
  return <MartialOverviewClient initialData={initialData} />;
}

export async function MartialCentreQueue({
  status,
  query,
}: {
  status: VerificationStatus | "ALL";
  query?: Record<string, string | undefined>;
}) {
  const sp = toSearchParams(query);
  sp.set("status", status);
  const initialData = await listAdminMartialQueues(sp);
  return <MartialQueueClient fixedStatus={status} initialData={initialData} />;
}

export async function MartialCentreApplication({ userId }: { userId: string }) {
  try {
    const initialData = await getAdminMartialCentreDetail(userId);
    return <MartialCentreApplicationClient initialData={initialData} />;
  } catch {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        Martial Arts centre application not found for user ID <code>{userId}</code>.
      </div>
    );
  }
}

export async function MartialEnrollmentsAdmin({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await listAdminMartialEnrollments(toSearchParams(query));
  return <MartialEnrollmentsAdminClient initialData={initialData} />;
}

export async function MartialBatchesAdmin({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await listAdminMartialBatches(toSearchParams(query));
  return <MartialBatchesAdminClient initialData={initialData} />;
}

export async function MartialAttendanceAdmin({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await listAdminMartialAttendance(toSearchParams(query));
  return <MartialAttendanceAdminClient initialData={initialData} />;
}

export async function MartialGradingAdmin({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await listAdminMartialGrading(toSearchParams(query));
  return <MartialGradingAdminClient initialData={initialData} />;
}

export async function MartialComplaintsAdmin({ query }: { query?: Record<string, string | undefined> }) {
  const initialData = await listAdminMartialComplaints(toSearchParams(query));
  return <MartialComplaintsAdminClient initialData={initialData} />;
}
