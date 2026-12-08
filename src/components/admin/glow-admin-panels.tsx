import type { VerificationStatus } from "@prisma/client";
import {
  glowAdminApplication,
  glowAdminAppointments,
  glowAdminOverview,
  glowAdminPackagesAndOffers,
  glowAdminQueue,
  glowAdminReviews,
  glowAdminServices,
} from "@/server/services/glow-admin-service";
import { GlowApplicationClient } from "@/components/admin/glow/glow-application-client";
import { GlowAppointmentsClient } from "@/components/admin/glow/glow-appointments-client";
import { GlowPackagesOffersClient, GlowServicesClient } from "@/components/admin/glow/glow-catalog-clients";
import { GlowOverviewClient } from "@/components/admin/glow/glow-overview-client";
import { GlowQueueClient } from "@/components/admin/glow/glow-queue-client";
import { GlowReviewsClient } from "@/components/admin/glow/glow-reviews-client";

function toParams(query: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value);
  }
  return params;
}

export async function GlowAdminOverview({ query = {} }: { query?: Record<string, string | undefined> }) {
  const data = await glowAdminOverview(toParams(query));
  return <GlowOverviewClient initialData={data} />;
}

export async function GlowAdminQueue({
  status,
  query,
}: {
  status: VerificationStatus;
  query: Record<string, string | undefined>;
}) {
  const data = await glowAdminQueue(status, toParams(query));
  return (
    <GlowQueueClient
      data={data}
      initialFilters={{
        q: query.q || "",
        providerType: query.providerType || "ALL",
        city: query.city || "ALL",
        docStatus: query.docStatus || "ALL",
        completion: query.completion || "ALL",
        sort: query.sort || "newest",
      }}
    />
  );
}

export async function GlowAdminApplication({ requestId }: { requestId: string }) {
  const data = await glowAdminApplication(requestId);
  return (
    <GlowApplicationClient
      request={data.request}
      salon={data.salon}
      profile={data.profile}
      assessment={data.assessment}
      actorMap={data.actorMap}
      stats={data.stats}
    />
  );
}

export async function GlowAdminAppointments({ query }: { query: Record<string, string | undefined> }) {
  const data = await glowAdminAppointments(toParams(query));
  return (
    <GlowAppointmentsClient
      data={data}
      initialFilters={{
        q: query.q || "",
        status: query.status || "",
        paymentStatus: query.paymentStatus || "",
        startDate: query.startDate || "",
        endDate: query.endDate || "",
      }}
    />
  );
}

export async function GlowAdminServices({ query }: { query: Record<string, string | undefined> }) {
  const data = await glowAdminServices(toParams(query));
  return (
    <GlowServicesClient
      data={data}
      initialFilters={{
        q: query.q || "",
        category: query.category || "ALL",
        providerId: query.providerId || "ALL",
        status: query.status || "ALL",
        mode: query.mode || "ALL",
        sort: query.sort || "name_asc",
      }}
    />
  );
}

export async function GlowAdminPackagesOffers({ query }: { query: Record<string, string | undefined> }) {
  const data = await glowAdminPackagesAndOffers(toParams(query));
  return <GlowPackagesOffersClient data={data} initialTab={query.tab === "offers" ? "offers" : "packages"} />;
}

export async function GlowAdminCatalog({ query }: { query: Record<string, string | undefined> }) {
  return <GlowAdminServices query={query} />;
}

export async function GlowAdminReviews({ query = {} }: { query?: Record<string, string | undefined> }) {
  const data = await glowAdminReviews(toParams(query));
  return <GlowReviewsClient data={data} />;
}
