import Link from "next/link";
import { formatWhen } from "@/lib/time";
import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorPracticeSummary } from "@/server/services/doctor-service";
import { BookingPill, EmptyState, PageHeader } from "@/components/doctors/ui";

export const dynamic = "force-dynamic";

export default async function ConsultationsPage() {
  const user = await requireCompletedDoctorProfile();
  const summary = await doctorPracticeSummary(user.id);
  const rows = summary.appointments.filter((item) => ["CONFIRMED", "IN_PROGRESS"].includes(item.status));
  return (
    <section>
      <PageHeader eyebrow="Clinical" title="Consultations" description="Online visits use the private message thread for that member. This deployment does not open a video room and does not record consultations." />
      {rows.length === 0 ? <EmptyState title="No active consultations" body="Confirmed and in-progress visits appear here. Pending payments stay on the appointments page until they succeed." /> : (
        <div className="mt-4 grid gap-3">
          {rows.map((item) => (
            <article key={item.id} className="surface flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold">{item.member.name}</p>
                <p className="mt-1 text-sm text-muted">{formatWhen(item.startsAt)} · {item.mode === "ONLINE" ? "Online" : "In person"}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <BookingPill status={item.status} />
                {item.mode === "ONLINE" ? <Link className="bg-brand" href={`/messages?with=${item.member.id}`}>Open messages</Link> : <p className="text-sm text-muted">Meet at the clinic on your profile.</p>}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
