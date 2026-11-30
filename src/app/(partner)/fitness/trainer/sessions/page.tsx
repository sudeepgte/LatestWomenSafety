import { requirePageUser } from "@/server/auth/page-guard";
import { listTrainerSessions } from "@/server/services/fitness-ops-service";
import { lockedStudio } from "@/components/fitness/locked-studio";
import { UpcomingSessionsView } from "@/components/fitness/upcoming-sessions-view";

export const dynamic = "force-dynamic";

export default async function SessionsPage() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);
  const locked = await lockedStudio();
  if (locked) return locked;

  const rawSessions = await listTrainerSessions(user.id);

  const sessions = rawSessions.map((s) => ({
    id: s.id,
    title: s.title,
    category: s.category,
    description: s.description,
    deliveryMode: s.deliveryMode,
    startsAt: s.startsAt.toISOString(),
    endsAt: s.endsAt.toISOString(),
    capacity: s.capacity,
    bookedCount: s.bookedCount,
    status: s.status,
    location: s.location,
    instructions: s.instructions,
  }));

  return <UpcomingSessionsView initialSessions={sessions} />;
}
