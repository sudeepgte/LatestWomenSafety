import { DashboardShell } from "@/components/layout/dashboard-shell";
import { eventHostNavGroups, EVENT_HOST_LOCKED_WHEN_NOT_APPROVED } from "@/features/women-events/nav";
import type { EventHostProfessionalData } from "@/lib/event-host-profile";
import { prisma } from "@/server/database/prisma";
import { requirePageUser } from "@/server/auth/page-guard";

export async function EventHostShell({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser(["EVENT_HOST"]);

  const [host, verification] = await Promise.all([
    prisma.eventHostProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: user.id, module: "EVENTS" } },
    }),
  ]);

  const pData = (host?.professionalData as EventHostProfessionalData | null) ?? null;
  const avatarFileId = pData?.visuals?.profilePhotoFileId;
  const avatarUrl = avatarFileId ? `/api/files/${avatarFileId}` : null;
  const organizationType = pData?.identity?.organizationType?.trim() || "Event host";

  const isApproved = verification?.status === "APPROVED";
  const lockedHrefs = isApproved ? [] : EVENT_HOST_LOCKED_WHEN_NOT_APPROVED;

  const allLinks = eventHostNavGroups.flatMap((g) => g.items);

  return (
    <DashboardShell
      homeHref="/women-events/organizer/dashboard"
      name={user.name}
      roleLabel={`Welcome, ${user.name}`}
      sidebarRoleLabel={organizationType}
      brandSubtitle="WOMEN EVENTS"
      avatarUrl={avatarUrl}
      links={allLinks}
      groups={eventHostNavGroups}
      lockedHrefs={lockedHrefs}
      appearance="events"
      headerTitle="Event workspace"
      breadcrumbs={[{ label: "Women Events", href: "/women-events/organizer/dashboard" }]}
      autoBreadcrumb
      profileHref="/women-events/organizer/profile-completion"
      logoutRedirect="/women-events/host/login?signedOut=1"
    >
      {children}
    </DashboardShell>
  );
}
