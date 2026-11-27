import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { myConsultations } from "@/server/services/lawyer-service";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MEMBER"]);
  const items = await myConsultations(user.id);
  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">My legal consultations</h1>
      {items.length === 0 ? <p className="mt-4 text-sm text-muted">No consultations yet.</p> : items.map((item) => (
        <p key={item.id} className="mt-3 rounded-xl bg-white p-3 text-sm">{item.provider.name} · {formatWhen(item.startsAt)} · {item.status}</p>
      ))}
    </section>
  );
}
