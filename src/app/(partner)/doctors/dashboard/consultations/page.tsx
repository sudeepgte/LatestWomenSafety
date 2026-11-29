import Link from "next/link";
import { Calendar, FileText, MessageSquare, Stethoscope } from "lucide-react";
import { formatWhen } from "@/lib/time";
import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorPracticeSummary } from "@/server/services/doctor-service";
import { BookingPill, EmptyState, PageHeader, modeLabel } from "@/components/doctors/ui";

export const dynamic = "force-dynamic";

export default async function ConsultationsPage() {
  const user = await requireCompletedDoctorProfile();
  const summary = await doctorPracticeSummary(user.id);
  const rows = summary.appointments.filter((item) => ["CONFIRMED", "IN_PROGRESS"].includes(item.status));

  return (
    <section className="space-y-6">
      <div className="surface rounded-3xl border border-[var(--rose-border)] bg-gradient-to-r from-white via-white to-[var(--rose-soft)]/70 p-6 shadow-sm">
        <PageHeader
          eyebrow="Clinical"
          title="Consultations"
          description="Active patient consultations styled with the Fight D Fear care theme. Chat consultations are free; online and clinic visits follow your verified schedule."
          actions={
            <Link href="/doctors/dashboard/appointments" className="btn-secondary text-xs font-semibold">
              <Calendar className="mr-1.5 h-4 w-4 text-[var(--primary-button)]" />
              All Appointments
            </Link>
          }
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No active consultations"
          body="Confirmed and in-progress visits appear here. Pending payments stay on the appointments page until they succeed."
        />
      ) : (
        <div className="grid gap-4">
          {rows.map((item) => {
            const isOnline = ["ONLINE", "VIDEO", "AUDIO", "CHAT"].includes(item.mode || "");
            return (
              <article
                key={item.id}
                className="surface surface-interactive flex flex-col gap-4 border-[var(--rose-border)]/70 bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3.5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[var(--rose-soft)] text-sm font-bold text-[var(--primary-button)] border border-[var(--rose-border)]">
                    {item.member.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-[var(--navy)]">{item.member.name}</p>
                      <span className="rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary-button)]">
                        {modeLabel(item.mode)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-gray)]">
                      {formatWhen(item.startsAt)} · Ref <span className="font-mono">{item.id.slice(0, 10)}</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <BookingPill status={item.status} />
                  {isOnline ? (
                    <Link
                      className="bg-brand inline-flex items-center gap-1.5 text-xs font-bold"
                      href={`/messages?with=${item.member.id}`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Open Messages</span>
                    </Link>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-xl border border-line bg-[var(--bg-page)] px-3 py-2 text-xs font-medium text-[var(--text-gray)]">
                      <Stethoscope className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                      Clinic Visit
                    </span>
                  )}
                  <Link
                    href={`/doctors/prescriptions/${item.id}`}
                    className="btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold"
                  >
                    <FileText className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                    <span>Prescription</span>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
