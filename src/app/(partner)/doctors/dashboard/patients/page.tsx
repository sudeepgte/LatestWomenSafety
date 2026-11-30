import Link from "next/link";
import { formatWhen } from "@/lib/time";
import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorPracticeSummary } from "@/server/services/doctor-service";
import { EmptyState, PageHeader, initials } from "@/components/doctors/ui";

export const dynamic = "force-dynamic";

export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireCompletedDoctorProfile();
  const query = ((await searchParams).q || "").trim().toLowerCase();
  const summary = await doctorPracticeSummary(user.id);
  const patients = summary.patients.filter((patient) => patient.name.toLowerCase().includes(query));
  return (
    <section>
      <PageHeader eyebrow="Practice" title="Patients" description="Only people with an appointment on your account are listed. This is not the platform member directory." />
      <form className="mt-5 flex max-w-xl gap-2" action="/doctors/dashboard/patients">
        <input name="q" defaultValue={query} aria-label="Search patients" placeholder="Search by name" />
        <button className="bg-brand" type="submit">Search</button>
      </form>
      {patients.length === 0 ? <EmptyState title="No patients in this view" body={query ? "No appointment matches that name." : "Patients appear after someone books a consultation with you."} /> : (
        <div className="mt-4 grid gap-3">
          {patients.map((patient) => {
            const history = summary.appointments.filter((item) => item.member.id === patient.id);
            const last = [...history].reverse().find((item) => item.startsAt.getTime() <= Date.now());
            const upcoming = history.find((item) => item.startsAt.getTime() > Date.now() && ["CONFIRMED", "PENDING_PAYMENT", "IN_PROGRESS"].includes(item.status));
            return (
              <article key={patient.id} className="surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--rose-soft)] text-sm font-bold text-[var(--primary-button)]">{initials(patient.name)}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{patient.name}</p>
                  <p className="text-sm text-muted">{history.length} appointment{history.length === 1 ? "" : "s"}</p>
                </div>
                <div className="text-sm text-muted">
                  <p>{last ? `Last visit ${formatWhen(last.startsAt)}` : "No past visit"}</p>
                  <p>{upcoming ? `Next ${formatWhen(upcoming.startsAt)}` : "No upcoming visit"}</p>
                </div>
                <Link className="text-sm font-semibold text-[var(--primary-button)]" href="/doctors/dashboard/appointments">View appointments</Link>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
