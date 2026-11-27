import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { myFitness } from "@/server/services/fitness-service";
import { CheckInButton } from "@/components/forms/checkin-button";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MEMBER"]);
  const data = await myFitness(user.id);
  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">My fitness bookings</h1>
      {data.bookings.length === 0 ? <p className="mt-4 text-sm text-muted">No fitness bookings yet.</p> : data.bookings.map((item) => (
        <article key={item.id} className="mt-3 rounded-xl bg-white p-3 text-sm">
          <p>{item.provider.name} · {formatWhen(item.startsAt)} · {item.status}</p>
          {item.status === "CONFIRMED" ? <CheckInButton subjectType="BOOKING" subjectId={item.id} /> : null}
        </article>
      ))}
      <h2 className="mt-6 font-semibold">Packages</h2>
      {data.packages.map((item) => <p key={item.id} className="mt-2 text-sm">{item.package.name} · {item.sessionsUsed}/{item.sessionsTotal} · {item.status}</p>)}
      <h2 className="mt-6 font-semibold">Progress</h2>
      {data.progress.map((item) => <p key={item.id} className="mt-2 text-sm">{item.metric}: {item.value} · {item.note}</p>)}
    </section>
  );
}
