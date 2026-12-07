import type { ReactNode } from "react";
import Link from "next/link";
import type { VerificationStatus } from "@prisma/client";
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  IndianRupee,
  Scissors,
  Search,
  ShieldAlert,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { prisma } from "@/server/database/prisma";
import {
  glowAdminApplication,
  glowAdminAppointments,
  glowAdminCatalog,
  glowAdminOverview,
  glowAdminQueue,
} from "@/server/services/glow-admin-service";
import { ReviewButtons } from "@/components/forms/review-buttons";
import { GlowPageHeader, GlowStatusPill, Kpi } from "@/components/glow/glow-ui";

export async function GlowAdminOverview() {
  const data = await glowAdminOverview();
  return (
    <div className="space-y-6">
      <GlowPageHeader
        eyebrow="GLOW SPACE ADMINISTRATION"
        title="Beauty & Wellness Overview"
        description="Monitor registered salons, independent stylists, verification queues, active services, and sandbox revenue."
        actions={
          <Link
            href="/admin/pending-providers"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#e11d48]"
          >
            Pending Applications ({data.metrics.pending})
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi href="/admin/verified-salons" label="Registered Providers" value={String(data.metrics.providers)} hint={`${data.metrics.approved} verified`} icon={<Users className="h-4 w-4" />} accent="rose" />
        <Kpi href="/admin/pending-providers" label="Pending Verification" value={String(data.metrics.pending)} hint={`${data.metrics.changes} changes requested`} icon={<Clock className="h-4 w-4" />} accent="champagne" />
        <Kpi href="/admin/glow-services" label="Active Services" value={String(data.metrics.services)} hint="Published across studios" icon={<Scissors className="h-4 w-4" />} accent="plum" />
        <Kpi href="/admin/glow-appointments" label="Appointments" value={String(data.metrics.appointments)} hint={`${data.metrics.completed} completed`} icon={<CalendarCheck className="h-4 w-4" />} accent="emerald" />
        <Kpi href="/admin/transactions?module=GLOW_SPACE" label="Recorded Revenue (Sandbox)" value={formatPaise(data.metrics.revenueMinor)} hint="Not a bank settlement" icon={<IndianRupee className="h-4 w-4" />} accent="emerald" />
        <Kpi href="/admin/commission-management" label="Platform Commission" value={formatPaise(data.metrics.commissionMinor)} hint="Snapshotted at checkout" icon={<Sparkles className="h-4 w-4" />} accent="plum" />
        <Kpi href="/admin/rejected-salons" label="Rejected / Suspended" value={`${data.metrics.rejected} / ${data.metrics.suspended}`} hint="Restricted accounts" icon={<ShieldAlert className="h-4 w-4" />} accent="rose" />
        <Kpi href="/admin/glow-reviews" label="Verified Reviews" value={String(data.metrics.reviews)} hint="Submitted by members" icon={<Star className="h-4 w-4" />} accent="champagne" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel title="Pending Verification Queue">
          {data.queue.length === 0 ? (
            <p className="text-xs text-[#64748b]">No applications are currently waiting for review.</p>
          ) : (
            data.queue.map((row) => (
              <div key={row.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#f1f5f9] bg-[#f8fafc] px-3 py-2 text-xs">
                <Link className="font-bold text-[#e11d48] hover:underline" href={`/admin/glow-application/${row.id}`}>
                  {row.name}
                </Link>
                <span className="text-[#64748b]">{row.submittedAt ? formatWhen(row.submittedAt) : "Not submitted"}</span>
              </div>
            ))
          )}
        </Panel>

        <Panel title="Recent Appointments">
          {data.recentBookings.length === 0 ? (
            <p className="text-xs text-[#64748b]">No Glow Space appointments yet.</p>
          ) : (
            data.recentBookings.map((row) => (
              <div key={row.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#f1f5f9] bg-[#f8fafc] px-3 py-2 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-bold text-[#0f172a]">{row.member}</p>
                  <p className="truncate text-[#64748b]">{row.provider}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-bold text-[#0f172a]">{formatPaise(row.amountMinor)}</p>
                  <GlowStatusPill status={row.status} />
                </div>
              </div>
            ))
          )}
        </Panel>

        <Panel title="Service Categories">
          {data.categories.length === 0 ? (
            <p className="text-xs text-[#64748b]">No services have been published yet.</p>
          ) : (
            data.categories.map((row) => (
              <div key={row.category} className="flex items-center justify-between rounded-xl bg-[#f8fafc] px-3 py-2 text-xs">
                <span className="font-semibold text-[#334155]">{row.category}</span>
                <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 font-bold text-[#e11d48]">{row.count}</span>
              </div>
            ))
          )}
        </Panel>
      </div>
    </div>
  );
}

export async function GlowAdminQueue({ status, query }: { status: VerificationStatus; query: Record<string, string | undefined> }) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) search.set(key, value);
  const data = await glowAdminQueue(status, search);

  return (
    <div className="space-y-5">
      <GlowPageHeader
        eyebrow="GLOW SPACE VERIFICATION QUEUE"
        title={status.replaceAll("_", " ")}
        description="Inspect provider identity, private verification documents, and approve or request updates."
        actions={<GlowStatusPill status={status} />}
      />

      <form className="flex flex-wrap gap-2.5 rounded-2xl border border-[#e2e8f0] bg-white p-3" action="">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#94a3b8]" />
          <input name="q" defaultValue={query.q || ""} placeholder="Search by studio name or email…" className="w-full rounded-xl border border-[#e2e8f0] py-2 pr-3 pl-9 text-sm" />
        </div>
        <button className="rounded-xl bg-[#f43f5e] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#e11d48]" type="submit">
          Search
        </button>
      </form>

      <div className="overflow-x-auto rounded-3xl border border-[#e2e8f0] bg-white shadow-xs">
        <table className="min-w-full text-left text-xs">
          <thead className="bg-[#fff1f2] text-[11px] font-bold uppercase text-[#64748b]">
            <tr>
              <th className="p-3.5">Provider</th>
              <th className="p-3.5">Type</th>
              <th className="p-3.5">City</th>
              <th className="p-3.5">Documents</th>
              <th className="p-3.5">Completion</th>
              <th className="p-3.5">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f5f9]">
            {data.items.length === 0 ? (
              <tr>
                <td className="p-6 text-center text-[#64748b]" colSpan={6}>
                  No applications in this queue.
                </td>
              </tr>
            ) : (
              data.items.map((item) => (
                <tr key={item.id} className="hover:bg-[#f8fafc]">
                  <td className="p-3.5">
                    <p className="font-bold text-[#0f172a]">{item.salonName}</p>
                    <p className="text-[11px] text-[#64748b]">{item.email}</p>
                  </td>
                  <td className="p-3.5">
                    <span className="rounded-full bg-[#f5f0fa] px-2.5 py-0.5 text-[11px] font-bold text-[#581c47]">
                      {item.providerType === "INDEPENDENT" ? "Independent Stylist" : "Salon"}
                    </span>
                  </td>
                  <td className="p-3.5 text-[#334155]">{item.city || "—"}</td>
                  <td className="p-3.5 font-semibold">{item.documents}</td>
                  <td className="p-3.5 font-bold text-[#e11d48]">{item.percent}%</td>
                  <td className="p-3.5">
                    <Link
                      className="inline-flex items-center rounded-xl bg-[#0f172a] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                      href={`/admin/glow-application/${item.id}`}
                    >
                      Inspect Dossier
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-[#64748b]">
        Page {data.page} · {data.total} records
      </p>
    </div>
  );
}

export async function GlowAdminApplication({ requestId }: { requestId: string }) {
  const data = await glowAdminApplication(requestId);
  const profile = data.profile;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-[#fecdd3] bg-white p-6 shadow-xs">
        <div>
          <p className="text-[11px] font-bold tracking-wider text-[#e11d48] uppercase">Application {data.request.id}</p>
          <h1 className="mt-1 text-2xl font-black text-[#0f172a]">{data.salon?.name || profile.identity.ownerName}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#64748b]">
            <span>{data.request.user.email}</span>
            <span>·</span>
            <GlowStatusPill status={data.request.status} />
            <span>·</span>
            <span className="font-bold text-[#0f172a]">{data.assessment.percent}% complete</span>
          </div>
        </div>
        <ReviewButtons requestId={data.request.id} currentStatus={data.request.status} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Identity">
          <p className="text-sm font-bold text-[#0f172a]">
            {profile.identity.ownerName} · {profile.identity.designation || "Professional"}
          </p>
          <p className="text-xs text-[#64748b]">{profile.identity.providerType}</p>
        </Panel>
        <Panel title="Location">
          <p className="break-words text-sm text-[#334155]">
            {[profile.location.street, profile.location.city, profile.location.pincode].filter(Boolean).join(", ") || "Not provided"}
          </p>
        </Panel>
        <Panel title="About & Methodology" className="md:col-span-2">
          <p className="whitespace-pre-wrap break-words text-sm text-[#334155]">{profile.about.about || "Not provided"}</p>
        </Panel>
        <Panel title="Specializations">
          <div className="flex flex-wrap gap-1.5">
            {profile.specializations.length ? (
              profile.specializations.map((sp) => (
                <span key={sp} className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-xs font-semibold text-[#e11d48]">
                  {sp}
                </span>
              ))
            ) : (
              <span className="text-xs text-[#64748b]">None listed</span>
            )}
          </div>
        </Panel>
        <Panel title="Payout Configuration">
          <p className="text-sm text-[#334155]">
            {profile.payout.bank || "Not provided"} · {profile.payout.accountMasked || "No masked account"}
          </p>
          <p className="text-xs text-[#64748b]">Full bank account numbers are not stored or displayed.</p>
        </Panel>
      </div>

      <Panel title="Submitted Verification Documents">
        {data.request.documents.length === 0 ? (
          <p className="flex items-center gap-2 text-xs font-semibold text-[#e11d48]">
            <AlertTriangle className="h-4 w-4" /> No verification documents uploaded.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {data.request.documents.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-xs">
                <span className="flex items-center gap-2 font-bold text-[#0f172a]">
                  <FileText className="h-4 w-4 text-[#e11d48]" />
                  {doc.kind}
                </span>
                <a
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0f172a] px-2.5 py-1 font-bold text-white"
                  href={`/api/files/${doc.fileId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Verification History">
        {data.request.history.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f8fafc] px-3 py-2 text-xs">
            <span className="font-semibold text-[#0f172a]">
              {item.fromStatus || "—"} → {item.toStatus} {item.note ? `· ${item.note}` : ""}
            </span>
            <span className="text-[#64748b]">{formatWhen(item.createdAt)}</span>
          </div>
        ))}
      </Panel>
    </div>
  );
}

export async function GlowAdminAppointments({ query }: { query: Record<string, string | undefined> }) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) search.set(key, value);
  const data = await glowAdminAppointments(search);

  return (
    <div className="space-y-5">
      <GlowPageHeader eyebrow="GLOW SPACE OVERSIGHT" title="Glow Space Appointments" description="Monitor bookings, payment states, and service completions across all verified studios." />

      <form className="flex flex-wrap gap-2.5 rounded-2xl border border-[#e2e8f0] bg-white p-3">
        <input name="q" defaultValue={query.q || ""} placeholder="Customer, studio, or reference" className="flex-1 min-w-[200px] rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        <select name="status" defaultValue={query.status || ""} className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm">
          <option value="">All statuses</option>
          {["PENDING_PAYMENT", "PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "REJECTED", "NO_SHOW"].map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>
        <button className="rounded-xl bg-[#f43f5e] px-5 py-2 text-xs font-bold text-white" type="submit">
          Apply
        </button>
      </form>

      <div className="overflow-x-auto rounded-3xl border border-[#e2e8f0] bg-white shadow-xs">
        <table className="min-w-full text-left text-xs">
          <thead className="bg-[#fff1f2] text-[11px] font-bold uppercase text-[#64748b]">
            <tr>
              <th className="p-3.5">When</th>
              <th className="p-3.5">Customer</th>
              <th className="p-3.5">Studio</th>
              <th className="p-3.5">Service</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">Payment</th>
              <th className="p-3.5">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f5f9]">
            {data.items.length === 0 ? (
              <tr>
                <td className="p-6 text-center text-[#64748b]" colSpan={7}>
                  No appointments match.
                </td>
              </tr>
            ) : (
              data.items.map((item) => (
                <tr key={item.id} className="hover:bg-[#f8fafc]">
                  <td className="p-3.5 whitespace-nowrap">{formatWhen(item.startsAt)}</td>
                  <td className="p-3.5 font-semibold text-[#0f172a]">{item.member}</td>
                  <td className="p-3.5">{item.provider}</td>
                  <td className="p-3.5 max-w-xs break-words">{item.service}</td>
                  <td className="p-3.5"><GlowStatusPill status={item.status} /></td>
                  <td className="p-3.5"><GlowStatusPill status={item.paymentStatus || "NONE"} /></td>
                  <td className="p-3.5 font-bold">{formatPaise(item.amountMinor)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-[#64748b]">
        Page {data.page} · {data.total} records
      </p>
    </div>
  );
}

export async function GlowAdminCatalog({ query }: { query: Record<string, string | undefined> }) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) search.set(key, value);
  const data = await glowAdminCatalog(search);

  return (
    <div className="space-y-5">
      <GlowPageHeader
        eyebrow="CATALOGUE MODERATION"
        title="Services, Packages & Offers"
        description="Inspect published services and promotions. Price changes remain with providers so historical bookings preserve their snapshots."
      />

      <div className="overflow-x-auto rounded-3xl border border-[#e2e8f0] bg-white shadow-xs">
        <table className="min-w-full text-left text-xs">
          <thead className="bg-[#fff1f2] text-[11px] font-bold uppercase text-[#64748b]">
            <tr>
              <th className="p-3.5">Service</th>
              <th className="p-3.5">Studio</th>
              <th className="p-3.5">Category</th>
              <th className="p-3.5">Price</th>
              <th className="p-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f5f9]">
            {data.services.length === 0 ? (
              <tr>
                <td className="p-6 text-center text-[#64748b]" colSpan={5}>
                  No services published.
                </td>
              </tr>
            ) : (
              data.services.map((service) => (
                <tr key={service.id} className="hover:bg-[#f8fafc]">
                  <td className="p-3.5 font-bold text-[#0f172a]">{service.name}</td>
                  <td className="p-3.5">{service.salon.name}</td>
                  <td className="p-3.5">{service.category}</td>
                  <td className="p-3.5 font-bold text-[#e11d48]">{formatPaise(service.priceMinor)}</td>
                  <td className="p-3.5"><GlowStatusPill status={service.active ? "ACTIVE" : "INACTIVE"} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title={`Packages (${data.packages.length})`}>
          {data.packages.length === 0 ? (
            <p className="text-xs text-[#64748b]">No packages.</p>
          ) : (
            data.packages.map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded-xl bg-[#f8fafc] px-3 py-2 text-xs">
                <span className="font-bold text-[#0f172a]">
                  {item.name} · <span className="font-normal text-[#64748b]">{item.salon.name}</span>
                </span>
                <span className="font-bold text-[#e11d48]">{formatPaise(item.priceMinor)}</span>
              </div>
            ))
          )}
        </Panel>
        <Panel title={`Offers (${data.offers.length})`}>
          {data.offers.length === 0 ? (
            <p className="text-xs text-[#64748b]">No offers.</p>
          ) : (
            data.offers.map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded-xl bg-[#f8fafc] px-3 py-2 text-xs">
                <span className="font-bold text-[#0f172a]">
                  {item.title} · <span className="font-normal text-[#64748b]">{item.salon.name}</span>
                </span>
                <span className="rounded-full bg-[#f43f5e] px-2 py-0.5 font-bold text-white">{item.percentOff}% OFF</span>
              </div>
            ))
          )}
        </Panel>
      </div>
    </div>
  );
}

export async function GlowAdminReviews() {
  const reviews = await prisma.review.findMany({
    where: { module: "GLOW_SPACE" },
    include: { author: { select: { name: true } }, subject: { select: { name: true } }, booking: { select: { id: true, status: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-5">
      <GlowPageHeader eyebrow="REPUTATION OVERSIGHT" title="Glow Space Reviews" description="Customer ratings and feedback submitted for verified studios." />
      {reviews.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#fecdd3] bg-white p-8 text-center text-sm text-[#64748b]">
          No customer reviews submitted yet.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {reviews.map((review) => (
            <article key={review.id} className="rounded-2xl border border-[#e2e8f0] bg-white p-5 text-xs shadow-xs">
              <div className="flex items-center justify-between">
                <p className="font-extrabold text-[#0f172a]">{review.subject.name}</p>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-bold text-amber-700">{review.rating} ★</span>
              </div>
              <p className="mt-2 break-words text-sm text-[#334155]">
                <span className="font-semibold text-[#0f172a]">{review.author.name.split(" ")[0]}:</span> {review.comment}
              </p>
              <p className="mt-2 text-[11px] text-[#94a3b8]">
                {formatWhen(review.createdAt)} · Booking {review.booking?.status || "—"}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function Panel({ title, className = "", children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <article className={`rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs ${className}`}>
      <h2 className="text-sm font-black text-[#0f172a]">{title}</h2>
      <div className="mt-3 space-y-2">{children}</div>
    </article>
  );
}
