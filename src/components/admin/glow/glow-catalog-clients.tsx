"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Eye,
  Gift,
  Layers,
  Package,
  Percent,
  Scissors,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { AdminPaginationBar, TonePill } from "@/components/admin/admin-ops-shared";
import { GlowAdminHeader, GlowEmptyState, GlowKpiCard } from "@/components/admin/glow/glow-admin-shared";
import { GlowFilterField, GlowFilterToolbar } from "@/components/admin/glow/glow-filter-toolbar";
import type { glowAdminPackagesAndOffers, glowAdminServices } from "@/server/services/glow-admin-service";

type ServicesData = Awaited<ReturnType<typeof glowAdminServices>>;
type PackagesOffersData = Awaited<ReturnType<typeof glowAdminPackagesAndOffers>>;

export function GlowServicesClient({
  data,
  initialFilters,
}: {
  data: ServicesData;
  initialFilters: { q: string; category: string; providerId: string; status: string; mode: string; sort: string };
}) {
  const router = useRouter();
  const [q, setQ] = useState(initialFilters.q);
  const [category, setCategory] = useState(initialFilters.category);
  const [providerId, setProviderId] = useState(initialFilters.providerId);
  const [status, setStatus] = useState(initialFilters.status);
  const [mode, setMode] = useState(initialFilters.mode);
  const [sort, setSort] = useState(initialFilters.sort);
  const [selected, setSelected] = useState<ServicesData["items"][number] | null>(null);

  function applyFilters(overrides?: Partial<typeof initialFilters>) {
    const next = { q, category, providerId, status, mode, sort, ...overrides };
    const qs = new URLSearchParams();
    if (next.q.trim()) qs.set("q", next.q.trim());
    if (next.category && next.category !== "ALL") qs.set("category", next.category);
    if (next.providerId && next.providerId !== "ALL") qs.set("providerId", next.providerId);
    if (next.status && next.status !== "ALL") qs.set("status", next.status);
    if (next.mode && next.mode !== "ALL") qs.set("mode", next.mode);
    if (next.sort && next.sort !== "name_asc") qs.set("sort", next.sort);
    const queryStr = qs.toString();
    router.push(queryStr ? `/admin/glow-services?${queryStr}` : "/admin/glow-services");
  }

  function clearAll() {
    setQ("");
    setCategory("ALL");
    setProviderId("ALL");
    setStatus("ALL");
    setMode("ALL");
    setSort("name_asc");
    router.push("/admin/glow-services");
  }

  return (
    <div className="space-y-6">
      <GlowAdminHeader
        section="Services"
        title="Service Catalogue Oversight"
        description="Inspect published salon and stylist services. Pricing controls remain strictly with providers so historical booking snapshots stay immutable."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <GlowKpiCard label="Total Services" value={data.summary.totalServices} icon={<Scissors className="h-4 w-4" />} accent="rose" />
        <GlowKpiCard label="Active Services" value={data.summary.activeServices} icon={<CheckCircle2 className="h-4 w-4" />} accent="emerald" />
        <GlowKpiCard label="Inactive Services" value={data.summary.inactiveServices} icon={<Clock className="h-4 w-4" />} accent="slate" />
        <GlowKpiCard label="Categories" value={data.summary.categoriesCount} icon={<Layers className="h-4 w-4" />} accent="navy" />
        <GlowKpiCard label="Offering Providers" value={data.summary.providersCount} icon={<Sparkles className="h-4 w-4" />} accent="blue" />
      </div>

      {/* Compact Horizontal Filter Toolbar */}
      <GlowFilterToolbar
        searchValue={q}
        onSearchChange={setQ}
        searchPlaceholder="Service, category, or studio..."
        activeCount={[category !== "ALL", providerId !== "ALL", status !== "ALL", mode !== "ALL", sort !== "name_asc"].filter(Boolean).length}
        onSubmit={() => applyFilters()}
        onReset={clearAll}
        onRefresh={() => router.refresh()}
      >
        <GlowFilterField label="Category" className="md:col-span-2">
          <select
            aria-label="Category filter"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              applyFilters({ category: e.target.value });
            }}
            className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
          >
            <option value="ALL">All Categories</option>
            {data.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </GlowFilterField>
        <GlowFilterField label="Provider" className="md:col-span-2">
          <select
            aria-label="Provider filter"
            value={providerId}
            onChange={(e) => {
              setProviderId(e.target.value);
              applyFilters({ providerId: e.target.value });
            }}
            className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
          >
            <option value="ALL">All Providers</option>
            {data.providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </GlowFilterField>
        <GlowFilterField label="Status" className="md:col-span-2">
          <select
            aria-label="Status filter"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              applyFilters({ status: e.target.value });
            }}
            className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </GlowFilterField>
        <GlowFilterField label="Delivery Mode" className="md:col-span-2">
          <select
            aria-label="Delivery mode filter"
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              applyFilters({ mode: e.target.value });
            }}
            className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
          >
            <option value="ALL">All Modes</option>
            <option value="IN_SALON">In-Salon</option>
            <option value="AT_HOME">At-Home</option>
          </select>
        </GlowFilterField>
        <GlowFilterField label="Sort Order" className="md:col-span-2">
          <select
            aria-label="Sort services"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              applyFilters({ sort: e.target.value });
            }}
            className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
          >
            <option value="name_asc">Name A–Z</option>
            <option value="price_desc">Price High–Low</option>
            <option value="price_asc">Price Low–High</option>
            <option value="duration_desc">Longest Duration</option>
          </select>
        </GlowFilterField>
      </GlowFilterToolbar>

      {data.items.length === 0 ? (
        <GlowEmptyState
          icon={<Scissors className="h-5 w-5" />}
          title="No services match your filters"
          description="Try clearing your search or category filters to view all published Glow Space services."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#f1f5f9] bg-[#f8fafc] text-[11px] font-bold tracking-wider text-[#64748b] uppercase">
                <tr>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Salon / Stylist</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {data.items.map((svc) => (
                  <tr key={svc.id} className="hover:bg-[#f8fafc]/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {svc.imageFileId ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={`/api/files/${svc.imageFileId}`} alt={svc.name} className="h-9 w-9 rounded-lg border border-[#e2e8f0] object-cover" />
                        ) : (
                          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#fecdd3] bg-[#fff1f2] text-[#e11d48]">
                            <Scissors className="h-4 w-4" />
                          </span>
                        )}
                        <div>
                          <p className="font-bold text-[#0f172a]">{svc.name}</p>
                          <p className="max-w-[220px] truncate text-[11px] text-[#64748b]">{svc.description || "Standard service"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0f172a]">{svc.salon.name}</p>
                      <p className="text-[11px] text-[#64748b]">{svc.salon.city}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-0.5 text-[11px] font-semibold text-[#334155]">
                        {svc.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#334155]">{svc.durationMin} min</td>
                    <td className="px-4 py-3 text-[#475569]">{svc.mode.replaceAll("_", " ")}</td>
                    <td className="px-4 py-3 font-black text-[#0f172a]">{formatPaise(svc.priceMinor)}</td>
                    <td className="px-4 py-3">
                      <TonePill label={svc.active ? "Active" : "Inactive"} tone={svc.active ? "success" : "neutral"} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(svc)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0f172a] hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Preview</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AdminPaginationBar
        page={data.page}
        pageSize={data.pageSize}
        total={data.total}
        pageCount={data.pageCount}
        onPageChange={(nextPage) => {
          const qs = new URLSearchParams(window.location.search);
          qs.set("page", String(nextPage));
          router.push(`/admin/glow-services?${qs.toString()}`);
        }}
        onPageSizeChange={(nextSize) => {
          const qs = new URLSearchParams(window.location.search);
          qs.set("pageSize", String(nextSize));
          qs.set("page", "1");
          router.push(`/admin/glow-services?${qs.toString()}`);
        }}
      />

      {selected ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40" role="dialog" aria-modal="true">
          <div className="flex h-full w-full max-w-md flex-col bg-white p-5 shadow-2xl overflow-y-auto">
            <div className="flex items-start justify-between border-b border-[#f1f5f9] pb-3">
              <div>
                <p className="text-[11px] font-bold text-[#e11d48] uppercase">Service Preview</p>
                <h2 className="text-lg font-black text-[#0f172a]">{selected.name}</h2>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg p-1.5 text-[#64748b] hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <DetailRow label="Studio" value={selected.salon.name} />
              <DetailRow label="Category" value={selected.category} />
              <DetailRow label="Duration" value={`${selected.durationMin} minutes`} />
              <DetailRow label="Delivery Mode" value={selected.mode.replaceAll("_", " ")} />
              <DetailRow label="Listed Price" value={formatPaise(selected.priceMinor)} />
              <DetailRow label="Publication Status" value={selected.active ? "Active" : "Inactive"} />
              <div className="rounded-xl border border-[#f1f5f9] bg-[#f8fafc] p-3">
                <p className="font-bold text-[#334155]">Description</p>
                <p className="mt-1 text-[#64748b]">{selected.description || "No additional description provided."}</p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                Pricing changes remain strictly with the provider so existing bookings retain their original snapshotted price.
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function GlowPackagesOffersClient({
  data,
  initialTab = "packages",
}: {
  data: PackagesOffersData;
  initialTab?: "packages" | "offers";
}) {
  const [tab, setTab] = useState<"packages" | "offers">(initialTab);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [selectedPkg, setSelectedPkg] = useState<PackagesOffersData["packages"][number] | null>(null);
  const [selectedOffer, setSelectedOffer] = useState<PackagesOffersData["offers"][number] | null>(null);

  const filteredPackages = data.packages.filter((p) => {
    if (q && !`${p.name} ${p.salon.name} ${p.description}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (status === "ACTIVE" && !p.active) return false;
    if (status === "INACTIVE" && p.active) return false;
    return true;
  });

  const filteredOffers = data.offers.filter((o) => {
    if (q && !`${o.title} ${o.salon.name} ${o.description}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (status === "ACTIVE" && o.effectiveStatus !== "ACTIVE") return false;
    if (status === "EXPIRED" && !o.isExpired) return false;
    if (status === "INACTIVE" && o.active) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <GlowAdminHeader
        section="Packages & Offers"
        title="Packages & Promotional Offers"
        description="Distinct oversight for multi-session salon packages and time-bound promotional discounts."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <GlowKpiCard label="Total Packages" value={data.summary.totalPackages} icon={<Package className="h-4 w-4" />} accent="navy" />
        <GlowKpiCard label="Active Packages" value={data.summary.activePackages} icon={<CheckCircle2 className="h-4 w-4" />} accent="emerald" />
        <GlowKpiCard label="Total Offers" value={data.summary.totalOffers} icon={<Gift className="h-4 w-4" />} accent="rose" />
        <GlowKpiCard label="Active Offers" value={data.summary.activeOffers} icon={<Percent className="h-4 w-4" />} accent="emerald" />
        <GlowKpiCard label="Expired Offers" value={data.summary.expiredOffers} icon={<Clock className="h-4 w-4" />} accent="slate" />
      </div>

      {/* Tabs + Compact Filter Controls */}
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-3.5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 rounded-xl bg-[#f8fafc] p-1">
            <button
              type="button"
              onClick={() => setTab("packages")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                tab === "packages" ? "bg-[#f43f5e] text-white shadow-xs" : "text-[#475569] hover:text-[#0f172a]"
              }`}
            >
              <Package className="h-3.5 w-3.5" />
              <span>Packages ({filteredPackages.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("offers")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                tab === "offers" ? "bg-[#f43f5e] text-white shadow-xs" : "text-[#475569] hover:text-[#0f172a]"
              }`}
            >
              <Tag className="h-3.5 w-3.5" />
              <span>Promotional Offers ({filteredOffers.length})</span>
            </button>
          </div>

          <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-[240px_140px]">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={tab === "packages" ? "Search packages or studios..." : "Search offers or studios..."}
              className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 text-xs text-[#0f172a]"
            />
            <select
              aria-label="Status filter"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active</option>
              {tab === "offers" ? <option value="EXPIRED">Expired</option> : null}
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      {tab === "packages" ? (
        filteredPackages.length === 0 ? (
          <GlowEmptyState
            icon={<Package className="h-5 w-5" />}
            title="No packages found"
            description="Multi-session beauty and wellness packages created by verified salons appear here."
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#f1f5f9] bg-[#f8fafc] text-[11px] font-bold tracking-wider text-[#64748b] uppercase">
                  <tr>
                    <th className="px-4 py-3">Package</th>
                    <th className="px-4 py-3">Provider</th>
                    <th className="px-4 py-3">Included Items</th>
                    <th className="px-4 py-3">Package Price</th>
                    <th className="px-4 py-3">Validity</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {filteredPackages.map((pkg) => (
                    <tr key={pkg.id} className="hover:bg-[#f8fafc]/70">
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#0f172a]">{pkg.name}</p>
                        <p className="max-w-[240px] truncate text-[11px] text-[#64748b]">{pkg.description}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#334155]">{pkg.salon.name}</td>
                      <td className="px-4 py-3 text-[#475569]">{pkg.includedCount} items</td>
                      <td className="px-4 py-3 font-black text-[#0f172a]">{formatPaise(pkg.priceMinor)}</td>
                      <td className="px-4 py-3 text-[#475569]">{pkg.validityDays} days</td>
                      <td className="px-4 py-3">
                        <TonePill label={pkg.active ? "Active" : "Inactive"} tone={pkg.active ? "success" : "neutral"} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedPkg(pkg)}
                          className="rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0f172a] hover:bg-slate-50"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : filteredOffers.length === 0 ? (
        <GlowEmptyState
          icon={<Tag className="h-5 w-5" />}
          title="No promotional offers found"
          description="Seasonal and promo-code discounts published by studios appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#f1f5f9] bg-[#f8fafc] text-[11px] font-bold tracking-wider text-[#64748b] uppercase">
                <tr>
                  <th className="px-4 py-3">Offer Title</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Discount</th>
                  <th className="px-4 py-3">Usage</th>
                  <th className="px-4 py-3">Validity Window</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {filteredOffers.map((offer) => (
                  <tr key={offer.id} className="hover:bg-[#f8fafc]/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#0f172a]">{offer.title}</p>
                      <p className="max-w-[240px] truncate text-[11px] text-[#64748b]">{offer.description}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#334155]">{offer.salon.name}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-black text-[#e11d48]">
                        {offer.discountKind === "FLAT" && offer.discountMinor
                          ? `${formatPaise(offer.discountMinor)} OFF`
                          : `${offer.percentOff}% OFF`}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#334155]">
                      {offer.usedCount}
                      {offer.usageLimit ? ` / ${offer.usageLimit}` : " used"}
                    </td>
                    <td className="px-4 py-3 text-[#475569]">
                      {offer.endsAt ? `Ends ${formatWhen(offer.endsAt)}` : "Ongoing"}
                    </td>
                    <td className="px-4 py-3">
                      <TonePill
                        label={offer.effectiveStatus}
                        tone={offer.effectiveStatus === "ACTIVE" ? "success" : offer.effectiveStatus === "EXPIRED" ? "warning" : "neutral"}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedOffer(offer)}
                        className="rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0f172a] hover:bg-slate-50"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedPkg ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xl space-y-3 text-xs">
            <div className="flex items-start justify-between">
              <h3 className="text-base font-black text-[#0f172a]">{selectedPkg.name}</h3>
              <button type="button" onClick={() => setSelectedPkg(null)} className="rounded-lg p-1 text-[#64748b] hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <DetailRow label="Provider" value={selectedPkg.salon.name} />
            <DetailRow label="Included Items" value={`${selectedPkg.includedCount} services`} />
            <DetailRow label="Package Price" value={formatPaise(selectedPkg.priceMinor)} />
            <DetailRow label="Validity" value={`${selectedPkg.validityDays} days`} />
            <p className="rounded-xl bg-[#f8fafc] p-3 text-[#475569]">{selectedPkg.description}</p>
          </div>
        </div>
      ) : null}

      {selectedOffer ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xl space-y-3 text-xs">
            <div className="flex items-start justify-between">
              <h3 className="text-base font-black text-[#0f172a]">{selectedOffer.title}</h3>
              <button type="button" onClick={() => setSelectedOffer(null)} className="rounded-lg p-1 text-[#64748b] hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <DetailRow label="Provider" value={selectedOffer.salon.name} />
            <DetailRow
              label="Discount"
              value={
                selectedOffer.discountKind === "FLAT" && selectedOffer.discountMinor
                  ? `${formatPaise(selectedOffer.discountMinor)} OFF`
                  : `${selectedOffer.percentOff}% OFF`
              }
            />
            <DetailRow label="Usage" value={`${selectedOffer.usedCount}${selectedOffer.usageLimit ? ` / ${selectedOffer.usageLimit}` : " redemptions"}`} />
            <DetailRow label="Min Order" value={selectedOffer.minOrderMinor ? formatPaise(selectedOffer.minOrderMinor) : "None"} />
            <DetailRow label="Status" value={selectedOffer.effectiveStatus} />
            <p className="rounded-xl bg-[#f8fafc] p-3 text-[#475569]">{selectedOffer.description}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[#f1f5f9] pb-2">
      <span className="font-semibold text-[#64748b]">{label}</span>
      <span className="font-bold text-[#0f172a]">{value}</span>
    </div>
  );
}
