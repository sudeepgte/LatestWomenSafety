"use client";

import { useState, useEffect } from "react";
import QRCode from "qrcode";
import {
  X,
  RefreshCw,
  Copy,
  Check,
  QrCode as QrIcon,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  Video,
} from "lucide-react";
import { useToasts } from "@/components/ui/toast";
import { api } from "@/lib/api-client";

export const FITNESS_CATEGORIES = [
  "Gym Training",
  "Yoga",
  "Pilates",
  "Zumba / Dance Fitness",
  "HIIT",
  "Strength Training",
  "Cardio",
  "CrossFit",
  "Weight Management",
  "Functional Training",
  "Personal Fitness Coaching",
  "General Fitness",
] as const;

export const DELIVERY_MODES = [
  "In-Studio Personal Training",
  "In-Studio Group Classes",
  "Online 1-on-1",
  "Online Group Coaching",
  "Hybrid Coaching",
] as const;

const MEETING_LINK_MODES = new Set<string>([
  "Online 1-on-1",
  "Online Group Coaching",
  "Hybrid Coaching",
]);

export const CUSTOM_CATEGORY_OPTION = "Other / Custom Category";

export interface SavedFitnessPackage {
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
  subscribersCount?: number;
  _count?: {
    purchases: number;
  };
}

interface CreatePackageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (savedPackage: SavedFitnessPackage) => void;
  trainerModes?: string[];
  initialPackage?: {
    id: string;
    name: string;
    category: string;
    description: string;
    sessions: number;
    validityDays: number;
    priceMinor: number;
    deliveryMode: string;
    meetingLink?: string | null;
    reference: string;
    qrEnabled?: boolean;
    benefits?: string | null;
    cancellationPolicy?: string;
    refundPolicy?: string;
  } | null;
}

export function generateRandomPackageCode(): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let randomPart = "";
  for (let i = 0; i < 6; i++) {
    randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `PKG-FIT-${randomPart}`;
}

