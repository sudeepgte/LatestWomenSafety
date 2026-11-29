import Link from "next/link";
import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { LAWYER_LOCKED_WHEN_NOT_APPROVED, lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { lawyerPracticeSummary } from "@/server/services/lawyer-service";
import { LawyerAppointmentActions } from "@/components/lawyers/lawyer-appointment-actions";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Lawyer Appointments | Fight D Fear",
};

const TABS = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "COMPLETED", label: "Completed" },
  { key: "CANCELLED", label: "Cancelled" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

function matchesTab(status: string, tab: TabKey) {
  if (tab === "ALL") return true;
  if (tab === "PENDING") return status === "PENDING" || status === "PENDING_PAYMENT";
  if (tab === "CONFIRMED") return status === "CONFIRMED" || status === "IN_PROGRESS";
  if (tab === "COMPLETED") return status === "COMPLETED";
  if (tab === "CANCELLED") return ["CANCELLED", "REJECTED", "REFUNDED", "NO_SHOW"].includes(status);
  return true;
}

export default async function LawyerAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const user = await requireCompletedLawyerProfile();
  const params = await searchParams;
  const query = (params.q || "").trim().toLowerCase();
  const rawTab = (params.status || "ALL").toUpperCase();
  const activeTab: TabKey = TABS.some((t) => t.key === rawTab) ? (rawTab as TabKey) : "ALL";

  const summary = await lawyerPracticeSummary(user.id);
  const rows = summary.consultations.filter((item) => {
    if (!matchesTab(item.status, activeTab)) return false;
    if (!query) return true;
    return (
      item.member.name.toLowerCase().includes(query) ||
      item.id.toLowerCase().includes(query) ||
      (item.legalMatter?.category || "").toLowerCase().includes(query)
    );
  });

  return (
    <DashboardShell
      homeHref="/lawyer/dashboard"
      brandSubtitle="Lawyer Portal"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      links={lawyerNav}
      groups={lawyerNavGroups}
      lockedHrefs={LAWYER_LOCKED_WHEN_NOT_APPROVED}
    >
      <div className="space-y-6">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Workspace</p>
          <h1 className="mt-1 text-3xl font-black text-[var(--navy)]">Appointments</h1>
          <p className="mt-2 text-sm text-muted">
            Manage incoming client consultation requests, confirmations, completions, and cancellations.
          </p>
        </div>

        {/* 5 Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="surface rounded-2xl p-4 border border-line">
            <p className="text-xs font-bold uppercase text-muted">Total Appointments</p>
            <p className="mt-1.5 text-2xl font-black text-[var(--navy)]">{summary.consultations.length}</p>
          </div>
          <div className="surface rounded-2xl p-4 border border-line">
            <p className="text-xs font-bold uppercase text-muted">Pending</p>
            <p className="mt-1.5 text-2xl font-black text-amber-600">{summary.pending.length}</p>
          </div>
          <div className="surface rounded-2xl p-4 border border-line">
            <p className="text-xs font-bold uppercase text-muted">Confirmed</p>
            <p className="mt-1.5 text-2xl font-black text-emerald-700">{summary.confirmed.length}</p>
          </div>
          <div className="surface rounded-2xl p-4 border border-line">
            <p className="text-xs font-bold uppercase text-muted">Completed</p>
            <p className="mt-1.5 text-2xl font-black text-[var(--navy)]">{summary.completed.length}</p>
          </div>
          <div className="surface rounded-2xl p-4 border border-line">
            <p className="text-xs font-bold uppercase text-muted">Cancelled</p>
            <p className="mt-1.5 text-2xl font-black text-rose-600">{summary.cancelled.length}</p>
          </div>
        </div>

        {/* Status Filter Tabs + Search */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <nav className="flex flex-wrap gap-2" aria-label="Appointment status filters">
            {TABS.map((tab) => {
              const active = activeTab === tab.key;
              const href = `/lawyer/dashboard/appointments?status=${tab.key}${query ? `&q=${encodeURIComponent(query)}` : ""}`;
              return (
                <Link
                  key={tab.key}
                  href={href}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-[var(--primary-button)] text-white shadow-xs"
                      : "border border-line bg-white text-[var(--navy)] hover:bg-slate-50"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>

          <form className="flex w-full max-w-sm gap-2" action="/lawyer/dashboard/appointments" method="get">
            <input type="hidden" name="status" value={activeTab} />
            <input
              name="q"
              defaultValue={query}
              aria-label="Search appointments"
              placeholder="Search client, case type, or ID"
              className="text-sm"
            />
            <button className="bg-brand shrink-0 text-xs font-bold" type="submit">
              Search
            </button>
          </form>
        </div>

        {/* Appointments List */}
        <div className="surface rounded-2xl border border-line overflow-hidden">
          {rows.length === 0 ? (
            <div className="p-12 text-center text-xs text-muted">
              No appointments match this filter.
            </div>
          ) : (
            <div className="divide-y divide-line">
              {rows.map((item) => {
                const payStatus =
                  item.amountMinor === 0
                    ? "Free (₹0)"
                    : item.paymentOrder?.status || "UNPAID";
                const feeText = item.amountMinor > 0 ? formatPaise(item.amountMinor) : "Free (₹0)";
                const caseType = item.legalMatter?.category || item.legalMatter?.title || "Legal Consultation";
                const notes = item.notes || item.legalMatter?.description || "No client notes provided";

                return (
                  <div key={item.id} className="p-5 space-y-3 hover:bg-slate-50/70 transition">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div className="space-y-1 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-[var(--navy)]">{item.member.name}</span>
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                            {item.status.replaceAll("_", " ")}
                          </span>
                          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700">
                            Payment: {payStatus}
                          </span>
                        </div>
                        <p className="font-semibold text-[var(--primary-button)]">{caseType}</p>
                        <p className="text-muted">
                          {formatWhen(item.startsAt)} · Mode: {item.mode || "ONLINE"} · Fee: {feeText}
                        </p>
                        <p className="text-muted">
                          Client Notes: <span className="text-[var(--navy)]">{notes}</span>
                        </p>
                        <p className="font-mono text-[11px] text-muted">ID: {item.id}</p>
                      </div>

                      <div className="shrink-0">
                        <LawyerAppointmentActions
                          bookingId={item.id}
                          status={item.status}
                          mode={item.mode}
                          clientName={item.member.name}
                          clientEmail={item.member.email}
                          clientPhone={item.member.phone}
                          caseType={caseType}
                          clientNotes={notes}
                          appointmentTime={formatWhen(item.startsAt)}
                          feeText={feeText}
                          paymentStatus={payStatus}
                          cancelReason={item.cancelReason}
                          matterId={item.legalMatter?.id}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
