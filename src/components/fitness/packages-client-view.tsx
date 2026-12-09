"use client";

import { useState, useTransition } from "react";
import QRCode from "qrcode";
import {
  Package as PackageIcon,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  QrCode as QrIcon,
  Copy,
  Check,
  Calendar,
  Layers,
  Sparkles,
  Users,
  Eye,
  Download,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  Archive,
  Clock,
  IndianRupee,
  Edit3,
  Trash2,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatePackageModal, FITNESS_CATEGORIES, type SavedFitnessPackage } from "@/components/fitness/create-package-modal";

interface PackageItem {
  id: string;
  name: string;
  category: string;
  description: string;
  deliveryMode: string;
  meetingLink?: string | null;
  priceMinor: number;
  sessions: number;
  validityDays: number;
  reference: string;
  active: boolean;
  qrEnabled: boolean;
  benefits?: string | null;
  cancellationPolicy: string;
  refundPolicy: string;
  archivedAt?: string | null;
  _count: {
    purchases: number;
  };
}

interface PackagesClientViewProps {
  initialPackages: PackageItem[];
  trainerModes: string[];
}

export function PackagesClientView({ initialPackages, trainerModes }: PackagesClientViewProps) {
  const [packages, setPackages] = useState<PackageItem[]>(initialPackages);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<PackageItem | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewQrPackage, setPreviewQrPackage] = useState<PackageItem | null>(null);
  const [previewQrDataUrl, setPreviewQrDataUrl] = useState<string>("");
  const [isPending, startTransition] = useTransition();
  const push = useToasts((state) => state.push);

  // Compute metrics
  const totalPackages = packages.length;
  const activePackages = packages.filter((p) => p.active && !p.archivedAt).length;
  const inactivePackages = packages.filter((p) => !p.active && !p.archivedAt).length;
  const totalMemberships = packages.reduce((sum, p) => sum + (p._count?.purchases || 0), 0);

  // Filtered packages
  const filteredPackages = packages.filter((p) => {
    if (selectedStatus === "ACTIVE" && (!p.active || p.archivedAt)) return false;
    if (selectedStatus === "INACTIVE" && (p.active || p.archivedAt)) return false;
    if (selectedStatus === "ARCHIVED" && !p.archivedAt) return false;

    if (selectedCategory !== "ALL" && p.category !== selectedCategory) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = p.name.toLowerCase().includes(q);
      const matchRef = p.reference.toLowerCase().includes(q);
      const matchCat = p.category.toLowerCase().includes(q);
      const matchDesc = p.description.toLowerCase().includes(q);
      if (!matchName && !matchRef && !matchCat && !matchDesc) return false;
    }

    return true;
  });

  const handleCopyCode = (p: PackageItem) => {
    navigator.clipboard.writeText(p.reference);
    setCopiedId(p.id);
    setTimeout(() => setCopiedId(null), 2000);
    push(`Package code ${p.reference} copied to clipboard!`, "ok");
  };

  const handleShowQrModal = async (p: PackageItem) => {
    setPreviewQrPackage(p);
    try {
      const url = await QRCode.toDataURL(p.reference, {
        width: 320,
        margin: 2,
        color: { dark: "#0F172A", light: "#FFFFFF" },
      });
      setPreviewQrDataUrl(url);
    } catch (err) {
      console.error(err);
      push("Failed to render QR Code", "err");
    }
  };

  const handleToggleActive = (p: PackageItem) => {
    const nextActive = !p.active;
    startTransition(async () => {
      try {
        await api(`/api/fitness/trainer/packages/${p.id}`, {
          method: "POST",
          body: JSON.stringify({ action: nextActive ? "activate" : "deactivate" }),
        });
        setPackages((prev) =>
          prev.map((item) => (item.id === p.id ? { ...item, active: nextActive } : item))
        );
        push(`Package ${nextActive ? "activated" : "deactivated"} successfully.`, "ok");
      } catch (err: unknown) {
        push((err instanceof Error ? err.message : null) || "Failed to update package status.", "err");
      }
    });
  };

  const handleArchive = (p: PackageItem) => {
    if (!confirm(`Are you sure you want to archive "${p.name}"? Active subscribers will retain their terms.`)) {
      return;
    }
    startTransition(async () => {
      try {
        await api(`/api/fitness/trainer/packages/${p.id}`, {
          method: "POST",
          body: JSON.stringify({ action: "archive" }),
        });
        setPackages((prev) =>
          prev.map((item) =>
            item.id === p.id ? { ...item, active: false, archivedAt: new Date().toISOString() } : item
          )
        );
        push("Package archived.", "ok");
      } catch (err: unknown) {
        push((err instanceof Error ? err.message : null) || "Failed to archive package.", "err");
      }
    });
  };

  const handleDeletePackage = (pack: PackageItem) => {
    startTransition(async () => {
      try {
        await api(`/api/fitness/trainer/packages/${pack.id}`, {
          method: "POST",
          body: JSON.stringify({ action: "delete" }),
        });
        setPackages((prev) => prev.filter((p) => p.id !== pack.id));
        push(`Package "${pack.name}" deleted.`, "ok");
      } catch (err: unknown) {
        push((err instanceof Error ? err.message : null) || "Failed to delete package.", "err");
      }
    });
  };

  const handlePackageSaved = (savedPack: SavedFitnessPackage) => {
    const normalized: PackageItem = {
      ...savedPack,
      _count: savedPack._count ?? { purchases: 0 },
    };
    setPackages((prev) => {
      const idx = prev.findIndex((p) => p.id === normalized.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], ...normalized };
        return next;
      }
      return [normalized, ...prev];
    });
    setEditingPackage(null);
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header with Title and Create Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-1">
            <span>Trainer Studio</span>
            <span>/</span>
            <span className="text-[var(--primary-button)] font-bold">Packages & Plans</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Fitness Packages & Memberships
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Create recurring class passes, unlimited memberships, and personal coaching bundles with scannable QR verification.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] active:scale-95 transition"
        >
          <Plus className="h-4 w-4" />
          Create New Package
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Packages</span>
            <div className="rounded-xl bg-slate-100 p-2 text-slate-700">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{totalPackages}</span>
            <span className="text-xs text-slate-500 font-medium">tiers created</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active Packages</span>
            <div className="rounded-xl bg-rose-50 p-2 text-[var(--primary-button)]">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-[var(--primary-button)]">{activePackages}</span>
            <span className="text-xs text-slate-500 font-medium">available to book</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Inactive / Paused</span>
            <div className="rounded-xl bg-slate-100 p-2 text-slate-500">
              <XCircle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-700">{inactivePackages}</span>
            <span className="text-xs text-slate-500 font-medium">hidden from store</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active Memberships</span>
            <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-600">{totalMemberships}</span>
            <span className="text-xs text-slate-500 font-medium">subscribed members</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs flex flex-col md:flex-row items-center gap-3">
        <div className="relative w-full md:flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by package name, code (PKG-FIT-...), or category..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none focus:ring-1 focus:ring-[var(--primary-button)]"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[var(--primary-button)] focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            {/* Unique list combining predefined + any custom categories in current trainer's packages */}
            {Array.from(
              new Set([
                ...FITNESS_CATEGORIES,
                ...packages.map((p) => p.category).filter(Boolean),
              ])
            ).map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[var(--primary-button)] focus:outline-none"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
      </div>

      {/* Package Cards Grid */}
      {filteredPackages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-[var(--primary-button)] mb-3">
            <PackageIcon className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">No Packages Found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            {packages.length === 0
              ? "You haven't created any membership packages yet. Click 'Create New Package' above to start selling."
              : "No packages match your search filter criteria. Try clearing your filters."}
          </p>
          {packages.length === 0 && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
            >
              <Plus className="h-4 w-4" /> Create Your First Package
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredPackages.map((pack) => {
            const isUnlimited = pack.sessions === 0;
            return (
              <div
                key={pack.id}
                className={`relative flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition hover:shadow-sm ${
                  pack.active && !pack.archivedAt ? "border-slate-200/90" : "border-slate-200/60 bg-slate-50/50"
                }`}
              >
                <div>
                  {/* Top Status & Delivery Badge */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        pack.archivedAt
                          ? "bg-slate-100 text-slate-500"
                          : pack.active
                          ? "bg-rose-50 text-[var(--primary-button)] border border-rose-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          pack.archivedAt ? "bg-slate-400" : pack.active ? "bg-[var(--primary-button)]" : "bg-slate-400"
                        }`}
                      />
                      {pack.archivedAt ? "Archived" : pack.active ? "Active" : "Inactive"}
                    </span>

                    <span className="text-[11px] font-semibold text-slate-500 truncate max-w-[140px]">
                      {pack.deliveryMode}
                    </span>
                  </div>

                  {/* Title & Category */}
                  <h3 className="text-base font-bold text-slate-900 line-clamp-1">{pack.name}</h3>
                  <p className="text-xs font-medium text-[var(--primary-button)] mt-0.5">{pack.category}</p>

                  {/* Description */}
                  <p className="text-xs text-slate-500 line-clamp-2 mt-2 leading-relaxed">
                    {pack.description}
                  </p>

                  {/* Key Metrics Pill Grid */}
                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50/80 p-2.5 text-xs border border-slate-100">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Price</span>
                      <span className="text-sm font-extrabold text-slate-900">
                        {formatPaise(pack.priceMinor)}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Sessions</span>
                      <span className="text-xs font-bold text-slate-800">
                        {isUnlimited ? "Unlimited" : `${pack.sessions} Sessions`}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Validity</span>
                      <span className="text-xs font-semibold text-slate-700">
                        {pack.validityDays} Days
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Subscribers</span>
                      <span className="text-xs font-semibold text-emerald-600">
                        {pack._count?.purchases || 0} Members
                      </span>
                    </div>
                  </div>

                  {/* Code & QR Box */}
                  <div className="mt-4 flex items-center justify-between rounded-xl border border-rose-100 bg-rose-50/40 px-3 py-2">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Package Code
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-800">
                        {pack.reference}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleCopyCode(pack)}
                        title="Copy Package Code"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-800 transition shadow-2xs"
                      >
                        {copiedId === pack.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <button
                        onClick={() => handleShowQrModal(pack)}
                        title="View & Download QR Code"
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-[var(--primary-button)] hover:bg-rose-50 transition border border-rose-200/60 shadow-2xs"
                      >
                        <QrIcon className="h-3.5 w-3.5" />
                        QR
                      </button>
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  {!pack.archivedAt ? (
                    <>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(pack)}
                          disabled={isPending}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                            pack.active
                              ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              : "border-rose-200 bg-rose-50 text-[var(--primary-button)] hover:bg-rose-100"
                          }`}
                        >
                          {pack.active ? (
                            <>
                              <ToggleRight className="h-4 w-4 text-emerald-600" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <ToggleLeft className="h-4 w-4 text-slate-400" />
                              Activate
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingPackage(pack);
                            setIsModalOpen(true);
                          }}
                          disabled={isPending}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                          title="Edit Package"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-slate-500" />
                          Edit
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleArchive(pack)}
                          disabled={isPending}
                          className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition"
                        >
                          Archive
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePackage(pack)}
                          disabled={isPending}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100 transition"
                          title="Delete Package"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-xs text-slate-400 font-medium">Archived on {new Date(pack.archivedAt).toLocaleDateString()}</span>
                      <button
                        type="button"
                        onClick={() => handleDeletePackage(pack)}
                        disabled={isPending}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100 transition"
                        title="Delete Package"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* QR Code Enlarged Preview Modal */}
      {previewQrPackage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl text-center">
            <h3 className="text-base font-bold text-slate-900">{previewQrPackage.name}</h3>
            <p className="text-xs text-[var(--primary-button)] font-semibold mt-0.5">
              {previewQrPackage.category} · {previewQrPackage.deliveryMode}
            </p>

            <div className="mx-auto my-5 flex w-fit items-center justify-center rounded-2xl border border-slate-200 bg-white p-4 shadow-inner">
              {previewQrDataUrl ? (
                <img
                  src={previewQrDataUrl}
                  alt={`QR for ${previewQrPackage.name}`}
                  className="h-48 w-48 object-contain"
                />
              ) : (
                <div className="h-48 w-48 flex items-center justify-center text-xs text-slate-400">
                  Generating QR...
                </div>
              )}
            </div>

            <div className="rounded-xl bg-slate-50 p-2.5 text-center mb-5 border border-slate-100">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Package Attendance Code</span>
              <span className="font-mono text-sm font-black text-slate-900 tracking-wider">
                {previewQrPackage.reference}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={previewQrDataUrl}
                download={`${previewQrPackage.reference}-QR.png`}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary-button)] py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
              >
                <Download className="h-3.5 w-3.5" />
                Download QR Image
              </a>
              <button
                type="button"
                onClick={() => setPreviewQrPackage(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Package Creation & Edit Modal */}
      <CreatePackageModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingPackage(null);
        }}
        onSuccess={handlePackageSaved}
        trainerModes={trainerModes}
        initialPackage={editingPackage}
      />
    </div>
  );
}
