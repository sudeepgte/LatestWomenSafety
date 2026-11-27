import { requirePageUser } from "@/server/auth/page-guard";
import { myEnrollments } from "@/server/services/martial-service";
import { CheckInButton } from "@/components/forms/checkin-button";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MEMBER"]);
  const items = await myEnrollments(user.id);
  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">My martial arts enrollments</h1>
      {items.length === 0 ? <p className="mt-4 text-sm text-muted">No enrollments yet.</p> : items.map((item) => (
        <article key={item.id} className="mt-3 rounded-xl bg-white p-3 text-sm">
          <p>{item.batch.program.centre.name} · {item.batch.program.title} · {item.batch.name} · {item.status}</p>
          {item.beltProgress.map((belt) => <p key={belt.id}>Belt: {belt.belt}</p>)}
          {item.status === "CONFIRMED" ? <CheckInButton subjectType="ENROLLMENT" subjectId={item.id} /> : null}
        </article>
      ))}
    </section>
  );
}
