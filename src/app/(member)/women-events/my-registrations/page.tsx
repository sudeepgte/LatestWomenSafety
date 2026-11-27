import { requirePageUser } from "@/server/auth/page-guard";
import { myRegistrations } from "@/server/services/event-service";
import { formatWhen } from "@/lib/time";
import { CheckInButton } from "@/components/forms/checkin-button";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MEMBER"]);
  const items = await myRegistrations(user.id);
  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">My event registrations</h1>
      {items.length === 0 ? <p className="mt-4 text-sm text-muted">No registrations yet.</p> : items.map((item) => (
        <article key={item.id} className="mt-3 rounded-xl bg-white p-3 text-sm">
          <p>{item.event.title} · {formatWhen(item.event.startsAt)} · {item.ticketType.name} × {item.quantity} · {item.status}</p>
          {item.status === "CONFIRMED" ? <CheckInButton subjectType="REGISTRATION" subjectId={item.id} /> : null}
        </article>
      ))}
    </section>
  );
}
