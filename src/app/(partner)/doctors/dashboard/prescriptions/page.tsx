import Link from "next/link";
import { formatWhen } from "@/lib/time";
import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorPracticeSummary, doctorVerification } from "@/server/services/doctor-service";
import { prisma } from "@/server/database/prisma";
import { PrescriptionComposer } from "@/components/doctors/prescription-composer";
import { VerificationBanner } from "@/components/common/status-badge";
import { PageHeader } from "@/components/doctors/ui";

export const dynamic = "force-dynamic";

export default async function PrescriptionsPage() {
  const user = await requireCompletedDoctorProfile();
  const [verification, summary, notes] = await Promise.all([
    doctorVerification(user.id),
    doctorPracticeSummary(user.id),
    prisma.prescription.findMany({
      where: { doctorId: user.id },
      include: { booking: { include: { member: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);
  const eligible = summary.appointments.filter((item) => ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(item.status) && !notes.some((note) => note.bookingId === item.id));
  return (
    <section>
      <PageHeader eyebrow="Clinical" title="Prescription notes" description="Write only what you intend the patient to read. Saved notes are marked TEST / NOT FOR CLINICAL USE and cannot be silently overwritten. This is not a digitally signed prescription." />
      {verification?.status === "APPROVED" ? (
        <div className="mt-6">
          <PrescriptionComposer appointments={eligible.map((item) => ({ id: item.id, label: `${item.member.name} · ${formatWhen(item.startsAt)} · ${item.id.slice(0, 8)}` }))} />
        </div>
      ) : <div className="mt-4"><VerificationBanner status={verification?.status} note={verification?.reviewNote} /></div>}
      <h2 className="mt-8 text-xl font-semibold">Saved notes</h2>
      {notes.length === 0 ? <p className="mt-3 text-sm text-muted">No notes saved yet.</p> : (
        <div className="mt-3 grid gap-3">
          {notes.map((note) => (
            <article key={note.id} className="surface p-4 text-sm">
              <p className="font-semibold">{note.booking.member.name}</p>
              <p className="text-muted">{note.createdAt.toLocaleString("en-IN")}</p>
              <Link className="mt-2 inline-flex font-semibold text-[var(--primary-button)]" href={`/doctors/prescriptions/${note.bookingId}`}>Open note</Link>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
