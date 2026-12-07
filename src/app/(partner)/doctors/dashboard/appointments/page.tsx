import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorPracticeSummary, doctorVerification } from "@/server/services/doctor-service";
import type { DoctorProfessionalData } from "@/lib/doctor-profile";
import { AppointmentActions } from "@/components/forms/appointment-actions";
import { VerificationBanner } from "@/components/common/status-badge";
import { BookingPill, EmptyState, MetricCard, PageHeader, modeLabel } from "@/components/doctors/ui";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "CANCELLED", label: "Cancelled" },
  { key: "COMPLETED", label: "Completed" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

function matchesTab(status: string, tab: TabKey) {
  if (tab === "ALL") return true;
  if (tab === "PENDING") return status === "PENDING" || status === "PENDING_PAYMENT";
  if (tab === "CONFIRMED") return status === "CONFIRMED" || status === "IN_PROGRESS";
  if (tab === "CANCELLED") return status === "CANCELLED" || status === "REJECTED" || status === "REFUNDED";
  if (tab === "COMPLETED") return status === "COMPLETED";
  return true;
}

export default async function DoctorAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const user = await requireCompletedDoctorProfile();
  const params = await searchParams;
  const query = (params.q || "").trim().toLowerCase();
  const rawTab = (params.status || "ALL").toUpperCase();
  const activeTab: TabKey = TABS.some((t) => t.key === rawTab) ? (rawTab as TabKey) : "ALL";

  const [summary, verification] = await Promise.all([
    doctorPracticeSummary(user.id),
    doctorVerification(user.id),
  ]);
  const approved = verification?.status === "APPROVED";

  const rows = summary.appointments.filter((item) => {
    if (!matchesTab(item.status, activeTab)) return false;
    if (!query) return true;
    return (
      item.member.name.toLowerCase().includes(query) ||
      item.id.toLowerCase().includes(query)
    );
  });

  const pData = (summary.profile?.professionalData as DoctorProfessionalData | null) ?? null;
  const selectedModes = pData?.consultation?.selectedModes;
  const modeStr = summary.profile?.modes || "BOTH";
  const inPersonEnabled = Array.isArray(selectedModes) && selectedModes.length > 0
    ? selectedModes.includes("IN_PERSON")
    : modeStr === "IN_PERSON" || modeStr === "BOTH";
  const onlineEnabled = Array.isArray(selectedModes) && selectedModes.length > 0
    ? selectedModes.some((m) => ["VIDEO", "AUDIO", "ONLINE"].includes(m))
    : modeStr === "ONLINE" || modeStr === "BOTH";

  const feeInPerson = summary.profile?.feeInPersonMinor ?? 0;
  const feeOnline = summary.profile?.feeOnlineMinor ?? 0;
  const enabledFeeParts: string[] = [];
  if (inPersonEnabled) enabledFeeParts.push(`In-Person ${feeInPerson === 0 ? "Free" : formatPaise(feeInPerson)}`);
  if (onlineEnabled) enabledFeeParts.push(`Online ${feeOnline === 0 ? "Free" : formatPaise(feeOnline)}`);
  const consultationFeeText = enabledFeeParts.length > 0 ? enabledFeeParts.join(" · ") : "Configured in Profile";
  const serverNowIso = new Date().toISOString();

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Practice"
        title="Appointments"
        description="Manage pending requests, confirmed consultations, cancellations, and completions."
      />

      {!approved ? (
        <VerificationBanner status={verification?.status} note={verification?.reviewNote} />
      ) : null}

      {/* 5 Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard label="Total Appointments" value={summary.appointments.length} />
        <MetricCard label="Pending" value={summary.pending.length} />
        <MetricCard label="Confirmed" value={summary.confirmed.length} />
        <MetricCard label="Completed" value={summary.completed.length} />
        <MetricCard
          label="Consultation Fee"
          value={<span className="text-lg sm:text-xl">{consultationFeeText}</span>}
          hint="In-person / Online fee"
        />
      </div>

      {/* Status Filter Tabs + Search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav className="flex flex-wrap gap-2" aria-label="Appointment status filters">
          {TABS.map((tab) => {
            const active = activeTab === tab.key;
            const href = `/doctors/dashboard/appointments?status=${tab.key}${query ? `&q=${encodeURIComponent(query)}` : ""}`;
            return (
              <Link
                key={tab.key}
                href={href}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-[var(--primary-button)] text-white shadow-xs"
                    : "border border-line bg-white text-[var(--navy)] hover:bg-[var(--bg-page)]"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        <form className="flex w-full max-w-sm gap-2" action="/doctors/dashboard/appointments" method="get">
          <input type="hidden" name="status" value={activeTab} />
          <input
            name="q"
            defaultValue={query}
            aria-label="Search appointments"
            placeholder="Search patient or ID"
            className="text-sm"
          />
          <button className="bg-brand shrink-0 text-xs font-bold" type="submit">
            Search
          </button>
        </form>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={query ? "No matching appointments" : `No ${activeTab === "ALL" ? "" : activeTab.toLowerCase() + " "}appointments`}
          body={
            query
              ? "Try another patient name or appointment reference."
              : "Appointments booked by patients will appear here with their payment and consultation status."
          }
        />
      ) : (
        <div className="surface overflow-x-auto">
          <table className="data-table min-w-[1120px]">
            <thead>
              <tr>
                <th>Appointment ID</th>
                <th>Patient</th>
                <th>Mode</th>
                <th>Appt Date &amp; Time</th>
                <th>Fee</th>
                <th>Payment</th>
                <th>Booked On</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => {
                const canSeeContact = ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(item.status);
                const paymentLabel =
                  item.amountMinor === 0
                    ? "Free"
                    : item.paymentOrder?.status || "PENDING";
                return (
                  <tr key={item.id}>
                    <td className="font-mono text-xs">{item.id.slice(0, 10)}</td>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--navy)] text-[11px] font-bold text-white">
                          {item.member.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <p className="font-semibold text-[var(--navy)]">{item.member.name}</p>
                          <p className="text-[11px] text-muted">
                            {canSeeContact
                              ? item.member.phone || item.member.email
                              : "Contact visible after confirmation"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td>{modeLabel(item.mode)}</td>
                    <td>{formatWhen(item.startsAt)}</td>
                    <td>{formatPaise(item.amountMinor)}</td>
                    <td className="text-xs font-semibold">{paymentLabel}</td>
                    <td className="text-xs text-muted">
                      {item.createdAt.toLocaleDateString("en-IN")}
                    </td>
                    <td>
                      <BookingPill status={item.status} />
                      {item.cancelReason ? (
                        <p className="mt-1 max-w-[160px] text-[11px] text-red-600">
                          {item.cancelReason}
                        </p>
                      ) : null}
                    </td>
                    <td>
                      {approved ? (
                        <AppointmentActions
                          bookingId={item.id}
                          memberId={item.memberId}
                          status={item.status}
                          mode={item.mode}
                          startsAt={item.startsAt.toISOString()}
                          endsAt={item.endsAt.toISOString()}
                          amountMinor={item.amountMinor}
                          paymentStatus={item.paymentOrder?.status || null}
                          serverNow={serverNowIso}
                          patientName={item.member.name}
                          appointmentTime={formatWhen(item.startsAt)}
                          cancelReason={item.cancelReason}
                        />
                      ) : (
                        <span className="text-xs text-muted">Locked until approval</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
