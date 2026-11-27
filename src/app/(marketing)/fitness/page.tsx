import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { listClasses, listTrainers } from "@/server/services/fitness-service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fitness" };

export default async function FitnessPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) if (value) query.set(key, value);
  const [trainers, classes] = await Promise.all([listTrainers(query), listClasses()]);
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold">Fitness</h1>
      <form className="mt-6 grid gap-3 md:grid-cols-4" action="/fitness">
        <input className="rounded-xl border border-line px-3 py-2" name="q" placeholder="Trainer or focus" defaultValue={query.get("q") || ""} />
        <input className="rounded-xl border border-line px-3 py-2" name="city" placeholder="City" defaultValue={query.get("city") || ""} />
        <input className="rounded-xl border border-line px-3 py-2" name="specialization" placeholder="Specialization" defaultValue={query.get("specialization") || ""} />
        <button className="rounded-full bg-brand px-4 py-2 text-white" type="submit">Search</button>
      </form>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {trainers.items.length === 0 ? <p className="text-sm text-muted">No verified trainers match this search.</p> : trainers.items.map((trainer) => (
          <Link key={trainer.id} href={`/fitness/trainer/${trainer.userId}`} className="rounded-2xl bg-white p-5">
            <h2 className="font-semibold">{trainer.user.name} {trainer.isDemo ? <span className="text-xs text-accent">Demo</span> : null}</h2>
            <p className="text-sm text-muted">{trainer.specializations} · {trainer.city}</p>
            <p className="mt-2 text-sm">{formatPaise(trainer.sessionFeeMinor)} / session</p>
          </Link>
        ))}
      </div>
      <h2 className="mt-10 text-2xl font-semibold">Classes</h2>
      <div className="mt-4 grid gap-3">
        {classes.length === 0 ? <p className="text-sm text-muted">No upcoming classes.</p> : classes.map((item) => (
          <div key={item.id} className="rounded-2xl bg-white p-4 md:flex md:items-center md:justify-between">
            <div>
              <p className="font-medium">{item.title}</p>
              <p className="text-sm text-muted">{item.trainer.user.name} · {formatWhen(item.startsAt)} · {item.bookedCount}/{item.capacity}</p>
            </div>
            <Link className="text-sm text-brand" href={`/fitness/trainer/${item.trainer.userId}`}>View trainer</Link>
          </div>
        ))}
      </div>
    </section>
  );
}
