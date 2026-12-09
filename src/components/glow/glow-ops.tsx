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
  Pencil,
  Plus,
  Scissors,
  Search,
  Sparkles,
  Star,
  Tag,
  Trash2,
  UploadCloud,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { GLOW_CATEGORIES, normalizeImageIds } from "@/lib/glow-profile";
import { EmptyNote, Field, GlowModal, GlowPageHeader, GlowStatusPill, Kpi } from "@/components/glow/glow-ui";
import { GlowImageCarousel, GlowMultiImageUploader } from "@/components/glow/glow-image-carousel";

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
      stylistId?: string | null;
      assigneeIds?: unknown;
      imageFileId?: string | null;
      imageFileIds?: unknown;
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
      photoFileId?: string | null;
    }[];
    offers: {
      id: string;
      title: string;
      percentOff: number;
      description: string;
      active: boolean;
      discountKind: string;
      startsAt?: string | Date | null;
      endsAt?: string | Date | null;
      imageFileId?: string | null;
      imageFileIds?: unknown;
    }[];
    packages: {
      id: string;
      name: string;
      description: string;
      priceMinor: number;
      validityDays: number;
      terms?: string;
      active: boolean;
      included: unknown;
      imageFileId?: string | null;
      imageFileIds?: unknown;
    }[];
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
  const [editing, setEditing] = useState<NonNullable<Workspace["salon"]>["services"][number] | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [serviceError, setServiceError] = useState("");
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
            onClick={() => {
              setEditing(null);
              setServiceError("");
              setOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Service
          </button>
        }
      />

      {notice ? <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#059669]">{notice}</p> : null}
      {serviceError ? <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-[#dc2626]">{serviceError}</p> : null}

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
          pageRows.map((item) => {
            const serviceImages = normalizeImageIds(item.imageFileIds, item.imageFileId);
            return (
            <article key={item.id} className="flex flex-col justify-between rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs transition hover:border-[#fecdd3]">
              <div className="space-y-3">
                {serviceImages.length > 0 ? <GlowImageCarousel fileIds={serviceImages} alt={item.name} heightClass="h-40" /> : null}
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
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#f1f5f9] pt-3">
                <button
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    item.active
                      ? "border border-[#e2e8f0] bg-[#f8fafc] text-[#475569] hover:border-rose-200 hover:text-[#e11d48]"
                      : "bg-emerald-50 text-[#059669] hover:bg-emerald-100"
                  }`}
                  type="button"
                  onClick={async () => {
                    setServiceError("");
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
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(item);
                      setServiceError("");
                      setOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-bold text-[#0f172a] transition hover:border-[#fecdd3] hover:text-[#e11d48]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={async () => {
                      if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
                      setDeletingId(item.id);
                      setServiceError("");
                      try {
                        await api(`/api/glow/provider/services/${item.id}`, { method: "DELETE" });
                        setNotice("Service deleted.");
                        await onChange();
                      } catch (err) {
                        setServiceError(err instanceof Error ? err.message : "Could not delete the service.");
                      } finally {
                        setDeletingId(null);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-[#dc2626] transition hover:bg-red-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {deletingId === item.id ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </div>
            </article>
            );
          })
        )}
      </div>

      <Pager page={page} total={rows.length} onPage={setPage} />

      <GlowModal
        open={open}
        title={editing ? "Edit Beauty Service" : "Add Beauty Service"}
        subtitle={editing ? "Update the details, pricing, or duration for this service." : "Publish a new bookable service to your studio menu."}
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
      >
        <ServiceForm
          key={editing?.id || "new"}
          initial={editing}
          stylists={salon.stylists}
          onSaved={async () => {
            setOpen(false);
            setEditing(null);
            setNotice(editing ? "Service updated." : "Service saved.");
            await onChange();
          }}
        />
      </GlowModal>
    </section>
  );
}

function ServiceForm({
  initial,
  stylists,
  onSaved,
}: {
  initial?: NonNullable<Workspace["salon"]>["services"][number] | null;
  stylists: NonNullable<Workspace["salon"]>["stylists"];
  onSaved: () => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [imageIds, setImageIds] = useState<string[]>(() => normalizeImageIds(initial?.imageFileIds, initial?.imageFileId));
  const initialAssignees = Array.isArray(initial?.assigneeIds)
    ? initial.assigneeIds.filter((id): id is string => typeof id === "string")
    : initial?.stylistId
      ? [initial.stylistId]
      : [];
  const normalizedMode = initial?.mode === "AT_HOME" || initial?.mode === "HOME" ? "AT_HOME" : "IN_SALON";
  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setSaving(true);
        setError("");
        try {
          await api("/api/glow/provider/services", {
            method: "POST",
            body: JSON.stringify({
              ...(initial ? { id: initial.id, active: initial.active } : {}),
              name: form.get("name"),
              category: form.get("category"),
              description: form.get("description"),
              durationMin: Number(form.get("durationMin")),
              bufferMin: Number(form.get("bufferMin") || 0),
              price: String(form.get("price")),
              mode: form.get("mode"),
              instructions: String(form.get("instructions") || ""),
              assigneeIds: form.getAll("assignee").map(String),
              imageFileIds: imageIds,
            }),
          });
          await onSaved();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not save the service.");
        } finally {
          setSaving(false);
        }
      }}
    >
      <Field label="Service Name" required hint="Shown to members on your storefront.">
        <input name="name" required defaultValue={initial?.name || ""} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Category" required>
          <select name="category" defaultValue={initial?.category || GLOW_CATEGORIES[0]} className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm">
            {GLOW_CATEGORIES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </Field>
        <Field label="Delivery Mode" required>
          <select name="mode" defaultValue={normalizedMode} className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm">
            <option value="IN_SALON">In-Salon Service</option>
            <option value="AT_HOME">At-Home Service</option>
          </select>
        </Field>
      </div>
      <Field label="Description" required hint="What the appointment includes.">
        <textarea name="description" required defaultValue={initial?.description || ""} className="min-h-20 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Duration (min)" required>
          <input name="durationMin" type="number" min={5} required defaultValue={initial?.durationMin ?? ""} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        </Field>
        <Field label="Buffer (min)">
          <input name="bufferMin" type="number" min={0} defaultValue={initial?.bufferMin ?? 10} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        </Field>
        <Field label="Price (₹)" required>
          <input
            name="price"
            required
            defaultValue={initial ? String(initial.priceMinor / 100) : ""}
            className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm"
            placeholder="999"
          />
        </Field>
      </div>
      <Field label="Customer Instructions" hint="Optional preparation notes.">
        <textarea name="instructions" defaultValue={initial?.instructions || ""} className="min-h-16 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
      </Field>
      <GlowMultiImageUploader value={imageIds} onChange={setImageIds} label="Service Photos (Upload multiple images)" />
      {stylists.filter((item) => item.active).length > 0 ? (
        <div className="space-y-1.5 rounded-2xl border border-[#f1f5f9] bg-[#f8fafc] p-3">
          <p className="text-xs font-bold text-[#0f172a]">Assign Active Stylists</p>
          {stylists
            .filter((item) => item.active)
            .map((stylist) => (
              <label key={stylist.id} className="flex items-center gap-2 text-xs font-medium text-[#334155]">
                <input
                  type="checkbox"
                  name="assignee"
                  value={stylist.id}
                  defaultChecked={initialAssignees.includes(stylist.id)}
                  className="h-4 w-4 accent-[#f43f5e]"
                />
                {stylist.name}
              </label>
            ))}
        </div>
      ) : null}
      {error ? <p className="text-xs font-medium text-[#dc2626]">{error}</p> : null}
      <button disabled={saving} className="w-full rounded-xl bg-[#f43f5e] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#e11d48] disabled:opacity-60" type="submit">
        {saving ? "Saving…" : initial ? "Update Service" : "Save Service"}
      </button>
    </form>
  );
}

function dateInputValue(value: string | Date | null | undefined) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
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
  const [editingPackage, setEditingPackage] = useState<NonNullable<Workspace["salon"]>["packages"][number] | null>(null);
  const [editingOffer, setEditingOffer] = useState<NonNullable<Workspace["salon"]>["offers"][number] | null>(null);
  const [deletingPackageId, setDeletingPackageId] = useState<string | null>(null);
  const [deletingOfferId, setDeletingOfferId] = useState<string | null>(null);
  const [modalError, setModalError] = useState("");
  const [createPkgImages, setCreatePkgImages] = useState<string[]>([]);
  const [createOfferImages, setCreateOfferImages] = useState<string[]>([]);
  const [editPkgImages, setEditPkgImages] = useState<string[]>([]);
  const [editOfferImages, setEditOfferImages] = useState<string[]>([]);

  return (
    <section className="space-y-5">
      <GlowPageHeader
        eyebrow="PACKAGES & PROMOTIONS"
        title="Packages & Promotional Offers"
        description="Bundle multiple beauty sessions into packages or launch limited-time percentage discounts."
      />

      {notice ? <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#059669]">{notice}</p> : null}
      {error ? <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-[#dc2626]">{error}</p> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Create Package */}
        <form
          className="space-y-3 rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs"
          onSubmit={async (event) => {
            event.preventDefault();
            const formEl = event.currentTarget;
            const form = new FormData(formEl);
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
                  imageFileIds: createPkgImages,
                }),
              });
              setNotice("Package saved. Existing purchases keep their original terms.");
              setCreatePkgImages([]);
              await onChange();
              formEl.reset();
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
            <div className="relative">
              <input
                name="validityDays"
                type="number"
                min={1}
                defaultValue={90}
                placeholder="Validity (days)"
                className="has-right-icon w-full rounded-xl border border-[#e2e8f0] py-2 pr-14 pl-3 text-sm"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-bold text-[#64748b]">
                days
              </span>
            </div>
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
          <GlowMultiImageUploader value={createPkgImages} onChange={setCreatePkgImages} label="Package Photos (Upload multiple images)" />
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
            const formEl = event.currentTarget;
            const form = new FormData(formEl);
            setError("");
            try {
              await api("/api/glow/provider/offers", {
                method: "POST",
                body: JSON.stringify({
                  title: form.get("title"),
                  description: String(form.get("description") || ""),
                  percentOff: Number(form.get("percentOff")),
                  discountKind: "PERCENT",
                  startsAt: form.get("startsAt") ? new Date(String(form.get("startsAt"))).toISOString() : null,
                  endsAt: form.get("endsAt") ? new Date(String(form.get("endsAt"))).toISOString() : null,
                  imageFileIds: createOfferImages,
                }),
              });
              setNotice("Offer saved. The server calculates the discount at booking time.");
              setCreateOfferImages([]);
              await onChange();
              formEl.reset();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Offer could not be saved.");
            }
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
          <GlowMultiImageUploader value={createOfferImages} onChange={setCreateOfferImages} label="Offer Photos (Upload multiple images)" />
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
            salon.packages.map((item) => {
              const pkgImages = normalizeImageIds(item.imageFileIds, item.imageFileId);
              return (
              <article key={item.id} className="space-y-3 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
                {pkgImages.length > 0 ? <GlowImageCarousel fileIds={pkgImages} alt={item.name} heightClass="h-36" /> : null}
                <div>
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-bold text-[#0f172a]">{item.name}</h4>
                  <GlowStatusPill status={item.active ? "ACTIVE" : "INACTIVE"} />
                </div>
                <p className="mt-1 text-xs font-bold text-[#e11d48]">
                  {formatPaise(item.priceMinor)} · {item.validityDays} days validity
                </p>
                <p className="mt-1 break-words text-xs text-[#64748b]">{item.description}</p>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#f1f5f9] pt-3">
                  <button
                    type="button"
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      item.active
                        ? "border border-[#e2e8f0] bg-[#f8fafc] text-[#475569] hover:border-rose-200 hover:text-[#e11d48]"
                        : "bg-emerald-50 text-[#059669] hover:bg-emerald-100"
                    }`}
                    onClick={async () => {
                      setError("");
                      try {
                        await api(`/api/glow/provider/packages/${item.id}/active`, {
                          method: "POST",
                          body: JSON.stringify({ active: !item.active }),
                        });
                        setNotice(item.active ? "Package deactivated and hidden from users." : "Package activated and visible to users.");
                        await onChange();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Could not update package status.");
                      }
                    }}
                  >
                    {item.active ? "Deactivate" : "Activate"}
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setModalError("");
                        setEditPkgImages(normalizeImageIds(item.imageFileIds, item.imageFileId));
                        setEditingPackage(item);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-bold text-[#0f172a] transition hover:border-[#fecdd3] hover:text-[#e11d48]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={deletingPackageId === item.id}
                      onClick={async () => {
                        if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
                        setDeletingPackageId(item.id);
                        setError("");
                        try {
                          await api(`/api/glow/provider/packages/${item.id}`, { method: "DELETE" });
                          setNotice("Package deleted.");
                          await onChange();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Could not delete package.");
                        } finally {
                          setDeletingPackageId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-[#dc2626] transition hover:bg-red-100 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {deletingPackageId === item.id ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                </div>
              </article>
              );
            })
          )}
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-black tracking-wider text-[#64748b] uppercase">Promotional Offers ({salon.offers.length})</h3>
          {salon.offers.length === 0 ? (
            <EmptyNote title="No offers yet" body="Create a promotional offer above." />
          ) : (
            salon.offers.map((offer) => {
              const offerImages = normalizeImageIds(offer.imageFileIds, offer.imageFileId);
              return (
              <article key={offer.id} className="space-y-3 rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/50 p-4">
                {offerImages.length > 0 ? <GlowImageCarousel fileIds={offerImages} alt={offer.title} heightClass="h-36" /> : null}
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-[#0f172a]">{offer.title}</h4>
                    <p className="text-xs text-[#64748b]">{offer.description || "Studio promotion"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#f43f5e] px-2.5 py-1 text-xs font-bold text-white">{offer.percentOff}% OFF</span>
                    <GlowStatusPill status={offer.active ? "ACTIVE" : "INACTIVE"} />
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#fecdd3]/60 pt-3">
                  <button
                    type="button"
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      offer.active
                        ? "border border-[#e2e8f0] bg-white text-[#475569] hover:border-rose-200 hover:text-[#e11d48]"
                        : "bg-emerald-50 text-[#059669] hover:bg-emerald-100"
                    }`}
                    onClick={async () => {
                      setError("");
                      try {
                        await api(`/api/glow/provider/offers/${offer.id}/active`, {
                          method: "POST",
                          body: JSON.stringify({ active: !offer.active }),
                        });
                        setNotice(offer.active ? "Offer deactivated and hidden from users." : "Offer activated and visible to users.");
                        await onChange();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Could not update offer status.");
                      }
                    }}
                  >
                    {offer.active ? "Deactivate" : "Activate"}
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setModalError("");
                        setEditOfferImages(normalizeImageIds(offer.imageFileIds, offer.imageFileId));
                        setEditingOffer(offer);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-bold text-[#0f172a] transition hover:border-[#fecdd3] hover:text-[#e11d48]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={deletingOfferId === offer.id}
                      onClick={async () => {
                        if (!window.confirm(`Delete "${offer.title}"? This cannot be undone.`)) return;
                        setDeletingOfferId(offer.id);
                        setError("");
                        try {
                          await api(`/api/glow/provider/offers/${offer.id}`, { method: "DELETE" });
                          setNotice("Offer deleted.");
                          await onChange();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Could not delete offer.");
                        } finally {
                          setDeletingOfferId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-[#dc2626] transition hover:bg-red-100 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {deletingOfferId === offer.id ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                </div>
              </article>
              );
            })
          )}
        </div>
      </div>

      {/* Edit Package Modal */}
      <GlowModal
        open={Boolean(editingPackage)}
        title="Edit Beauty Package"
        subtitle="Update package details, validity, or pricing. Existing purchases retain their original terms."
        onClose={() => setEditingPackage(null)}
      >
        {editingPackage ? (
          <form
            key={editingPackage.id}
            className="space-y-3"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const serviceId = String(form.get("serviceId") || "");
              setModalError("");
              try {
                await api("/api/glow/provider/packages", {
                  method: "POST",
                  body: JSON.stringify({
                    id: editingPackage.id,
                    active: editingPackage.active,
                    name: form.get("name"),
                    description: form.get("description"),
                    price: String(form.get("price")),
                    validityDays: Number(form.get("validityDays")),
                    terms: String(form.get("terms") || ""),
                    included: [{ serviceId, quantity: Number(form.get("quantity") || 1) }],
                    imageFileIds: editPkgImages,
                  }),
                });
                setEditingPackage(null);
                setNotice("Package updated.");
                await onChange();
              } catch (err) {
                setModalError(err instanceof Error ? err.message : "Package could not be updated.");
              }
            }}
          >
            {(() => {
              const firstIncluded = Array.isArray(editingPackage.included) && editingPackage.included[0] && typeof editingPackage.included[0] === "object"
                ? (editingPackage.included[0] as { serviceId?: string; quantity?: number })
                : undefined;
              return (
                <>
                  <Field label="Package Name" required>
                    <input name="name" required defaultValue={editingPackage.name} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
                  </Field>
                  <Field label="Description" required>
                    <textarea name="description" required defaultValue={editingPackage.description} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Price (₹)" required>
                      <input name="price" required defaultValue={String(editingPackage.priceMinor / 100)} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
                    </Field>
                    <Field label="Validity (days)" required>
                      <input name="validityDays" type="number" min={1} defaultValue={editingPackage.validityDays} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
                    </Field>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
                    <Field label="Included Service" required>
                      <select name="serviceId" defaultValue={firstIncluded?.serviceId || ""} className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm">
                        {salon.services
                          .filter((item) => item.active)
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                      </select>
                    </Field>
                    <Field label="Sessions" required>
                      <input name="quantity" type="number" min={1} defaultValue={firstIncluded?.quantity ?? 1} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
                    </Field>
                  </div>
                  <Field label="Redemption Terms">
                    <textarea name="terms" defaultValue={editingPackage.terms || ""} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
                  </Field>
                  <GlowMultiImageUploader value={editPkgImages} onChange={setEditPkgImages} label="Package Photos (Upload multiple images)" />
                </>
              );
            })()}
            {modalError ? <p className="text-xs font-medium text-[#dc2626]">{modalError}</p> : null}
            <button className="w-full rounded-xl bg-[#0f172a] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800" type="submit">
              Update Package
            </button>
          </form>
        ) : null}
      </GlowModal>

      {/* Edit Offer Modal */}
      <GlowModal
        open={Boolean(editingOffer)}
        title="Edit Promotional Offer"
        subtitle="Update offer title, percentage discount, or validity dates."
        onClose={() => setEditingOffer(null)}
      >
        {editingOffer ? (
          <form
            key={editingOffer.id}
            className="space-y-3"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              setModalError("");
              try {
                await api("/api/glow/provider/offers", {
                  method: "POST",
                  body: JSON.stringify({
                    id: editingOffer.id,
                    active: editingOffer.active,
                    title: form.get("title"),
                    description: String(form.get("description") || ""),
                    percentOff: Number(form.get("percentOff")),
                    discountKind: "PERCENT",
                    startsAt: form.get("startsAt") ? new Date(String(form.get("startsAt"))).toISOString() : null,
                    endsAt: form.get("endsAt") ? new Date(String(form.get("endsAt"))).toISOString() : null,
                    imageFileIds: editOfferImages,
                  }),
                });
                setEditingOffer(null);
                setNotice("Offer updated.");
                await onChange();
              } catch (err) {
                setModalError(err instanceof Error ? err.message : "Offer could not be updated.");
              }
            }}
          >
            <Field label="Offer Title" required>
              <input name="title" required defaultValue={editingOffer.title} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
            </Field>
            <Field label="Description">
              <textarea name="description" defaultValue={editingOffer.description || ""} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
            </Field>
            <Field label="Percent Off (1–80)" required>
              <input name="percentOff" type="number" min={1} max={80} required defaultValue={editingOffer.percentOff} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Starts At">
                <input name="startsAt" type="date" defaultValue={dateInputValue(editingOffer.startsAt)} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
              </Field>
              <Field label="Ends At">
                <input name="endsAt" type="date" defaultValue={dateInputValue(editingOffer.endsAt)} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
              </Field>
            </div>
            <GlowMultiImageUploader value={editOfferImages} onChange={setEditOfferImages} label="Offer Photos (Upload multiple images)" />
            {modalError ? <p className="text-xs font-medium text-[#dc2626]">{modalError}</p> : null}
            <button className="w-full rounded-xl bg-[#f43f5e] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#e11d48]" type="submit">
              Update Offer
            </button>
          </form>
        ) : null}
      </GlowModal>
    </section>
  );
}

async function uploadGlowPhoto(file: File): Promise<string> {
  const form = new FormData();
  form.set("file", file);
  form.set("purpose", "glow_media");
  form.set("visibility", "PUBLIC");
  const saved = await api<{ id: string }>("/api/uploads", { method: "POST", body: form });
  return saved.id;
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
  const [photoFileId, setPhotoFileId] = useState<string>("");
  const [photoUploading, setPhotoUploading] = useState(false);
  const [staffError, setStaffError] = useState("");
  const [editingStylist, setEditingStylist] = useState<NonNullable<Workspace["salon"]>["stylists"][number] | null>(null);
  const [editPhotoFileId, setEditPhotoFileId] = useState<string>("");
  const [editPhotoUploading, setEditPhotoUploading] = useState(false);
  const [editError, setEditError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});

  return (
    <section className="space-y-5">
      <GlowPageHeader
        eyebrow="SALON TEAM"
        title="Staff & Stylists Directory"
        description="Manage stylists assigned to this studio. Separate staff sign-in is not enabled."
      />

      {notice ? <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#059669]">{notice}</p> : null}
      {staffError ? <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-[#dc2626]">{staffError}</p> : null}

      <form
        className="grid gap-3 rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs md:grid-cols-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const formEl = event.currentTarget;
          const form = new FormData(formEl);
          setStaffError("");
          try {
            await api("/api/glow/provider/stylists", {
              method: "POST",
              body: JSON.stringify({
                name: form.get("name"),
                specialization: form.get("specialization"),
                experienceYears: Number(form.get("experienceYears")),
                bio: form.get("bio"),
                designation: form.get("designation"),
                phone: form.get("phone"),
                ...(photoFileId ? { photoFileId } : {}),
              }),
            });
            setNotice("Stylist saved.");
            setPhotoFileId("");
            await onChange();
            formEl.reset();
          } catch (err) {
            setStaffError(err instanceof Error ? err.message : "Could not save stylist.");
          }
        }}
      >
        <input name="name" required placeholder="Full name" className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        <input name="designation" placeholder="Designation (e.g. Senior Stylist)" className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        <input name="specialization" required placeholder="Specialization (e.g. Bridal Makeup)" className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        <input name="experienceYears" type="number" min={0} required placeholder="Experience (years)" className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        <input name="phone" placeholder="Phone number" className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-[#fecdd3] bg-[#fffbf8] px-3 py-2">
          {photoFileId ? (
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-[#e2e8f0]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/files/${photoFileId}`} alt="Staff preview" className="h-full w-full object-cover" />
              <button
                type="button"
                aria-label="Remove selected photo"
                onClick={() => setPhotoFileId("")}
                className="absolute -top-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-black/75 text-white"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          ) : (
            <UploadCloud className="h-5 w-5 shrink-0 text-[#e11d48]" />
          )}
          <label className="flex flex-1 cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-[#0f172a]">
            <span>{photoUploading ? "Uploading…" : photoFileId ? "Photo added (click to change)" : "Add Staff Photo"}</span>
            <span className="rounded-lg bg-[#fff1f2] px-2.5 py-1 text-[11px] font-bold text-[#e11d48]">Browse</span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setPhotoUploading(true);
                setStaffError("");
                try {
                  const id = await uploadGlowPhoto(file);
                  setPhotoFileId(id);
                } catch (err) {
                  setStaffError(err instanceof Error ? err.message : "Could not upload photo.");
                } finally {
                  setPhotoUploading(false);
                }
              }}
            />
          </label>
        </div>
        <textarea name="bio" required placeholder="Short biography" className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm md:col-span-2" />
        <button disabled={photoUploading} className="rounded-xl bg-[#f43f5e] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#e11d48] disabled:opacity-60 md:w-max" type="submit">
          Add Staff Member
        </button>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        {salon.stylists.map((stylist) => (
          <article key={stylist.id} className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[#fff1f2] text-sm font-black text-[#e11d48]">
                  {stylist.photoFileId && !failedPhotos[stylist.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/files/${stylist.photoFileId}`}
                      alt={stylist.name}
                      onError={() => setFailedPhotos((prev) => ({ ...prev, [stylist.id]: true }))}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    stylist.name.slice(0, 1).toUpperCase()
                  )}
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
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#f1f5f9] pt-3">
              <button
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  stylist.active
                    ? "border border-[#e2e8f0] bg-[#f8fafc] text-[#475569] hover:border-rose-200 hover:text-[#e11d48]"
                    : "bg-emerald-50 text-[#059669] hover:bg-emerald-100"
                }`}
                type="button"
                onClick={async () => {
                  setStaffError("");
                  try {
                    await api(`/api/glow/provider/stylists/${stylist.id}/active`, {
                      method: "POST",
                      body: JSON.stringify({ active: !stylist.active }),
                    });
                    setNotice(stylist.active ? "Stylist deactivated." : "Stylist activated.");
                    await onChange();
                  } catch (err) {
                    setStaffError(err instanceof Error ? err.message : "Could not update stylist status.");
                  }
                }}
              >
                {stylist.active ? "Deactivate" : "Activate"}
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditError("");
                    setEditPhotoFileId(stylist.photoFileId || "");
                    setEditingStylist(stylist);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-bold text-[#0f172a] transition hover:border-[#fecdd3] hover:text-[#e11d48]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  disabled={deletingId === stylist.id}
                  onClick={async () => {
                    if (!window.confirm(`Delete "${stylist.name}"? This cannot be undone.`)) return;
                    setDeletingId(stylist.id);
                    setStaffError("");
                    try {
                      await api(`/api/glow/provider/stylists/${stylist.id}`, { method: "DELETE" });
                      setNotice("Stylist deleted.");
                      await onChange();
                    } catch (err) {
                      setStaffError(err instanceof Error ? err.message : "Could not delete stylist.");
                    } finally {
                      setDeletingId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-[#dc2626] transition hover:bg-red-100 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deletingId === stylist.id ? "Deleting…" : "Delete"}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Edit Staff Modal */}
      <GlowModal
        open={Boolean(editingStylist)}
        title="Edit Staff Member"
        subtitle="Update stylist details, specialization, or photo."
        onClose={() => setEditingStylist(null)}
      >
        {editingStylist ? (
          <form
            key={editingStylist.id}
            className="space-y-3"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              setEditError("");
              try {
                await api("/api/glow/provider/stylists", {
                  method: "POST",
                  body: JSON.stringify({
                    id: editingStylist.id,
                    active: editingStylist.active,
                    name: form.get("name"),
                    designation: form.get("designation"),
                    specialization: form.get("specialization"),
                    experienceYears: Number(form.get("experienceYears")),
                    phone: form.get("phone"),
                    bio: form.get("bio"),
                    photoFileId: editPhotoFileId || "",
                  }),
                });
                setEditingStylist(null);
                setNotice("Stylist updated.");
                await onChange();
              } catch (err) {
                setEditError(err instanceof Error ? err.message : "Could not update stylist.");
              }
            }}
          >
            <div className="flex items-center gap-3 rounded-2xl border border-[#fecdd3] bg-[#fffbf8] p-3">
              <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[#fff1f2] text-base font-black text-[#e11d48]">
                {editPhotoFileId ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/files/${editPhotoFileId}`} alt={editingStylist.name} className="h-full w-full object-cover" />
                ) : (
                  editingStylist.name.slice(0, 1).toUpperCase()
                )}
              </div>
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-xl border border-[#fecdd3] bg-white px-3 py-1.5 text-xs font-bold text-[#e11d48] hover:bg-[#fff1f2]">
                  {editPhotoUploading ? "Uploading…" : editPhotoFileId ? "Change Photo" : "Upload Photo"}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      setEditPhotoUploading(true);
                      setEditError("");
                      try {
                        const id = await uploadGlowPhoto(file);
                        setEditPhotoFileId(id);
                      } catch (err) {
                        setEditError(err instanceof Error ? err.message : "Could not upload photo.");
                      } finally {
                        setEditPhotoUploading(false);
                      }
                    }}
                  />
                </label>
                {editPhotoFileId ? (
                  <button
                    type="button"
                    onClick={() => setEditPhotoFileId("")}
                    className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-bold text-[#64748b] hover:text-[#dc2626]"
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </div>
            <Field label="Full Name" required>
              <input name="name" required defaultValue={editingStylist.name} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Designation">
                <input name="designation" defaultValue={editingStylist.designation || ""} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
              </Field>
              <Field label="Specialization" required>
                <input name="specialization" required defaultValue={editingStylist.specialization} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Experience (years)" required>
                <input name="experienceYears" type="number" min={0} required defaultValue={editingStylist.experienceYears} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
              </Field>
              <Field label="Phone">
                <input name="phone" defaultValue={editingStylist.phone || ""} className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
              </Field>
            </div>
            <Field label="Short Biography" required>
              <textarea name="bio" required defaultValue={editingStylist.bio} className="min-h-20 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
            </Field>
            {editError ? <p className="text-xs font-medium text-[#dc2626]">{editError}</p> : null}
            <button disabled={editPhotoUploading} className="w-full rounded-xl bg-[#f43f5e] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#e11d48] disabled:opacity-60" type="submit">
              Update Staff Member
            </button>
          </form>
        ) : null}
      </GlowModal>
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
