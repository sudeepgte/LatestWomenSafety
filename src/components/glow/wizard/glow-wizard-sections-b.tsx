"use client";

import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  ImagePlus,
  Landmark,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import {
  GLOW_SECTIONS,
  assessGlowProfile,
  maskAccountNumber,
  type GlowProfileData,
  type GlowSectionId,
} from "@/lib/glow-profile";
import { Field } from "@/components/glow/glow-ui";
import type { SectionProps } from "@/components/glow/wizard/glow-wizard-sections-a";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function toTime(minute: number) {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function HoursSection({ profile, errors, patch, getLatest }: SectionProps) {
  const [copiedDay, setCopiedDay] = useState<number | null>(null);

  function updateShift(dayIndex: number, shiftIndex: number, key: "open" | "close", value: string) {
    const [h, m] = value.split(":").map(Number);
    const minute = (h || 0) * 60 + (m || 0);
    const current = getLatest();
    const days = current.hours.days.map((row, idx) =>
      idx === dayIndex
        ? { ...row, shifts: row.shifts.map((shift, sIdx) => (sIdx === shiftIndex ? { ...shift, [key]: minute } : shift)) }
        : row,
    );
    patch({ ...current, hours: { ...current.hours, days } });
  }

  function copyToOpenDays(sourceIdx: number) {
    const current = getLatest();
    const source = current.hours.days[sourceIdx];
    if (!source || !source.shifts.length) return;
    const days = current.hours.days.map((row, idx) =>
      idx === sourceIdx || !row.enabled ? row : { ...row, shifts: source.shifts.map((s) => ({ ...s })) },
    );
    patch({ ...current, hours: { ...current.hours, days } });
    setCopiedDay(sourceIdx);
    setTimeout(() => setCopiedDay(null), 2000);
  }

  const openDaysCount = profile.hours.days.filter((d) => d.enabled).length;

  return (
    <div id="glow-hours" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3 text-xs">
        <span className="flex items-center gap-2 font-bold text-[#0f172a]">
          <Calendar className="h-4 w-4 text-[#f43f5e]" />
          Weekly Availability: {openDaysCount} of 7 days open
        </span>
        <span className="text-[#64748b]">
          Slot interval: <strong>{profile.hours.interval} min</strong> · Buffer: <strong>{profile.hours.buffer} min</strong>
        </span>
      </div>

      {/* Compact Weekly Schedule */}
      <div className="divide-y divide-[#f1f5f9] rounded-2xl border border-[#e2e8f0] bg-white">
        {profile.hours.days.map((day, dayIndex) => (
          <div key={day.day} className={`p-4 transition ${day.enabled ? "bg-white" : "bg-[#f8fafc]/70"}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={day.enabled}
                  onChange={(e) => {
                    const current = getLatest();
                    const days = current.hours.days.map((row, idx) =>
                      idx === dayIndex
                        ? {
                            ...row,
                            enabled: e.target.checked,
                            shifts: e.target.checked && row.shifts.length === 0 ? [{ open: 10 * 60, close: 19 * 60 }] : row.shifts,
                          }
                        : row,
                    );
                    patch({ ...current, hours: { ...current.hours, days } });
                  }}
                  className="h-4 w-4 accent-[#f43f5e]"
                />
                <span className="w-24 text-sm font-extrabold text-[#0f172a]">{DAY_NAMES[day.day]}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    day.enabled ? "bg-emerald-50 text-[#059669]" : "bg-slate-200/70 text-[#64748b]"
                  }`}
                >
                  {day.enabled ? "Open" : "Closed"}
                </span>
              </label>

              {day.enabled ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyToOpenDays(dayIndex)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:border-[#fecdd3] hover:text-[#e11d48]"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedDay === dayIndex ? "Copied!" : "Copy to open days"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const current = getLatest();
                      const days = current.hours.days.map((row, idx) =>
                        idx === dayIndex ? { ...row, shifts: [...row.shifts, { open: 10 * 60, close: 13 * 60 }] } : row,
                      );
                      patch({ ...current, hours: { ...current.hours, days } });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#fecdd3] bg-[#fff1f2] px-2.5 py-1 text-[11px] font-bold text-[#e11d48]"
                  >
                    <Plus className="h-3 w-3" /> Add Shift
                  </button>
                </div>
              ) : null}
            </div>

            {day.enabled ? (
              <div className="mt-3 space-y-2 sm:pl-7">
                {day.shifts.map((shift, shiftIndex) => (
                  <div key={shiftIndex} className="flex flex-wrap items-center gap-2">
                    <span className="w-14 text-[11px] font-bold text-[#64748b]">Shift {shiftIndex + 1}</span>
                    <input
                      type="time"
                      aria-label={`${DAY_NAMES[day.day]} shift ${shiftIndex + 1} open`}
                      value={toTime(shift.open)}
                      onChange={(e) => updateShift(dayIndex, shiftIndex, "open", e.target.value)}
                      className="w-36 rounded-xl border border-[#e2e8f0] px-2.5 py-1.5 text-xs font-semibold"
                    />
                    <span className="text-xs text-[#94a3b8]">to</span>
                    <input
                      type="time"
                      aria-label={`${DAY_NAMES[day.day]} shift ${shiftIndex + 1} close`}
                      value={toTime(shift.close)}
                      onChange={(e) => updateShift(dayIndex, shiftIndex, "close", e.target.value)}
                      className="w-36 rounded-xl border border-[#e2e8f0] px-2.5 py-1.5 text-xs font-semibold"
                    />
                    {day.shifts.length > 1 ? (
                      <button
                        type="button"
                        aria-label={`Remove shift ${shiftIndex + 1}`}
                        onClick={() => {
                          const current = getLatest();
                          const days = current.hours.days.map((row, idx) =>
                            idx === dayIndex ? { ...row, shifts: row.shifts.filter((_, sIdx) => sIdx !== shiftIndex) } : row,
                          );
                          patch({ ...current, hours: { ...current.hours, days } });
                        }}
                        className="rounded-lg p-1.5 text-[#64748b] hover:bg-red-50 hover:text-[#dc2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {/* Booking Configuration */}
      <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-[#581c47] uppercase">
          <Clock className="h-4 w-4 text-[#f43f5e]" />
          Booking Preferences
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Scheduling Interval" error={errors.interval} hint="Slot step duration">
            <select
              id="glow-interval"
              value={profile.hours.interval}
              onChange={(e) => patch({ ...profile, hours: { ...profile.hours, interval: Number(e.target.value) } })}
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
            >
              {[15, 20, 30, 45, 60].map((item) => (
                <option key={item} value={item}>
                  {item} minutes
                </option>
              ))}
            </select>
          </Field>
          <Field label="Booking Buffer (Minutes)" error={errors.buffer} hint="Preparation / cleanup time">
            <input
              id="glow-buffer"
              inputMode="numeric"
              value={profile.hours.buffer}
              onChange={(e) =>
                patch({ ...profile, hours: { ...profile.hours, buffer: Number(e.target.value.replace(/\D/g, "").slice(0, 3) || 0) } })
              }
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
            />
          </Field>
        </div>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#e2e8f0] bg-white p-3.5 text-xs font-semibold text-[#0f172a]">
          <input
            type="checkbox"
            checked={profile.hours.autoConfirm}
            onChange={(e) => patch({ ...profile, hours: { ...profile.hours, autoConfirm: e.target.checked } })}
            className="h-4 w-4 accent-[#f43f5e]"
          />
          Confirm paid appointments automatically (otherwise bookings await your manual acceptance).
        </label>
      </div>

      {errors.hours ? <p className="text-xs font-semibold text-[#dc2626]">{errors.hours}</p> : null}
    </div>
  );
}

export function AboutSection({ profile, errors, patch }: SectionProps) {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 sm:p-5 space-y-4">
        <p className="text-xs font-extrabold tracking-wider text-[#581c47] uppercase">Studio Story &amp; Philosophy</p>
        <CounterField
          label="About the Salon / Stylist"
          required
          id="about"
          error={errors.about}
          value={profile.about.about}
          max={2000}
          minHint={40}
          onChange={(about) => patch({ ...profile, about: { ...profile.about, about } })}
        />
        <CounterField
          label="Professional Philosophy"
          id="philosophy"
          value={profile.about.philosophy}
          max={1000}
          onChange={(philosophy) => patch({ ...profile, about: { ...profile.about, philosophy } })}
        />
        <CounterField
          label="Beauty Service Approach"
          id="approach"
          value={profile.about.approach}
          max={1000}
          onChange={(approach) => patch({ ...profile, about: { ...profile.about, approach } })}
        />
      </div>

      <div className="rounded-2xl border border-[#fecdd3] bg-[#fffbf8] p-4 sm:p-5 space-y-4">
        <p className="text-xs font-extrabold tracking-wider text-[#581c47] uppercase">Hygiene, Safety &amp; Highlights</p>
        <CounterField
          label="Hygiene & Safety Practices"
          required
          id="hygiene"
          error={errors.hygiene}
          value={profile.about.hygiene}
          max={1000}
          minHint={20}
          onChange={(hygiene) => patch({ ...profile, about: { ...profile.about, hygiene } })}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <CounterField
            label="Experience Highlights"
            id="highlights"
            value={profile.about.highlights}
            max={1000}
            onChange={(highlights) => patch({ ...profile, about: { ...profile.about, highlights } })}
          />
          <CounterField
            label="Achievements & Recognition"
            id="achievements"
            value={profile.about.achievements}
            max={1000}
            onChange={(achievements) => patch({ ...profile, about: { ...profile.about, achievements } })}
          />
        </div>
      </div>
    </div>
  );
}

function CounterField({
  label,
  id,
  value,
  max,
  minHint,
  required,
  onChange,
  error,
}: {
  label: string;
  id: string;
  value: string;
  max: number;
  minHint?: number;
  required?: boolean;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <Field
      label={label}
      required={required}
      error={error}
      hint={`${value.trim().length}/${max} characters${minHint ? ` (min ${minHint})` : ""}`}
    >
      <textarea
        id={`glow-${id}`}
        maxLength={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-28 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
      />
    </Field>
  );
}

export function PayoutSection({ profile, errors, patch }: SectionProps) {
  const masked = maskAccountNumber(profile.payout.accountMasked);
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/80 p-4 text-xs text-[#9f1239]">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#e11d48]" />
        <div>
          <p className="font-bold">Deferred Bank Settlement &amp; Privacy</p>
          <p className="mt-0.5">
            Live bank payouts are not enabled from this form. Only a masked account reference ({masked || "•••• XXXX"}) or UPI ID is retained for settlement records.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-[#581c47] uppercase">
          <Landmark className="h-4 w-4 text-[#f43f5e]" />
          Bank &amp; UPI Reference Details
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Account Holder Name" error={errors.holder}>
            <input
              id="glow-holder"
              value={profile.payout.holder}
              onChange={(e) => patch({ ...profile, payout: { ...profile.payout, holder: e.target.value } })}
              className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2.5 text-sm"
            />
          </Field>
          <Field label="Account Type">
            <select
              value={profile.payout.accountType}
              onChange={(e) => patch({ ...profile, payout: { ...profile.payout, accountType: e.target.value } })}
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
            >
              <option>Savings</option>
              <option>Current</option>
            </select>
          </Field>
          <Field label="Bank Name">
            <input
              value={profile.payout.bank}
              onChange={(e) => patch({ ...profile, payout: { ...profile.payout, bank: e.target.value } })}
              className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2.5 text-sm"
            />
          </Field>
          <Field label="Branch">
            <input
              value={profile.payout.branch}
              onChange={(e) => patch({ ...profile, payout: { ...profile.payout, branch: e.target.value } })}
              className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2.5 text-sm"
            />
          </Field>
          <Field label="IFSC Code" error={errors.ifsc} hint="11-character IFSC">
            <input
              id="glow-ifsc"
              value={profile.payout.ifsc}
              onChange={(e) => patch({ ...profile, payout: { ...profile.payout, ifsc: e.target.value.toUpperCase().slice(0, 11) } })}
              className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2.5 text-sm uppercase"
            />
          </Field>
          <Field label="Account Reference" error={errors.accountMasked} hint="Only last 4 digits are preserved">
            <input
              id="glow-accountMasked"
              value={profile.payout.accountMasked}
              onChange={(e) => patch({ ...profile, payout: { ...profile.payout, accountMasked: e.target.value } })}
              className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2.5 text-sm"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="UPI ID" error={errors.upi} hint="Alternative to bank account reference (e.g. studio@upi)">
              <input
                id="glow-upi"
                value={profile.payout.upi}
                onChange={(e) => patch({ ...profile, payout: { ...profile.payout, upi: e.target.value } })}
                className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2.5 text-sm"
              />
            </Field>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DocumentsSection({
  profile,
  errors,
  independent,
  patch,
  getLatest,
  uploadFile,
  images,
  setImages,
}: SectionProps & {
  images: { id: string; fileId: string; caption: string; isCover: boolean; category: string }[];
  setImages: React.Dispatch<React.SetStateAction<{ id: string; fileId: string; caption: string; isCover: boolean; category: string }[]>>;
}) {
  const [busyDoc, setBusyDoc] = useState<string | null>(null);
  const [galleryBusy, setGalleryBusy] = useState(false);
  const [galleryError, setGalleryError] = useState("");
  const [removingId, setRemovingId] = useState<string | null>(null);

  const docCards = [
    { kind: "GOVERNMENT_ID", label: "Government Identity Proof", required: true, desc: "Aadhaar, PAN, or Passport of the owner/stylist." },
    ...(!independent
      ? [{ kind: "BUSINESS_REGISTRATION", label: "Business Registration", required: true, desc: "Shop & Establishment, GST, or Trade License." }]
      : []),
    { kind: "CERTIFICATION", label: "Beauty Certification", required: false, desc: "Optional academy diploma or hygiene certificate." },
  ];

  return (
    <div id="glow-documents" className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 text-xs text-[#475569]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#e11d48]" />
        <p>Verification documents are stored privately and visible only to Fight D Fear verification administrators.</p>
      </div>

      <div className="space-y-3">
        {docCards.map((doc) => {
          const uploaded = profile.documents.find((d) => d.kind === doc.kind);
          return (
            <div key={doc.kind} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2e8f0] bg-white p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <FileText className="h-4 w-4 text-[#e11d48]" />
                  <p className="text-sm font-bold text-[#0f172a]">{doc.label}</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      uploaded ? "bg-emerald-50 text-[#059669]" : doc.required ? "bg-[#fff1f2] text-[#e11d48]" : "bg-slate-100 text-[#64748b]"
                    }`}
                  >
                    {uploaded ? "Uploaded" : doc.required ? "Required" : "Optional"}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#64748b]">{doc.desc} (PDF, JPG, PNG, WEBP · Max 5MB)</p>
                {uploaded ? <p className="mt-1 truncate text-xs font-semibold text-[#059669]">{uploaded.fileName}</p> : null}
              </div>

              <label className="relative inline-flex cursor-pointer items-center gap-1.5 overflow-hidden rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2 text-xs font-bold text-[#e11d48] hover:bg-[#ffe4e6]">
                <UploadCloud className="h-3.5 w-3.5" />
                <span>{busyDoc === doc.kind ? "Uploading…" : uploaded ? "Replace" : "Upload File"}</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setBusyDoc(doc.kind);
                    try {
                      const saved = await uploadFile(file, "verification", "PRIVATE", doc.kind);
                      const latest = getLatest();
                      const filtered = latest.documents.filter((d) => d.kind !== doc.kind);
                      patch({
                        ...latest,
                        documents: [...filtered, { kind: doc.kind, fileId: saved.id, fileName: saved.fileName || file.name, sizeBytes: file.size }],
                      });
                    } finally {
                      setBusyDoc(null);
                    }
                  }}
                />
              </label>
            </div>
          );
        })}
        {errors.documents ? <p className="text-xs font-semibold text-[#dc2626]">{errors.documents}</p> : null}
      </div>

      {/* Portfolio Gallery */}
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-extrabold text-[#0f172a]">Public Portfolio Gallery</p>
            <p className="text-xs text-[#64748b]">Gallery images appear on your public storefront after approval.</p>
          </div>
          <label className="relative inline-flex cursor-pointer items-center gap-2 overflow-hidden rounded-xl bg-[#0f172a] px-4 py-2.5 text-xs font-bold !text-white shadow-xs transition hover:bg-slate-800">
            <ImagePlus className="h-4 w-4 text-white" />
            <span className="text-white">{galleryBusy ? "Uploading…" : "Add Portfolio Photo"}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={async (e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                if (!files.length) return;
                setGalleryBusy(true);
                setGalleryError("");
                try {
                  for (const file of files) {
                    const saved = await uploadFile(file, "glow_media", "PUBLIC");
                    const image = await api<{ id: string; fileId: string; caption: string; isCover: boolean; category: string }>(
                      "/api/glow/provider/gallery",
                      { method: "POST", body: JSON.stringify({ fileId: saved.id, category: "PORTFOLIO" }) },
                    );
                    setImages((current) => [...current, image]);
                  }
                } catch (err) {
                  setGalleryError(err instanceof Error ? err.message : "Could not upload one or more portfolio photos.");
                } finally {
                  setGalleryBusy(false);
                }
              }}
            />
          </label>
        </div>

        {galleryError ? <p role="alert" className="text-xs font-semibold text-[#dc2626]">{galleryError}</p> : null}

        {images.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {images.map((image) => (
              <div key={image.id} className={`overflow-hidden rounded-2xl border ${image.isCover ? "border-[#f43f5e] ring-1 ring-[#fecdd3]" : "border-[#e2e8f0]"}`}>
                <div className="relative h-28 bg-[#f8fafc]">
                  <img src={`/api/files/${image.fileId}`} alt="" className="h-full w-full object-cover" />
                  {image.isCover ? (
                    <span className="absolute top-2 left-2 rounded-full bg-[#f43f5e] px-2 py-0.5 text-[10px] font-bold text-white">Cover</span>
                  ) : null}
                  <button
                    type="button"
                    aria-label="Remove portfolio photo"
                    disabled={removingId === image.id}
                    onClick={async () => {
                      setRemovingId(image.id);
                      setGalleryError("");
                      try {
                        await api("/api/glow/provider/gallery/remove", {
                          method: "POST",
                          body: JSON.stringify({ imageId: image.id }),
                        });
                        setImages((prev) => prev.filter((img) => img.id !== image.id));
                      } catch (err) {
                        setGalleryError(err instanceof Error ? err.message : "Could not remove portfolio photo.");
                      } finally {
                        setRemovingId(null);
                      }
                    }}
                    className="absolute top-2 right-2 grid h-6 w-6 place-items-center rounded-full bg-black/70 text-white transition hover:bg-[#dc2626] disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="p-2 text-center">
                  <button
                    type="button"
                    className="text-xs font-bold text-[#e11d48] hover:underline"
                    onClick={async () => {
                      await api("/api/glow/provider/gallery/cover", { method: "POST", body: JSON.stringify({ imageId: image.id }) });
                      setImages((prev) => prev.map((img) => ({ ...img, isCover: img.id === image.id })));
                    }}
                  >
                    {image.isCover ? "Current Cover" : "Set as Cover"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-6 text-center text-xs text-[#64748b]">
            No portfolio images uploaded yet.
          </div>
        )}
      </div>
    </div>
  );
}

export function DeclarationsReviewSection({
  profile,
  errors,
  independent,
  email,
  phone,
  patch,
  getLatest,
  onJumpSection,
}: {
  profile: GlowProfileData;
  errors: Record<string, string>;
  independent: boolean;
  email: string;
  phone: string;
  patch: (next: GlowProfileData) => void;
  getLatest: () => GlowProfileData;
  onJumpSection: (id: GlowSectionId) => void;
}) {
  const assessment = assessGlowProfile(profile);
  const declKeys = ["accuracy", "authorization", "terms", "hygiene", "privacy"] as const;
  const acceptedCount = declKeys.filter((k) => Boolean(profile.declarations[k])).length;

  const declErrorMap: Record<(typeof declKeys)[number], string | undefined> = {
    accuracy: errors.accuracy,
    authorization: errors.authorization,
    terms: errors.terms,
    hygiene: errors.hygieneAck,
    privacy: errors.privacy,
  };

  const declarationsList: Array<{ key: (typeof declKeys)[number]; text: string }> = [
    { key: "accuracy", text: "I confirm the professional and business information is accurate." },
    { key: "authorization", text: "I am authorized to provide the uploaded credentials and portfolio images." },
    { key: "terms", text: "I accept the Fight D Fear Glow Space Partner Terms." },
    { key: "hygiene", text: "I will follow applicable professional hygiene and safety requirements. This statement is not a regulatory accreditation." },
    { key: "privacy", text: "I will protect customer privacy and confidentiality." },
  ];

  const sectionSummaries: Record<string, string> = {
    identity: `${independent ? profile.identity.ownerName : profile.identity.businessName || profile.identity.ownerName} · ${profile.identity.designation || "—"}`,
    credentials: `${profile.credentials.primary || "No primary"} · ${profile.credentials.experienceYears || "0"} yrs · ${profile.credentials.languages.length} language(s)`,
    location: [profile.location.street, profile.location.city, profile.location.state, profile.location.pincode].filter(Boolean).join(", ") || "Not added",
    specializations: profile.specializations.slice(0, 3).join(", ") || profile.customSpecialization || "None selected",
    preferences: `${profile.preferences.modes.join(", ") || "None"} · Payments: ${profile.preferences.payments.join(", ") || "None"}`,
    hours: `${profile.hours.days.filter((d) => d.enabled).length} open day(s) · ${profile.hours.interval}m slots`,
    about: profile.about.about ? `${profile.about.about.slice(0, 80)}…` : "About text pending",
    payout: profile.payout.upi || maskAccountNumber(profile.payout.accountMasked) || "Not configured",
    documents: `${profile.documents.length} private document(s) uploaded`,
  };

  return (
    <div className="space-y-6">
      {/* Part A: Complete Profile Preview */}
      <div className="rounded-2xl border border-[#fecdd3] bg-gradient-to-br from-[#fff1f2]/70 via-white to-[#f5f0fa]/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-[#581c47] uppercase">Part A — Profile Preview</p>
            <h2 className="mt-0.5 text-lg font-black text-[#0f172a]">
              {independent ? profile.identity.ownerName || "Independent Stylist" : profile.identity.businessName || "Salon Profile"}
            </h2>
            <p className="text-xs text-[#475569]">
              {profile.identity.designation} · {email} · {phone}
            </p>
          </div>
          <span className="rounded-full bg-[#f43f5e] px-3 py-1 text-xs font-extrabold text-white">{assessment.percent}% Ready</span>
        </div>
      </div>

      {/* Part B: Section-Wise Review Cards */}
      <div className="space-y-3">
        <p className="text-xs font-extrabold tracking-wider text-[#581c47] uppercase">Part B — Section-Wise Review (Sections 1–9)</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {GLOW_SECTIONS.slice(0, 9).map((sec) => {
            const statusRow = assessment.sections.find((s) => s.id === sec.id);
            const complete = Boolean(statusRow?.complete);
            return (
              <div
                key={sec.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 ${
                  complete ? "border-emerald-200 bg-emerald-50/30" : "border-amber-200 bg-amber-50/40"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#0f172a]">{sec.label}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        complete ? "bg-emerald-100 text-[#059669]" : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {complete ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                      {complete ? "Complete" : "Incomplete"}
                    </span>
                  </div>
                  <p className="mt-1.5 truncate text-xs text-[#475569]">{sectionSummaries[sec.id]}</p>
                  {!complete && statusRow?.missing[0] ? (
                    <p className="mt-1 text-[11px] font-semibold text-amber-900">{statusRow.missing[0]}</p>
                  ) : null}
                </div>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => onJumpSection(sec.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#e2e8f0] bg-white px-3 py-1 text-xs font-bold text-[#0f172a] hover:border-[#fecdd3] hover:text-[#e11d48]"
                  >
                    Edit <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Part C: Professional Declarations */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-extrabold tracking-wider text-[#581c47] uppercase">Part C — Professional Declarations</p>
          <span className="rounded-full bg-[#fff1f2] px-3 py-1 text-xs font-bold text-[#e11d48]">
            {acceptedCount} of 5 declarations accepted
          </span>
        </div>

        <div className="space-y-2.5">
          {declarationsList.map((d) => {
            const checked = Boolean(profile.declarations[d.key]);
            const err = declErrorMap[d.key];
            return (
              <div key={d.key}>
                <label
                  id={`glow-${d.key}`}
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-sm transition focus-within:ring-2 focus-within:ring-[#f43f5e] ${
                    checked ? "border-[#f43f5e] bg-[#fff1f2]" : "border-[#e2e8f0] bg-white hover:border-[#fecdd3]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const current = getLatest();
                      patch({
                        ...current,
                        declarations: {
                          ...current.declarations,
                          [d.key]: e.target.checked,
                          acceptedAt: new Date().toISOString(),
                        },
                      });
                    }}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#f43f5e]"
                  />
                  <span className="text-xs font-medium leading-relaxed text-[#0f172a] sm:text-sm">{d.text}</span>
                </label>
                {err ? <p className="mt-1 text-xs font-semibold text-[#dc2626]">{err}</p> : null}
              </div>
            );
          })}
        </div>

        <p className="text-xs text-[#64748b]">
          Partner terms version <span className="font-mono">{profile.declarations.policyVersion}</span>. New legal wording should be approved by the platform owner before production use.
        </p>
      </div>

      {/* Part D: Submission Readiness */}
      <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 text-xs">
        <p className="flex items-center gap-1.5 font-extrabold text-[#0f172a]">
          <Sparkles className="h-4 w-4 text-[#e11d48]" />
          Submission Readiness: {assessment.complete} of {assessment.total} sections ready
        </p>
        {!assessment.readyToSubmit ? (
          <p className="mt-1 text-[#64748b]">
            Complete any amber sections above and accept all 5 declarations before clicking Submit for Verification.
          </p>
        ) : (
          <p className="mt-1 font-semibold text-[#059669]">All sections, documents, and declarations are complete and ready to submit.</p>
        )}
      </div>
    </div>
  );
}
