import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { memberAppointments } from "@/server/services/doctor-service";
import { CancelButton } from "@/components/forms/cancel-button";
import { ReviewForm } from "@/components/forms/review-form";
import { initials } from "@/components/doctors/ui";
import type { DoctorProfessionalData } from "@/lib/doctor-profile";

export const dynamic = "force-dynamic";

const tabs = [
  ["all", "All"],
  ["upcoming", "Upcoming"],
  ["pending", "Pending"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
] as const;

export default async function MyAppointmentsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requirePageUser(["MEMBER"]);
  const tab = (await searchParams).tab || "all";
  const items = await memberAppointments(user.id);
  const visible = items.filter((item) => {
    if (tab === "upcoming") return ["CONFIRMED", "IN_PROGRESS"].includes(item.status);
    if (tab === "pending") return item.status === "PENDING_PAYMENT";
    if (tab === "completed") return item.status === "COMPLETED";
    if (tab === "cancelled") return ["CANCELLED", "REJECTED", "REFUNDED", "NO_SHOW"].includes(item.status);
    return true;
  });
  const count = (name: string) => items.filter((item) => {
    if (name === "upcoming") return ["CONFIRMED", "IN_PROGRESS"].includes(item.status);
    if (name === "pending") return item.status === "PENDING_PAYMENT";
    if (name === "completed") return item.status === "COMPLETED";
    if (name === "cancelled") return ["CANCELLED", "REJECTED", "REFUNDED", "NO_SHOW"].includes(item.status);
    return true;
  }).length;
  return (
    <section className="w-full">
      <h1 className="text-3xl font-bold">My doctor appointments</h1>
      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        {tabs.slice(1).map(([key, label]) => (
          <div key={key} className="surface p-4"><p className="text-sm text-muted">{label}</p><p className="text-2xl font-bold">{count(key)}</p></div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {tabs.map(([key, label]) => (
          <Link key={key} className={`rounded-full border px-3 py-1 text-sm font-semibold ${tab === key ? "border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--primary-button)]" : "border-line"}`} href={key === "all" ? "/doctors/myAppointments" : `/doctors/myAppointments?tab=${key}`}>{label}</Link>
        ))}
      </div>
      {visible.length === 0 ? <p className="surface mt-4 p-5 text-sm text-muted">No appointments in this view.</p> : visible.map((item) => {
        const avatarId = (item.provider.doctorProfile?.professionalData as DoctorProfessionalData | null)?.personal?.avatarFileId;
        return (
        <article key={item.id} className="surface mt-3 p-4 text-sm">
          <div className="flex items-start gap-3">
            {avatarId ? (
              <img src={`/api/files/${avatarId}`} alt={item.provider.name} className="h-12 w-12 shrink-0 rounded-xl border border-line object-cover" />
            ) : (
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[var(--navy)] text-xs font-bold text-white">
                {initials(item.provider.name)}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{item.provider.name}</p>
              <p className="text-muted">{item.provider.doctorProfile?.specialization || "Doctor"} · {item.provider.doctorProfile?.city || ""}</p>
            </div>
          </div>
          <p className="mt-2">{formatWhen(item.startsAt)} · {item.mode || "In person"} · {formatPaise(item.amountMinor)}</p>
          <p className="mt-1">Appointment {item.status.replaceAll("_", " ").toLowerCase()} · Payment {item.paymentOrder?.status || "not created"}</p>
          <p className="mt-1 text-xs text-muted">Appointment ID: <span className="font-mono">{item.id}</span></p>
          <div className="mt-3 flex flex-wrap gap-3">
            {item.status === "PENDING_PAYMENT" && item.paymentOrder ? <Link className="font-semibold text-[var(--primary-button)]" href={`/payments/checkout?orderId=${item.paymentOrder.id}`}>Pay now</Link> : null}
            {item.mode === "ONLINE" && ["CONFIRMED", "IN_PROGRESS"].includes(item.status) ? <Link className="font-semibold text-[var(--primary-button)]" href={`/messages?with=${item.provider.id}`}>Message doctor</Link> : null}
            {item.prescription ? <Link className="font-semibold text-[var(--primary-button)]" href={`/doctors/prescriptions/${item.id}`}>View prescription</Link> : null}
          </div>
          {["CONFIRMED", "PENDING_PAYMENT"].includes(item.status) ? <CancelButton bookingId={item.id} /> : null}
          {item.status === "COMPLETED" && !item.review ? (
            <div className="mt-3">
              <p className="text-xs text-muted">Do not include private clinical details in a public review.</p>
              <ReviewForm
                bookingId={item.id}
                doctorName={item.provider.name}
                doctorAvatarFileId={avatarId}
                consultationDate={formatWhen(item.startsAt)}
                consultationMode={item.mode}
                patientName={user.name}
              />
            </div>
          ) : null}
          {item.status === "COMPLETED" && item.review ? (
            <div className="mt-3 rounded-xl border border-line bg-[#f8fafc] p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[var(--navy)]">Your Review · {item.review.rating}/5 ★</span>
                <Link href="/reviews" className="font-semibold text-[var(--primary-button)] hover:underline">
                  View in Reviews →
                </Link>
              </div>
              {item.review.title ? <p className="font-semibold">{item.review.title}</p> : null}
              <p className="text-[var(--text-dark)]">{item.review.comment}</p>
              {item.review.doctorReply ? (
                <p className="mt-1 rounded-lg bg-[var(--rose-soft)]/60 p-2 text-[var(--navy)]">
                  <span className="font-bold text-[var(--primary-button)]">Doctor Reply:</span> {item.review.doctorReply}
                </p>
              ) : null}
            </div>
          ) : null}
        </article>
        );
      })}
    </section>
  );
}
