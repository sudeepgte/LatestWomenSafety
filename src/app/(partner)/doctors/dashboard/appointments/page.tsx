import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorPracticeSummary, doctorVerification } from "@/server/services/doctor-service";
import { AppointmentActions } from "@/components/forms/appointment-actions";
import { VerificationBanner } from "@/components/common/status-badge";
import { BookingPill, EmptyState, MetricCard, PageHeader, modeLabel } from "@/components/doctors/ui";

export const dynamic = "force-dynamic";

export default async function DoctorAppointmentsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireCompletedDoctorProfile();
  const query = ((await searchParams).q || "").trim().toLowerCase();
  const [summary, verification] = await Promise.all([doctorPracticeSummary(user.id), doctorVerification(user.id)]);
  const approved = verification?.status === "APPROVED";
  const rows = summary.appointments.filter((item) => !query || item.member.name.toLowerCase().includes(query) || item.id.toLowerCase().includes(query));
  return (
    <section>
      <PageHeader eyebrow="Practice" title="Appointments" description="Find a visit by patient name or reference. Status changes stay inside the allowed appointment workflow." />
      {!approved ? <div className="mt-4"><VerificationBanner status={verification?.status} note={verification?.reviewNote} /></div> : null}
      <form className="mt-5 flex max-w-xl gap-2" action="/doctors/dashboard/appointments">
        <input name="q" defaultValue={query} aria-label="Search appointments" placeholder="Search patient or reference" />
        <button className="bg-brand" type="submit">Search</button>
      </form>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Today" value={summary.today.length} />
        <MetricCard label="Pending payment" value={summary.pending.length} />
        <MetricCard label="Upcoming" value={summary.upcoming.length} />
        <MetricCard label="Completed" value={summary.completed.length} />
      </div>
      {rows.length === 0 ? <EmptyState title={query ? "No matching appointments" : "No appointments yet"} body={query ? "Try another name or reference." : "Once a member books a published time, the visit appears here with its payment status."} /> : (
        <div className="surface mt-4 overflow-x-auto">
          <table className="data-table min-w-[860px]">
            <thead><tr><th>Reference</th><th>Patient</th><th>When</th><th>Mode</th><th>Fee</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.id}>
                  <td className="font-medium">{item.id.slice(0, 10)}</td>
                  <td>{item.member.name}</td>
                  <td>{formatWhen(item.startsAt)}</td>
                  <td>{modeLabel(item.mode)}</td>
                  <td>{formatPaise(item.amountMinor)}</td>
                  <td><BookingPill status={item.status} /></td>
                  <td>{approved ? <AppointmentActions bookingId={item.id} status={item.status} /> : <span className="text-muted">Locked until approval</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
