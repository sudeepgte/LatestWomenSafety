"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  IndianRupee,
  MessageSquare,
  Package,
  Plus,
  Scissors,
  Search,
  Sparkles,
  Star,
  Tag,
  Users,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { GLOW_CATEGORIES } from "@/lib/glow-profile";
import { EmptyNote, Field, GlowModal, GlowPageHeader, GlowStatusPill, Kpi } from "@/components/glow/glow-ui";

type Workspace = {
  approved: boolean;
  salon: {
    id: string;
    name: string;
    providerType: string;
    acceptingBookings: boolean;
    services: {
      id: string;
      name: string;
      category: string;
      description: string;
      durationMin: number;
      bufferMin: number;
      priceMinor: number;
      mode: string;
      active: boolean;
      instructions: string;
    }[];
    stylists: {
      id: string;
      name: string;
      specialization: string;
      experienceYears: number;
      bio: string;
      designation: string | null;
      active: boolean;
      phone: string | null;
    }[];
    offers: { id: string; title: string; percentOff: number; description: string; active: boolean; discountKind: string }[];
    packages: { id: string; name: string; description: string; priceMinor: number; validityDays: number; active: boolean; included: unknown }[];
    blockedDates: { date: string; reason: string | null }[];
  } | null;
};

export function GlowOps({
  view,
}: {
  view: "services" | "packages" | "staff" | "appointments" | "customers" | "finance" | "reviews" | "availability" | "calendar";
}) {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function reload() {
    const data = await api<Workspace>("/api/glow/provider/workspace");
    setWorkspace(data);
  }

  useEffect(() => {
    void reload().catch((err) => setError(err instanceof Error ? err.message : "Could not load Glow Space."));
  }, []);

  if (error) return <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-[#dc2626]">{error}</p>;
  if (!workspace) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-3xl bg-white border border-[#e2e8f0]" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-24 animate-pulse rounded-2xl bg-white border border-[#e2e8f0]" />
          <div className="h-24 animate-pulse rounded-2xl bg-white border border-[#e2e8f0]" />
          <div className="h-24 animate-pulse rounded-2xl bg-white border border-[#e2e8f0]" />
        </div>
      </div>
    );
  }
  if (!workspace.approved && view !== "availability") {
    return (
      <EmptyNote
        title="Locked until approval"
        body="Complete your Glow Space profile and wait for administrator verification before managing operations."
        actionLabel="View Verification Status"
        actionHref="/salons/verification-status"
      />
    );
  }
  const salon = workspace.salon;
  if (!salon) {
    return (
      <EmptyNote
        title="Profile required"
        body="Save your Glow Space profile before managing services, staff, or appointments."
        actionLabel="Complete Profile"
        actionHref="/salons/profile-completion"
      />
    );
  }
  if (view === "services") return <Services salon={salon} onChange={reload} notice={notice} setNotice={setNotice} />;
  if (view === "packages") return <Packages salon={salon} onChange={reload} setNotice={setNotice} notice={notice} />;
  if (view === "staff") {
    return salon.providerType === "INDEPENDENT" ? (
      <EmptyNote
        title="Not used for independent stylists"
        body="You are the solo beauty professional on this account. Staff management stays hidden."
        actionLabel="Back to Dashboard"
        actionHref="/salons/dashboard"
      />
    ) : (
      <Staff salon={salon} onChange={reload} setNotice={setNotice} notice={notice} />
    );
  }
  if (view === "appointments") return <Appointments />;
  if (view === "customers") return <Customers />;
  if (view === "finance") return <Finance />;
  if (view === "reviews") return <Reviews />;
  if (view === "availability" || view === "calendar") {
    return <Availability salon={salon} onChange={reload} calendar={view === "calendar"} setNotice={setNotice} notice={notice} />;
  }
  return null;
}

