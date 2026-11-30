import { requirePageUser } from "@/server/auth/page-guard";
import { listTrainerClasses } from "@/server/services/fitness-ops-service";
import { lockedStudio } from "@/components/fitness/locked-studio";
import { ManageClassesView } from "@/components/fitness/manage-classes-view";

export const dynamic = "force-dynamic";

export default async function ClassesPage() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);
  const locked = await lockedStudio();
  if (locked) return locked;

  const rawClasses = await listTrainerClasses(user.id);

  const classes = rawClasses.map((c) => ({
    id: c.id,
    title: c.title,
    category: c.category,
    description: c.description,
    mode: c.mode,
    startsAt: c.startsAt.toISOString(),
    endsAt: c.endsAt.toISOString(),
    capacity: c.capacity,
    bookedCount: c.bookedCount,
    feeMinor: c.feeMinor,
    status: c.status,
    active: c.active,
    location: c.location,
    instructions: c.instructions,
  }));

  return <ManageClassesView initialClasses={classes} />;
}