export function CreatePackageModal({
  isOpen,
  onClose,
  onSuccess,
  trainerModes = [],
  initialPackage = null,
}: CreatePackageModalProps) {
  const push = useToasts((state) => state.push);

  // Form fields matching reference design
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(FITNESS_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState<string>("");
  const [description, setDescription] = useState("");
  const [sessions, setSessions] = useState<number>(10);
  const [validityDays, setValidityDays] = useState<number>(30);
  const [price, setPrice] = useState<string>("1999");
  const [deliveryMode, setDeliveryMode] = useState<string>(DELIVERY_MODES[0]);
  const [meetingLink, setMeetingLink] = useState<string>("");
  const [packageCode, setPackageCode] = useState<string>("");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Initialize or prefill fields on mount / open / initialPackage change
  useEffect(() => {
    if (isOpen) {
      if (initialPackage) {
        setName(initialPackage.name || "");
        setDescription(initialPackage.description || "");
        setSessions(initialPackage.sessions ?? 10);
        setValidityDays(initialPackage.validityDays ?? 30);
        setPrice(((initialPackage.priceMinor || 0) / 100).toString());
        setDeliveryMode(initialPackage.deliveryMode || DELIVERY_MODES[0]);
        setMeetingLink(initialPackage.meetingLink || "");
        setPackageCode(initialPackage.reference || "");
        updateQrCode(initialPackage.reference || "");

        // Determine if category is predefined or custom
        const existingCat = initialPackage.category?.trim() || "";
        const match = (FITNESS_CATEGORIES as readonly string[]).find(
          (c) => c.toLowerCase() === existingCat.toLowerCase()
        );
        if (match) {
          setCategory(match);
          setCustomCategory("");
        } else {
          setCategory(CUSTOM_CATEGORY_OPTION);
          setCustomCategory(existingCat);
        }
      } else {
        setName("");
        setCategory(FITNESS_CATEGORIES[0]);
        setCustomCategory("");
        setDescription("");
        setSessions(10);
        setValidityDays(30);
        setPrice("1999");
        setDeliveryMode(DELIVERY_MODES[0]);
        setMeetingLink("");
        const code = generateRandomPackageCode();
        setPackageCode(code);
        updateQrCode(code);
      }
      setErrors({});
    }
  }, [isOpen, initialPackage]);

  async function updateQrCode(code: string) {
    try {
      const qr = await QRCode.toDataURL(code, {
        margin: 1,
        width: 180,
        color: {
          dark: "#0F172A",
          light: "#FFFFFF",
        },
      });
      setQrDataUrl(qr);
    } catch (err) {
      console.error("Failed to generate QR code", err);
    }
  }

  function handleRegenerateCode() {
    const nextCode = generateRandomPackageCode();
    setPackageCode(nextCode);
    updateQrCode(nextCode);
    push("Generated new package code & QR code.", "ok");
  }

  function handleCopyCode() {
    if (!packageCode) return;
    navigator.clipboard.writeText(packageCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    push("Package code copied to clipboard.", "ok");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;

    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = "Package name is required.";
    if (!price || isNaN(Number(price)) || Number(price) <= 0) {
      nextErrors.price = "Enter a valid positive price.";
    }
    if (sessions < 0) {
      nextErrors.sessions = "Sessions cannot be negative (enter 0 for unlimited).";
    }
    if (!validityDays || validityDays <= 0) {
      nextErrors.validityDays = "Validity days must be greater than 0.";
    }

    const requiresMeetingLink = MEETING_LINK_MODES.has(deliveryMode);
    if (requiresMeetingLink) {
      const trimmedLink = meetingLink.trim();
      if (!trimmedLink) {
        nextErrors.meetingLink = "Meeting link is required for Online and Hybrid training modes.";
      } else {
        try {
          const parsed = new URL(trimmedLink);
          if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            nextErrors.meetingLink = "Enter a valid URL starting with http:// or https://.";
          }
        } catch {
          nextErrors.meetingLink = "Enter a valid URL starting with http:// or https://.";
        }
      }
    }

    // Category resolution & validation
    let resolvedCategory = category;
    if (category === CUSTOM_CATEGORY_OPTION) {
      const trimmedCustom = customCategory.trim();
      if (!trimmedCustom) {
        nextErrors.customCategory = "Custom category name is required.";
      } else if (trimmedCustom.length < 2) {
        nextErrors.customCategory = "Category name must be at least 2 characters.";
      } else if (trimmedCustom.length > 60) {
        nextErrors.customCategory = "Category name cannot exceed 60 characters.";
      } else if (/[<>{}\\]/.test(trimmedCustom)) {
        nextErrors.customCategory = "Category name contains invalid characters.";
      } else {
        // Case-insensitive match against predefined categories:
        const matched = (FITNESS_CATEGORIES as readonly string[]).find(
          (c) => c.toLowerCase() === trimmedCustom.toLowerCase()
        );
        resolvedCategory = matched || trimmedCustom;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setPending(true);

    try {
      const res = await api<SavedFitnessPackage>("/api/fitness/trainer/packages/full", {
        method: "POST",
        body: JSON.stringify({
          id: initialPackage?.id,
          name: name.trim(),
          category: resolvedCategory,
          description: description.trim() || `${name.trim()} - Comprehensive coaching and training package.`,
          deliveryMode,
          meetingLink: requiresMeetingLink ? meetingLink.trim() : null,
          price: price.trim(),
          sessions: Number(sessions),
          validityDays: Number(validityDays),
          reference: packageCode,
          qrEnabled: true,
          cancellationPolicy: initialPackage?.cancellationPolicy || "Standard 24-hour advance cancellation window.",
          refundPolicy: initialPackage?.refundPolicy || "Refunds subject to trainer review before activation.",
          benefits: description.trim(),
        }),
      });

      push(
        initialPackage
          ? "Fitness Package updated successfully!"
          : "Fitness Package created successfully!",
        "ok"
      );
      onSuccess(res);
      onClose();
    } catch (err: unknown) {
      push((err instanceof Error ? err.message : null) || "Failed to save package.", "err");
    } finally {
      setPending(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="relative flex flex-col w-full max-w-2xl max-h-[92vh] rounded-2xl bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200/90 px-6 py-4 bg-slate-50/70">
          <div>
            <h2 className="text-base font-bold text-[var(--navy)]">
              {initialPackage ? "Edit Fitness Membership Package" : "Create Fitness Membership Package"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {initialPackage
                ? "Update terms, pricing, or custom category for this membership package."
                : "Set up a structured pass or membership tier with auto-generated code and scannable QR code."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body / Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {/* Row 1: Package Name & Category */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Package Name <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. 10-Class Yoga Pass / Monthly Gym"
                className={`w-full rounded-xl border p-2.5 text-xs font-medium focus:outline-none focus:ring-1 ${
                  errors.name
                    ? "border-rose-400 focus:ring-rose-400"
                    : "border-slate-200 focus:border-[var(--primary-button)] focus:ring-[var(--primary-button)]"
                }`}
              />
              {errors.name && <p className="mt-1 text-[11px] text-rose-600">{errors.name}</p>}
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Category <span className="text-[var(--primary-button)]">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  if (e.target.value !== CUSTOM_CATEGORY_OPTION) {
                    setErrors((prev) => {
                      const next = { ...prev };
                      delete next.customCategory;
                      return next;
                    });
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-semibold text-slate-700 focus:border-[var(--primary-button)] focus:outline-none"
              >
                {FITNESS_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value={CUSTOM_CATEGORY_OPTION}>
                  Other / Custom Category
                </option>
              </select>
            </div>
          </div>

          {/* Conditional Custom Category Input */}
          {category === CUSTOM_CATEGORY_OPTION && (
            <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-3.5 space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-150">
              <label className="block font-bold text-slate-800">
                Custom Category Name <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="e.g. Calisthenics, Aqua Fitness, Barre"
                className={`w-full rounded-xl border bg-white p-2.5 text-xs font-medium focus:outline-none focus:ring-1 ${
                  errors.customCategory
                    ? "border-rose-400 focus:ring-rose-400"
                    : "border-slate-300 focus:border-[var(--primary-button)] focus:ring-[var(--primary-button)]"
                }`}
              />
              {errors.customCategory ? (
                <p className="text-[11px] font-semibold text-rose-600">{errors.customCategory}</p>
              ) : (
                <p className="text-[11px] text-slate-500">
                  Custom category will be attached to this package and displayed across all client & booking screens.
                </p>
              )}
            </div>
          )}

          {/* Description & Inclusions */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Description / Inclusions
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Access to all studio morning classes, locker access, complimentary towel and assessment."
              className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none focus:ring-1 focus:ring-[var(--primary-button)]"
            />
          </div>

          {/* Row 2: Sessions, Validity, Price */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Total Sessions <span className="text-slate-400 font-normal">(0 = Unlimited)</span>
              </label>
              <input
                type="number"
                min={0}
                value={sessions}
                onChange={(e) => setSessions(parseInt(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
              />
              {errors.sessions && <p className="mt-1 text-[11px] text-rose-600">{errors.sessions}</p>}
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Validity (Days) <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="number"
                min={1}
                value={validityDays}
                onChange={(e) => setValidityDays(parseInt(e.target.value) || 30)}
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
              />
              {errors.validityDays && <p className="mt-1 text-[11px] text-rose-600">{errors.validityDays}</p>}
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Price (₹) <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="number"
                min={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="1999"
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
              />
              {errors.price && <p className="mt-1 text-[11px] text-rose-600">{errors.price}</p>}
            </div>
          </div>

          {/* Training Mode */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Training Mode
            </label>
            <select
              value={deliveryMode}
              onChange={(e) => {
                const nextMode = e.target.value;
                setDeliveryMode(nextMode);
                if (!MEETING_LINK_MODES.has(nextMode)) {
                  setMeetingLink("");
                  setErrors((prev) => {
                    const next = { ...prev };
                    delete next.meetingLink;
                    return next;
                  });
                }
              }}
              className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-semibold text-slate-700 focus:border-[var(--primary-button)] focus:outline-none"
            >
              {DELIVERY_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </select>
          </div>

          {/* Conditional Meeting Link for Online & Hybrid Modes */}
          {MEETING_LINK_MODES.has(deliveryMode) && (
            <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-3.5 space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-150">
              <label className="flex items-center gap-1.5 font-bold text-slate-800">
                <Video className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                Meeting Link <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="url"
                value={meetingLink}
                onChange={(e) => setMeetingLink(e.target.value)}
                placeholder="https://meet.google.com/... or https://zoom.us/j/..."
                className={`w-full rounded-xl border bg-white p-2.5 text-xs font-medium focus:outline-none focus:ring-1 ${
                  errors.meetingLink
                    ? "border-rose-400 focus:ring-rose-400"
                    : "border-slate-300 focus:border-[var(--primary-button)] focus:ring-[var(--primary-button)]"
                }`}
              />
              {errors.meetingLink ? (
                <p className="text-[11px] font-semibold text-rose-600">{errors.meetingLink}</p>
              ) : (
                <p className="text-[11px] text-slate-500">
                  Required for {deliveryMode}. Enrolled members will use this link to join online sessions.
                </p>
              )}
            </div>
          )}

          {/* Reference Design: Package Code & QR Code Box */}
          <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-br from-slate-50/80 to-slate-100/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700 flex items-center gap-1.5">
                <QrIcon className="h-4 w-4 text-[var(--primary-button)]" />
                Auto-Generated Package Code & Attendance QR
              </span>
              <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                Auto-Generated
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 bg-white rounded-xl border border-slate-200 p-4">
              {/* QR Preview Canvas */}
              <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2.5 shrink-0 shadow-xs">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Code for ${packageCode}`}
                    className="h-28 w-28 rounded-lg object-contain"
                  />
                ) : (
                  <div className="h-28 w-28 flex items-center justify-center text-slate-400">
                    <RefreshCw className="h-6 w-6 animate-spin" />
                  </div>
                )}
                <span className="mt-1.5 text-[9px] font-mono text-slate-400">Stable Payload</span>
              </div>

              {/* Code Details & Actions */}
              <div className="space-y-2 flex-1 w-full text-center sm:text-left">
                <div>
                  <p className="text-[11px] text-slate-500">Unique Package Attendance Code</p>
                  <p className="font-mono text-lg font-black tracking-wider text-[var(--navy)]">
                    {packageCode}
                  </p>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  This permanent code and QR are embedded into the package. Members will scan this QR or type the code to mark attendance.
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1 justify-center sm:justify-start">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied!" : "Copy Code"}
                  </button>

                  <button
                    type="button"
                    onClick={handleRegenerateCode}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
                    Generate New
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Modal Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={pending}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-button)] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] active:scale-95 transition disabled:opacity-50"
            >
              {pending ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  Saving Package...
                </>
              ) : (
                "Save & Publish Package"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