function Services({
  salon,
  onChange,
  notice,
  setNotice,
}: {
  salon: NonNullable<Workspace["salon"]>;
  onChange: () => Promise<void>;
  notice: string;
  setNotice: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const rows = salon.services.filter((item) => item.name.toLowerCase().includes(query.toLowerCase()));
  const pageRows = rows.slice((page - 1) * 10, page * 10);

  return (
    <section className="space-y-5">
      <GlowPageHeader
        eyebrow="GLOW SPACE STUDIO"
        title="Service Catalogue"
        description="Manage your bookable service menu, durations, delivery modes, and pricing. Historical bookings retain their price snapshots."
        actions={
          <button
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#e11d48]"
            type="button"
            onClick={() => setOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Add Service
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Kpi label="Total Services" value={String(salon.services.length)} hint="All catalogue entries" icon={<Scissors className="h-4 w-4" />} accent="rose" />
        <Kpi
          label="Active Services"
          value={String(salon.services.filter((item) => item.active).length)}
          hint="Visible & bookable"
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent="emerald"
        />
        <Kpi
          label="Inactive"
          value={String(salon.services.filter((item) => !item.active).length)}
          hint="Hidden from new bookings"
          icon={<XCircle className="h-4 w-4" />}
          accent="plum"
        />
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-[#94a3b8]" />
        <input
          className="w-full rounded-2xl border border-[#e2e8f0] bg-white py-2.5 pr-4 pl-10 text-sm"
          placeholder="Search services by name…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(1);
          }}
        />
      </div>

      {notice ? <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#059669]">{notice}</p> : null}

      <div className="grid gap-3 md:grid-cols-2">
        {pageRows.length === 0 ? (
          <div className="col-span-full">
            <EmptyNote
              title="No services yet"
              body="Add your first service with duration, price, and in-salon or at-home mode."
              actionLabel="Add Service"
              onAction={() => setOpen(true)}
            />
          </div>
        ) : (
          pageRows.map((item) => (
            <article key={item.id} className="flex flex-col justify-between rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs transition hover:border-[#fecdd3]">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-extrabold text-[#0f172a]">{item.name}</h2>
                      <GlowStatusPill status={item.active ? "ACTIVE" : "INACTIVE"} />
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#64748b]">
                      {item.category} · {item.durationMin} min (+{item.bufferMin}m buffer) · {item.mode === "AT_HOME" ? "At-Home Service" : "In-Salon Service"}
                    </p>
                  </div>
                  <p className="shrink-0 text-lg font-black text-[#e11d48]">{formatPaise(item.priceMinor)}</p>
                </div>
                <p className="mt-2 break-words text-xs leading-relaxed text-[#475569]">{item.description}</p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#f1f5f9] pt-3">
                <button
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    item.active
                      ? "border border-[#e2e8f0] bg-[#f8fafc] text-[#475569] hover:border-rose-200 hover:text-[#e11d48]"
                      : "bg-emerald-50 text-[#059669] hover:bg-emerald-100"
                  }`}
                  type="button"
                  onClick={async () => {
                    await api(`/api/glow/provider/services/${item.id}/active`, {
                      method: "POST",
                      body: JSON.stringify({ active: !item.active }),
                    });
                    setNotice(item.active ? "Service deactivated for new bookings." : "Service activated.");
                    await onChange();
                  }}
                >
                  {item.active ? "Deactivate" : "Activate"}
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      <Pager page={page} total={rows.length} onPage={setPage} />

      <GlowModal open={open} title="Add Beauty Service" subtitle="Publish a new bookable service to your studio menu." onClose={() => setOpen(false)}>
        <ServiceForm
          stylists={salon.stylists}
          onSaved={async () => {
            setOpen(false);
            setNotice("Service saved.");
            await onChange();
          }}
        />
      </GlowModal>
    </section>
  );
}

function ServiceForm({ stylists, onSaved }: { stylists: NonNullable<Workspace["salon"]>["stylists"]; onSaved: () => Promise<void> }) {
  const [error, setError] = useState("");
  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        try {
          await api("/api/glow/provider/services", {
            method: "POST",
            body: JSON.stringify({
              name: form.get("name"),
              category: form.get("category"),
              description: form.get("description"),
              durationMin: Number(form.get("durationMin")),
              bufferMin: Number(form.get("bufferMin") || 0),
              price: String(form.get("price")),
              mode: form.get("mode"),
              instructions: String(form.get("instructions") || ""),
              assigneeIds: form.getAll("assignee").map(String),
            }),
          });
          await onSaved();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not save the service.");
        }
      }}
    >
      <Field label="Service Name" required hint="Shown to members on your storefront.">
        <input name="name" required className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Category" required>
          <select name="category" className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm">
            {GLOW_CATEGORIES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </Field>
        <Field label="Delivery Mode" required>
          <select name="mode" className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm">
            <option value="IN_SALON">In-Salon Service</option>
            <option value="AT_HOME">At-Home Service</option>
          </select>
        </Field>
      </div>
      <Field label="Description" required hint="What the appointment includes.">
        <textarea name="description" required className="min-h-20 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Duration (min)" required>
          <input name="durationMin" type="number" min={5} required className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        </Field>
        <Field label="Buffer (min)">
          <input name="bufferMin" type="number" min={0} defaultValue={10} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        </Field>
        <Field label="Price (₹)" required>
          <input name="price" required className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" placeholder="999" />
        </Field>
      </div>
      <Field label="Customer Instructions" hint="Optional preparation notes.">
        <textarea name="instructions" className="min-h-16 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
      </Field>
      {stylists.filter((item) => item.active).length > 0 ? (
        <div className="space-y-1.5 rounded-2xl border border-[#f1f5f9] bg-[#f8fafc] p-3">
          <p className="text-xs font-bold text-[#0f172a]">Assign Active Stylists</p>
          {stylists
            .filter((item) => item.active)
            .map((stylist) => (
              <label key={stylist.id} className="flex items-center gap-2 text-xs font-medium text-[#334155]">
                <input type="checkbox" name="assignee" value={stylist.id} className="h-4 w-4 accent-[#f43f5e]" />
                {stylist.name}
              </label>
            ))}
        </div>
      ) : null}
      {error ? <p className="text-xs font-medium text-[#dc2626]">{error}</p> : null}
      <button className="w-full rounded-xl bg-[#f43f5e] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#e11d48]" type="submit">
        Save Service
      </button>
    </form>
  );
}

function Packages({
  salon,
  onChange,
  notice,
  setNotice,
}: {
  salon: NonNullable<Workspace["salon"]>;
  onChange: () => Promise<void>;
  notice: string;
  setNotice: (value: string) => void;
}) {
  const [error, setError] = useState("");
  return (
    <section className="space-y-5">
      <GlowPageHeader
        eyebrow="PACKAGES & PROMOTIONS"
        title="Packages & Promotional Offers"
        description="Bundle multiple beauty sessions into packages or launch limited-time percentage discounts."
      />

      {notice ? <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#059669]">{notice}</p> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Create Package */}
        <form
          className="space-y-3 rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const serviceId = String(form.get("serviceId") || "");
            try {
              await api("/api/glow/provider/packages", {
                method: "POST",
                body: JSON.stringify({
                  name: form.get("name"),
                  description: form.get("description"),
                  price: String(form.get("price")),
                  validityDays: Number(form.get("validityDays")),
                  terms: String(form.get("terms") || ""),
                  included: [{ serviceId, quantity: Number(form.get("quantity") || 1) }],
                }),
              });
              setNotice("Package saved. Existing purchases keep their original terms.");
              await onChange();
              event.currentTarget.reset();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Package could not be saved.");
            }
          }}
        >
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-[#581c47]" />
            <h2 className="text-base font-black text-[#0f172a]">Create Beauty Package</h2>
          </div>
          <input name="name" required placeholder="Package name" className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
          <textarea name="description" required placeholder="Package description" className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="price" required placeholder="Price in ₹" className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
            <input name="validityDays" type="number" min={1} defaultValue={90} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
            <select name="serviceId" className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm">
              {salon.services
                .filter((item) => item.active)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </select>
            <input name="quantity" type="number" min={1} defaultValue={3} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
          </div>
          <textarea name="terms" placeholder="Redemption terms" className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
          {error ? <p className="text-xs text-[#dc2626]">{error}</p> : null}
          <button className="w-full rounded-xl bg-[#0f172a] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800" type="submit">
            Create Package
          </button>
        </form>

        {/* Create Offer */}
        <form
          className="space-y-3 rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            await api("/api/glow/provider/offers", {
              method: "POST",
              body: JSON.stringify({
                title: form.get("title"),
                description: String(form.get("description") || ""),
                percentOff: Number(form.get("percentOff")),
                discountKind: "PERCENT",
                startsAt: form.get("startsAt") ? new Date(String(form.get("startsAt"))).toISOString() : null,
                endsAt: form.get("endsAt") ? new Date(String(form.get("endsAt"))).toISOString() : null,
              }),
            });
            setNotice("Offer saved. The server calculates the discount at booking time.");
            await onChange();
            event.currentTarget.reset();
          }}
        >
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-[#e11d48]" />
            <h2 className="text-base font-black text-[#0f172a]">Create Promotional Offer</h2>
          </div>
          <input name="title" required placeholder="Offer title" className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
          <textarea name="description" placeholder="Offer description" className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
          <input name="percentOff" type="number" min={1} max={80} required placeholder="Percent off (1–80)" className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="startsAt" type="date" className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
            <input name="endsAt" type="date" className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
          </div>
          <button className="w-full rounded-xl bg-[#f43f5e] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#e11d48]" type="submit">
            Save Offer
          </button>
        </form>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <h3 className="text-sm font-black tracking-wider text-[#64748b] uppercase">Saved Packages ({salon.packages.length})</h3>
          {salon.packages.length === 0 ? (
            <EmptyNote title="No packages yet" body="Create a package above to bundle services." />
          ) : (
            salon.packages.map((item) => (
              <article key={item.id} className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-bold text-[#0f172a]">{item.name}</h4>
                  <GlowStatusPill status={item.active ? "ACTIVE" : "INACTIVE"} />
                </div>
                <p className="mt-1 text-xs font-bold text-[#e11d48]">
                  {formatPaise(item.priceMinor)} · {item.validityDays} days validity
                </p>
                <p className="mt-1 break-words text-xs text-[#64748b]">{item.description}</p>
              </article>
            ))
          )}
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-black tracking-wider text-[#64748b] uppercase">Promotional Offers ({salon.offers.length})</h3>
          {salon.offers.length === 0 ? (
            <EmptyNote title="No offers yet" body="Create a promotional offer above." />
          ) : (
            salon.offers.map((offer) => (
              <article key={offer.id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/50 p-4">
                <div>
                  <h4 className="font-bold text-[#0f172a]">{offer.title}</h4>
                  <p className="text-xs text-[#64748b]">{offer.description || "Studio promotion"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#f43f5e] px-2.5 py-1 text-xs font-bold text-white">{offer.percentOff}% OFF</span>
                  <GlowStatusPill status={offer.active ? "ACTIVE" : "INACTIVE"} />
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

function Staff({
  salon,
  onChange,
  notice,
  setNotice,
}: {
  salon: NonNullable<Workspace["salon"]>;
  onChange: () => Promise<void>;
  notice?: string;
  setNotice: (value: string) => void;
}) {
  return (
    <section className="space-y-5">
      <GlowPageHeader
        eyebrow="SALON TEAM"
        title="Staff & Stylists Directory"
        description="Manage stylists assigned to this studio. Separate staff sign-in is not enabled."
      />

      {notice ? <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#059669]">{notice}</p> : null}

      <form
        className="grid gap-3 rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs md:grid-cols-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          await api("/api/glow/provider/stylists", {
            method: "POST",
            body: JSON.stringify({
              name: form.get("name"),
              specialization: form.get("specialization"),
              experienceYears: Number(form.get("experienceYears")),
              bio: form.get("bio"),
              designation: form.get("designation"),
              phone: form.get("phone"),
            }),
          });
          setNotice("Stylist saved.");
          await onChange();
          event.currentTarget.reset();
        }}
      >
        <input name="name" required placeholder="Full name" className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        <input name="designation" placeholder="Designation (e.g. Senior Stylist)" className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        <input name="specialization" required placeholder="Specialization (e.g. Bridal Makeup)" className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        <input name="experienceYears" type="number" min={0} required placeholder="Experience (years)" className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        <input name="phone" placeholder="Phone number" className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        <textarea name="bio" required placeholder="Short biography" className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm md:col-span-2" />
        <button className="rounded-xl bg-[#f43f5e] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#e11d48] md:w-max" type="submit">
          Add Staff Member
        </button>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        {salon.stylists.map((stylist) => (
          <article key={stylist.id} className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#fff1f2] text-sm font-black text-[#e11d48]">
                  {stylist.name.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <h2 className="font-bold text-[#0f172a]">{stylist.name}</h2>
                  <p className="text-xs text-[#64748b]">
                    {stylist.designation || "Stylist"} · {stylist.specialization} · {stylist.experienceYears} yrs
                  </p>
                </div>
              </div>
              <GlowStatusPill status={stylist.active ? "ACTIVE" : "INACTIVE"} />
            </div>
            <p className="mt-3 break-words text-xs text-[#475569]">{stylist.bio}</p>
            <div className="mt-3 border-t border-[#f1f5f9] pt-3">
              <button
                className="text-xs font-bold text-[#e11d48] hover:underline"
                type="button"
                onClick={async () => {
                  await api(`/api/glow/provider/stylists/${stylist.id}/active`, {
                    method: "POST",
                    body: JSON.stringify({ active: !stylist.active }),
                  });
                  await onChange();
                }}
              >
                {stylist.active ? "Deactivate Stylist" : "Activate Stylist"}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Appointments() {
  const [data, setData] = useState<{
    items: {
      id: string;
      memberName: string;
      serviceName: string;
      stylistName: string | null;
      status: string;
      startsAt: string;
      paymentStatus: string;
      amountMinor: number;
      reference: string;
    }[];
    total: number;
    tally: Record<string, number>;
  } | null>(null);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionOk, setActionOk] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), pageSize: "10" });
    if (status) params.set("status", status);
    if (q) params.set("q", q);
    setData(await api(`/api/glow/provider/appointments?${params.toString()}`));
  }, [page, status, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = data?.items.find((item) => item.id === detail);

  async function act(id: string, next: string) {
    setActionError("");
    try {
      await api(`/api/glow/provider/appointments/${id}`, { method: "POST", body: JSON.stringify({ status: next, reason }) });
      setConfirmComplete(false);
      setDetail(null);
      setActionOk(next === "COMPLETED" ? "Appointment marked as completed." : "Appointment updated.");
      await load();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The appointment could not be updated.");
    }
  }

  return (
    <section className="space-y-5">
      <GlowPageHeader
        eyebrow="APPOINTMENT QUEUE"
        title="Appointments"
        description="Review incoming customer bookings, accept or decline requests, and mark completed sessions after their start time."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Pending" value={String(data?.tally?.PENDING || 0)} hint="Awaiting decision" icon={<Clock3 className="h-4 w-4" />} accent="champagne" />
        <Kpi label="Confirmed" value={String(data?.tally?.CONFIRMED || 0)} hint="Ready for service" icon={<CalendarCheck className="h-4 w-4" />} accent="rose" />
        <Kpi label="Completed" value={String(data?.tally?.COMPLETED || 0)} hint="Fulfilled" icon={<CheckCircle2 className="h-4 w-4" />} accent="emerald" />
        <Kpi label="Cancelled" value={String(data?.tally?.CANCELLED || 0)} hint="Closed bookings" icon={<XCircle className="h-4 w-4" />} accent="plum" />
      </div>

      <div className="flex flex-wrap gap-2.5 rounded-2xl border border-[#e2e8f0] bg-white p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#94a3b8]" />
          <input
            className="w-full rounded-xl border border-[#e2e8f0] py-2 pr-3 pl-9 text-sm"
            placeholder="Search customer or reference…"
            value={q}
            onChange={(event) => setQ(event.target.value)}
          />
        </div>
        <select
          className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          {["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "REJECTED", "NO_SHOW"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <button className="rounded-xl bg-[#0f172a] px-4 py-2 text-xs font-bold text-white" type="button" onClick={() => void load()}>
          Apply
        </button>
        <button
          className="rounded-xl border border-[#e2e8f0] px-4 py-2 text-xs font-bold text-[#334155]"
          type="button"
          onClick={() => {
            setQ("");
            setStatus("");
            setPage(1);
          }}
        >
          Reset
        </button>
      </div>

      {actionOk ? <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#059669]">{actionOk}</p> : null}

      <div className="space-y-2.5">
        {data?.items.length ? (
          data.items.map((item) => (
            <button
              key={item.id}
              type="button"
              className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2e8f0] bg-white p-4 text-left shadow-xs transition hover:border-[#fecdd3]"
              onClick={() => setDetail(item.id)}
            >
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#0f172a]">
                  {item.memberName} · <span className="font-semibold text-[#e11d48]">{item.serviceName}</span>
                </p>
                <p className="mt-0.5 text-xs text-[#64748b]">
                  {item.reference} · {formatWhen(new Date(item.startsAt))}
                  {item.stylistName ? ` · ${item.stylistName}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-black text-[#0f172a]">{formatPaise(item.amountMinor)}</span>
                <GlowStatusPill status={item.status} />
                <GlowStatusPill status={item.paymentStatus} />
              </div>
            </button>
          ))
        ) : (
          <EmptyNote title="No appointments found" body="Member bookings appear here after they reserve a time slot." />
        )}
      </div>

      <Pager page={page} total={data?.total || 0} onPage={setPage} />

      <GlowModal
        open={Boolean(selected)}
        title={confirmComplete ? "Confirm Completion" : "Appointment Details"}
        onClose={() => {
          setDetail(null);
          setConfirmComplete(false);
          setActionError("");
        }}
      >
        {selected ? (
          <div className="space-y-3 text-sm">
            <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-1 text-xs">
              <p className="font-mono text-[#64748b]">Ref: {selected.reference}</p>
              <p className="text-sm font-extrabold text-[#0f172a]">{selected.memberName}</p>
              <p className="font-semibold text-[#334155]">
                {selected.serviceName}
                {selected.stylistName ? ` · ${selected.stylistName}` : ""}
              </p>
              <p className="text-[#64748b]">{formatWhen(new Date(selected.startsAt))}</p>
              <div className="flex gap-2 pt-1">
                <GlowStatusPill status={selected.status} />
                <GlowStatusPill status={selected.paymentStatus} />
              </div>
            </div>
            {confirmComplete ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                Confirm that this service has been delivered. Future appointments cannot be marked completed before their scheduled start time.
              </p>
            ) : (
              <textarea
                className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm"
                placeholder="Reason or note (when rejecting or cancelling)"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            )}
            {actionError ? <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-[#dc2626]">{actionError}</p> : null}
            <div className="flex flex-wrap gap-2">
              {confirmComplete ? (
                <>
                  <button className="rounded-xl bg-[#0f172a] px-4 py-2 text-xs font-bold text-white" type="button" onClick={() => void act(selected.id, "COMPLETED")}>
                    Confirm Completion
                  </button>
                  <button className="rounded-xl border border-[#e2e8f0] px-4 py-2 text-xs font-bold" type="button" onClick={() => { setConfirmComplete(false); setActionError(""); }}>
                    Back
                  </button>
                </>
              ) : (
                <>
                  {selected.status === "PENDING" ? (
                    <button className="rounded-xl bg-[#059669] px-4 py-2 text-xs font-bold text-white" type="button" onClick={() => void act(selected.id, "CONFIRMED")}>
                      Accept
                    </button>
                  ) : null}
                  {selected.status === "PENDING" ? (
                    <button className="rounded-xl bg-[#dc2626] px-4 py-2 text-xs font-bold text-white" type="button" onClick={() => void act(selected.id, "REJECTED")}>
                      Reject
                    </button>
                  ) : null}
                  {selected.status === "CONFIRMED" ? (
                    <button
                      className="rounded-xl bg-[#0f172a] px-4 py-2 text-xs font-bold text-white"
                      type="button"
                      onClick={() => {
                        setActionError("");
                        setConfirmComplete(true);
                      }}
                    >
                      Mark as Completed
                    </button>
                  ) : null}
                  {["PENDING", "CONFIRMED"].includes(selected.status) ? (
                    <button className="rounded-xl border border-[#e2e8f0] px-4 py-2 text-xs font-bold" type="button" onClick={() => void act(selected.id, "CANCELLED")}>
                      Cancel
                    </button>
                  ) : null}
                  {selected.status === "CONFIRMED" ? (
                    <button className="rounded-xl border border-[#e2e8f0] px-4 py-2 text-xs font-bold" type="button" onClick={() => void act(selected.id, "NO_SHOW")}>
                      No-show
                    </button>
                  ) : null}
                </>
              )}
            </div>
          </div>
        ) : null}
      </GlowModal>
    </section>
  );
}

function Customers() {
  const [data, setData] = useState<{ items: { id: string; name: string; total: number; completed: number; last: string | null; next: string | null }[]; total: number } | null>(null);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    void api<{ items: { id: string; name: string; total: number; completed: number; last: string | null; next: string | null }[]; total: number }>(
      `/api/glow/provider/customers?q=${encodeURIComponent(q)}&page=${page}&pageSize=10`,
    ).then(setData);
  }, [page, q]);

  return (
    <section className="space-y-5">
      <GlowPageHeader eyebrow="CLIENT DIRECTORY" title="My Customers" description="Members who have booked beauty or wellness services with your studio." />

      <div className="relative">
        <Search className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-[#94a3b8]" />
        <input
          className="w-full rounded-2xl border border-[#e2e8f0] bg-white py-2.5 pr-4 pl-10 text-sm"
          placeholder="Search customers you have served…"
          value={q}
          onChange={(event) => {
            setQ(event.target.value);
            setPage(1);
          }}
        />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {data?.items.length ? (
          data.items.map((item) => (
            <article key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#fff1f2] text-xs font-black text-[#e11d48]">
                  {item.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-bold text-[#0f172a]">{item.name}</h2>
                  <p className="text-xs text-[#64748b]">
                    {item.total} appointments · {item.completed} completed
                  </p>
                  <p className="text-[11px] text-[#94a3b8]">
                    Last {item.last ? formatWhen(new Date(item.last)) : "—"} · Next {item.next ? formatWhen(new Date(item.next)) : "—"}
                  </p>
                </div>
              </div>
              <Link
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3 py-1.5 text-xs font-bold text-[#e11d48] hover:bg-[#ffe4e6]"
                href={`/salons/messages?with=${item.id}`}
              >
                <MessageSquare className="h-3.5 w-3.5" /> Message
              </Link>
            </article>
          ))
        ) : (
          <div className="col-span-full">
            <EmptyNote title="No customers yet" body="Only members with a booking at your studio appear here." />
          </div>
        )}
      </div>

      <Pager page={page} total={data?.total || 0} onPage={setPage} />
    </section>
  );
}

function Finance() {
  const [data, setData] = useState<{
    summary: { grossMinor: number; refundMinor: number; commissionMinor: number; netMinor: number; settlement: string };
    items: { id: string; reference: string; customer: string; service: string; grossMinor: number; commissionMinor: number; netMinor: number; status: string; settlement: string; createdAt: string }[];
    total: number;
  } | null>(null);
  const [range, setRange] = useState("30D");
  const [page, setPage] = useState(1);

  useEffect(() => {
    void api<NonNullable<typeof data>>(`/api/glow/provider/finance?range=${range}&page=${page}&pageSize=10`).then(setData);
  }, [range, page]);

  return (
    <section className="space-y-5">
      <GlowPageHeader
        eyebrow="FINANCE & COMMISSION (SANDBOX)"
        title="Earnings & Transactions"
        description="Track recorded fee collections, snapshotted platform commission, and net studio share. Live bank payouts remain deferred."
        actions={
          <select
            className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-bold text-[#0f172a]"
            value={range}
            onChange={(event) => setRange(event.target.value)}
          >
            <option value="7D">Last 7 days</option>
            <option value="30D">Last 30 days</option>
            <option value="MONTH">This month</option>
          </select>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Gross Recorded" value={formatPaise(data?.summary.grossMinor || 0)} hint="Verified sandbox payments" icon={<IndianRupee className="h-4 w-4" />} accent="rose" />
        <Kpi label="Refunds" value={formatPaise(data?.summary.refundMinor || 0)} hint="Recorded refunds" icon={<XCircle className="h-4 w-4" />} accent="plum" />
        <Kpi label="Platform Commission" value={formatPaise(data?.summary.commissionMinor || 0)} hint="Purchase-time snapshot" icon={<Sparkles className="h-4 w-4" />} accent="champagne" />
        <Kpi label="Net Recorded Share" value={formatPaise(data?.summary.netMinor || 0)} hint={`Settlement: ${data?.summary.settlement || "DEFERRED"}`} icon={<CheckCircle2 className="h-4 w-4" />} accent="emerald" />
      </div>

      <div className="overflow-x-auto rounded-3xl border border-[#e2e8f0] bg-white shadow-xs">
        <table className="min-w-[760px] w-full text-left text-xs">
          <thead className="bg-[#fff1f2] text-[11px] font-bold uppercase text-[#64748b]">
            <tr>
              <th className="p-3.5">Reference</th>
              <th className="p-3.5">Customer</th>
              <th className="p-3.5">Service</th>
              <th className="p-3.5">Gross</th>
              <th className="p-3.5">Commission</th>
              <th className="p-3.5">Net Share</th>
              <th className="p-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f5f9]">
            {data?.items.map((item) => (
              <tr key={item.id} className="hover:bg-[#f8fafc]">
                <td className="p-3.5 font-mono font-semibold text-[#0f172a]">{item.reference}</td>
                <td className="p-3.5 font-medium text-[#334155]">{item.customer}</td>
                <td className="p-3.5 max-w-[180px] break-words text-[#475569]">{item.service}</td>
                <td className="p-3.5 font-bold">{formatPaise(item.grossMinor)}</td>
                <td className="p-3.5 text-[#64748b]">{formatPaise(item.commissionMinor)}</td>
                <td className="p-3.5 font-extrabold text-[#059669]">{formatPaise(item.netMinor)}</td>
                <td className="p-3.5"><GlowStatusPill status={item.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!data?.items.length ? <EmptyNote title="No transactions in this period" body="Paid Glow Space orders appear in this ledger." /> : null}
      <Pager page={page} total={data?.total || 0} onPage={setPage} />
    </section>
  );
}

function Reviews() {
  const [data, setData] = useState<{
    items: { id: string; rating: number; comment: string; author: string; service: string; reply: string | null; createdAt: string }[];
    average: number | null;
    count: number;
    distribution: Record<string, number>;
    total: number;
  } | null>(null);
  const [rating, setRating] = useState("");
  const [page, setPage] = useState(1);
  const [reply, setReply] = useState("");

  useEffect(() => {
    void api<NonNullable<typeof data>>(`/api/glow/provider/reviews?page=${page}&pageSize=10${rating ? `&rating=${rating}` : ""}`).then(setData);
  }, [page, rating]);

  return (
    <section className="space-y-5">
      <GlowPageHeader
        eyebrow="REPUTATION & FEEDBACK"
        title="Customer Reviews"
        description="Verified ratings and feedback submitted by members after completed appointments."
        actions={
          <select
            className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-bold"
            value={rating}
            onChange={(event) => {
              setRating(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All ratings</option>
            {[5, 4, 3, 2, 1].map((item) => (
              <option key={item} value={item}>
                {item} Star
              </option>
            ))}
          </select>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Kpi label="Total Reviews" value={String(data?.count || 0)} hint="Verified customer reviews" icon={<Users className="h-4 w-4" />} accent="rose" />
        <Kpi label="Average Rating" value={data?.count ? `${data.average} ★` : "—"} hint="Calculated from real ratings" icon={<Star className="h-4 w-4" />} accent="champagne" />
        <Kpi label="5-Star Reviews" value={String(data?.distribution?.["5"] || 0)} hint="Top-rated visits" icon={<Sparkles className="h-4 w-4" />} accent="emerald" />
      </div>

      <div className="space-y-3">
        {data?.items.map((item) => (
          <article key={item.id} className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-extrabold text-[#0f172a]">
                {item.author} · <span className="font-semibold text-[#64748b]">{item.service}</span>
              </p>
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">{item.rating} ★</span>
            </div>
            <p className="mt-2 break-words text-sm text-[#334155]">{item.comment}</p>
            {item.reply ? (
              <div className="mt-3 rounded-xl border border-[#fecdd3] bg-[#fff1f2]/50 px-3.5 py-2.5 text-xs text-[#334155]">
                <strong className="text-[#e11d48]">Studio Reply:</strong> {item.reply}
              </div>
            ) : (
              <form
                className="mt-3 flex gap-2"
                onSubmit={async (event) => {
                  event.preventDefault();
                  await api(`/api/reviews/${item.id}/reply`, { method: "POST", body: JSON.stringify({ reply }) });
                  setReply("");
                  const fresh = await api<NonNullable<typeof data>>(`/api/glow/provider/reviews?page=${page}&pageSize=10`);
                  setData(fresh);
                }}
              >
                <input
                  className="flex-1 rounded-xl border border-[#e2e8f0] px-3 py-2 text-xs"
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  placeholder="Write a professional reply…"
                />
                <button className="rounded-xl bg-[#0f172a] px-4 py-2 text-xs font-bold text-white" type="submit">
                  Reply
                </button>
              </form>
            )}
          </article>
        ))}
      </div>

      {!data?.items.length ? <EmptyNote title="No reviews yet" body="Customers can leave a verified review after their appointment is completed." /> : null}
      <Pager page={page} total={data?.total || 0} onPage={setPage} />
    </section>
  );
}

function Availability({
  salon,
  onChange,
  calendar,
  notice,
  setNotice,
}: {
  salon: NonNullable<Workspace["salon"]>;
  onChange: () => Promise<void>;
  calendar: boolean;
  notice: string;
  setNotice: (value: string) => void;
}) {
  const [date, setDate] = useState("");
  const today = new Date().toISOString().slice(0, 10);
  const days = useMemo(
    () =>
      Array.from({ length: 28 }, (_, index) => {
        const value = new Date();
        value.setDate(value.getDate() + index);
        return value.toISOString().slice(0, 10);
      }),
    [],
  );

  return (
    <section className="space-y-5">
      <GlowPageHeader
        eyebrow="SCHEDULE & HOLIDAYS"
        title={calendar ? "Studio Calendar (Next 28 Days)" : "Availability & Blocked Dates"}
        description="Blocking a date hides it from new member bookings. Existing confirmed appointments stay in place and are flagged as conflicts."
        actions={
          <Link
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f172a] px-4 py-2.5 text-xs font-bold text-white"
            href="/salons/appointments"
          >
            <Calendar className="h-3.5 w-3.5" />
            View Appointments
          </Link>
        }
      />

      {notice ? <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900">{notice}</p> : null}

      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {days.map((day) => {
          const blocked = salon.blockedDates.some((item) => item.date === day);
          const selected = date === day;
          const label = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "2-digit" });
          return (
            <button
              key={day}
              type="button"
              className={`rounded-2xl border px-2 py-3 text-xs font-bold transition ${
                selected
                  ? "border-[#f43f5e] bg-[#f43f5e] text-white"
                  : blocked
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-[#e2e8f0] bg-white text-[#334155] hover:border-[#fecdd3]"
              }`}
              onClick={() => setDate(day)}
            >
              <span className="block">{label}</span>
              <span className="mt-1 block text-[10px] opacity-80">{blocked ? "Blocked" : "Open"}</span>
            </button>
          );
        })}
      </div>

      <form
        className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[#e2e8f0] bg-white p-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!date || date < today) return;
          const result = await api<{ conflicts: { id: string }[] }>("/api/glow/provider/blocked-dates", {
            method: "POST",
            body: JSON.stringify({ date, reason: "Blocked" }),
          });
          setNotice(
            result.conflicts.length
              ? `Date blocked. ${result.conflicts.length} existing appointment(s) were not cancelled.`
              : "Date blocked for new bookings.",
          );
          await onChange();
        }}
      >
        <input type="date" min={today} value={date} onChange={(event) => setDate(event.target.value)} className="w-auto rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        <button className="rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#e11d48]" type="submit">
          Block Date
        </button>
        <button
          className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-bold text-[#334155]"
          type="button"
          onClick={async () => {
            if (!date) return;
            await api("/api/glow/provider/blocked-dates", { method: "DELETE", body: JSON.stringify({ date }) });
            setNotice("Block removed.");
            await onChange();
          }}
        >
          Remove Block
        </button>
      </form>
    </section>
  );
}

function Pager({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / 10));
  return (
    <div className="flex items-center justify-between rounded-2xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-xs font-semibold text-[#475569]">
      <span>
        Page {page} of {pages} · {total} records
      </span>
      <div className="flex gap-2">
        <button type="button" className="rounded-lg border border-[#e2e8f0] px-3 py-1.5 disabled:opacity-50" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        <button type="button" className="rounded-lg border border-[#e2e8f0] px-3 py-1.5 disabled:opacity-50" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
