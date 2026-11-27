import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { SlotBooker } from "@/components/forms/slot-booker";
import { ClassBookButton } from "@/components/forms/class-book-button";
import { getTrainer } from "@/server/services/fitness-service";

export const dynamic = "force-dynamic";

export default async function TrainerPage({ params }: { params: Promise<{ id: string }> }) {
  try {
    const trainer = await getTrainer((await params).id);
    const modes = trainer.modes === "BOTH" ? ["ONLINE", "IN_PERSON"] : [trainer.modes];
    return (
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-10 lg:grid-cols-[1.4fr_1fr]">
        <article className="rounded-2xl bg-white p-6">
          <h1 className="text-3xl font-semibold">{trainer.user.name} {trainer.isDemo ? <span className="text-sm text-accent">Demo</span> : null}</h1>
          <p className="mt-2">{trainer.specializations} · {trainer.city} · {formatPaise(trainer.sessionFeeMinor)}</p>
          <p className="mt-4 text-muted">{trainer.bio}</p>
          <h2 className="mt-6 font-semibold">Classes</h2>
          {trainer.classes.map((item) => (
            <div key={item.id} className="mt-3 flex items-center justify-between gap-3 text-sm">
              <span>{item.title} · {formatWhen(item.startsAt)} · {formatPaise(item.feeMinor)}</span>
              <ClassBookButton classId={item.id} />
            </div>
          ))}
          <h2 className="mt-6 font-semibold">Packages</h2>
          {trainer.packages.map((item) => (
            <p key={item.id} className="mt-2 text-sm">{item.name} · {item.sessions} sessions · {formatPaise(item.priceMinor)}</p>
          ))}
        </article>
        <SlotBooker slotsUrl={`/api/fitness/trainers/${trainer.userId}/slots`} bookUrl={`/api/fitness/trainers/${trainer.userId}/bookings`} modes={modes} />
      </section>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}
