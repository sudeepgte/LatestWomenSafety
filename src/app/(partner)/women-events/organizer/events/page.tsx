import { Suspense } from "react";
import { redirect } from "next/navigation";
import { EventHostShell } from "@/components/women-events/event-host-shell";
import { OrganizerMyEvents } from "@/components/women-events/organizer-my-events";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Events | Women Events | Fight D Fear",
};

export default async function MyEventsPage() {
  const user = await requirePageUser(["EVENT_HOST"]);
  const [host, verification] = await Promise.all([
    prisma.eventHostProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "EVENTS" } } }),
  ]);

  if (!host || verification?.status !== "APPROVED") {
    redirect("/women-events/organizer/profile-completion");
  }

  return (
    <EventHostShell>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-slate-100" />}>
        <OrganizerMyEvents />
      </Suspense>
    </EventHostShell>
  );
}
