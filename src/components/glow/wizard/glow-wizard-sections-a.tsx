"use client";

import { useState } from "react";
import {
  Accessibility,
  Armchair,
  Banknote,
  Building2,
  CalendarCheck,
  Car,
  Check,
  CreditCard,
  Crown,
  Droplets,
  Flower2,
  Globe,
  Home,
  Info,
  Landmark,
  Lock,
  MapPin,
  Paintbrush,
  Scissors,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  UploadCloud,
  Users,
  Wind,
} from "lucide-react";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";
import {
  GLOW_AMENITIES,
  GLOW_CATEGORIES,
  GLOW_LANGUAGES,
  GLOW_PAYMENTS,
  type GlowProfileData,
} from "@/lib/glow-profile";
import { Field } from "@/components/glow/glow-ui";

export type SectionProps = {
  profile: GlowProfileData;
  errors: Record<string, string>;
  independent: boolean;
  email: string;
  phone: string;
  patch: (next: GlowProfileData) => void;
  getLatest: () => GlowProfileData;
  uploadFile: (file: File, purpose: string, visibility: "PUBLIC" | "PRIVATE", kind?: string) => Promise<{ id: string; fileName: string }>;
  onMediaUploaded: (kind: "photo" | "logo" | "cover", fileId: string) => Promise<void>;
  media?: { photoFileId?: string | null; logoFileId?: string | null; coverFileId?: string | null };
};

const CATEGORY_GROUPS: Array<{ title: string; subtitle: string; items: readonly string[] }> = [
  { title: "Hair Care & Styling", subtitle: "Cuts, styling, colouring & treatments", items: ["Hair Styling", "Haircuts", "Hair Colouring", "Hair Spa"] },
  { title: "Makeup & Beauty", subtitle: "Everyday, editorial & bridal artistry", items: ["Makeup", "Bridal Makeup", "Beauty Grooming"] },
  { title: "Skin Care", subtitle: "Non-medical skin & facial rituals", items: ["Skin Care", "Non-invasive Facials"] },
  { title: "Nail Care", subtitle: "Hand, foot & nail artistry", items: ["Nail Care", "Manicure", "Pedicure"] },
  {
    title: "Grooming & Relaxation",
    subtitle: "Brow, waxing & spa wellness",
    items: ["Threading", "Waxing", "Eyebrow Styling", "Non-medical Spa & Relaxation", "Other approved beauty services"],
  },
];

function categoryIcon(name: string) {
  if (name.includes("Hair")) return <Scissors className="h-4 w-4" />;
  if (name.includes("Makeup") || name.includes("Bridal")) return <Paintbrush className="h-4 w-4" />;
  if (name.includes("Skin") || name.includes("Facial")) return <Sparkles className="h-4 w-4" />;
  if (name.includes("Nail") || name.includes("Manicure") || name.includes("Pedicure")) return <Flower2 className="h-4 w-4" />;
  return <Crown className="h-4 w-4" />;
}

function amenityIcon(name: string) {
  if (name.includes("Air")) return <Wind className="h-4 w-4" />;
  if (name.includes("Waiting")) return <Armchair className="h-4 w-4" />;
  if (name.includes("Parking")) return <Car className="h-4 w-4" />;
  if (name.includes("Accessible")) return <Accessibility className="h-4 w-4" />;
  if (name.includes("Private")) return <Lock className="h-4 w-4" />;
  if (name.includes("Washroom")) return <Droplets className="h-4 w-4" />;
  return <ShieldCheck className="h-4 w-4" />;
}

function paymentIcon(name: string) {
  if (name === "Cash") return <Banknote className="h-4 w-4" />;
  if (name === "UPI") return <Smartphone className="h-4 w-4" />;
  if (name === "Card") return <CreditCard className="h-4 w-4" />;
  return <Landmark className="h-4 w-4" />;
}

export function IdentitySection({ profile, errors, independent, email, phone, patch, uploadFile, onMediaUploaded, media }: SectionProps) {
  const [busyKind, setBusyKind] = useState<string | null>(null);
  const [mediaNotice, setMediaNotice] = useState("");
  const [mediaError, setMediaError] = useState("");

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-[#581c47] uppercase">
          <Building2 className="h-4 w-4 text-[#f43f5e]" />
          Business &amp; Professional Identity
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Provider Account Type" hint="Selected during registration">
            <input
              id="glow-providerType"
              readOnly
              value={independent ? "Independent Stylist" : "Salon / Beauty & Wellness Studio"}
              className="w-full rounded-xl border border-[#e2e8f0] bg-white/80 px-3 py-2.5 text-sm text-[#475569]"
            />
          </Field>
          {!independent ? (
            <Field label="Salon / Business Name" required error={errors.businessName}>
              <input
                id="glow-businessName"
                value={profile.identity.businessName}
                onChange={(e) => patch({ ...profile, identity: { ...profile.identity, businessName: e.target.value } })}
                placeholder="e.g. Rose Atelier Studio"
                className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
              />
            </Field>
          ) : null}
          <Field label={independent ? "Professional Name" : "Owner / Lead Name"} required error={errors.ownerName}>
            <input
              id="glow-ownerName"
              value={profile.identity.ownerName}
              onChange={(e) => patch({ ...profile, identity: { ...profile.identity, ownerName: e.target.value } })}
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
            />
          </Field>
          <Field label="Professional Designation" required error={errors.designation} hint="e.g. Salon Owner or Bridal Makeup Artist">
            <input
              id="glow-designation"
              value={profile.identity.designation}
              onChange={(e) => patch({ ...profile, identity: { ...profile.identity, designation: e.target.value } })}
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
            />
          </Field>
          {!independent ? (
            <>
              <Field label="Year Established" error={errors.yearEstablished} hint="Cannot be a future year">
                <input
                  id="glow-yearEstablished"
                  inputMode="numeric"
                  maxLength={4}
                  value={profile.identity.yearEstablished}
                  onChange={(e) =>
                    patch({ ...profile, identity: { ...profile.identity, yearEstablished: e.target.value.replace(/\D/g, "").slice(0, 4) } })
                  }
                  placeholder="e.g. 2019"
                  className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
                />
              </Field>
              <Field label="Business Registration Reference" hint="Optional trade name or registration ID">
                <input
                  value={profile.identity.registrationDetails}
                  onChange={(e) => patch({ ...profile, identity: { ...profile.identity, registrationDetails: e.target.value } })}
                  className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
                />
              </Field>
            </>
          ) : null}
        </div>
      </div>

      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-[#581c47] uppercase">
          <Globe className="h-4 w-4 text-[#f43f5e]" />
          Contact &amp; Online Presence
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Registered Email" hint="Verified at registration">
            <input readOnly value={email} className="w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2.5 text-sm text-[#64748b]" />
          </Field>
          <Field label="Official Mobile" hint="Verified account number">
            <input readOnly value={phone} className="w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2.5 text-sm text-[#64748b]" />
          </Field>
          <Field label="WhatsApp Number" error={errors.whatsapp} hint="Optional 10-digit Indian mobile">
            <input
              id="glow-whatsapp"
              inputMode="numeric"
              maxLength={10}
              value={profile.identity.whatsapp}
              onChange={(e) =>
                patch({ ...profile, identity: { ...profile.identity, whatsapp: e.target.value.replace(/\D/g, "").slice(0, 10) } })
              }
              className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2.5 text-sm"
            />
          </Field>
          <Field label="Website" error={errors.website} hint="Optional (must start with https://)">
            <input
              id="glow-website"
              value={profile.identity.website}
              onChange={(e) => patch({ ...profile, identity: { ...profile.identity, website: e.target.value } })}
              placeholder="https://yourstudio.com"
              className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2.5 text-sm"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Instagram Handle or URL" hint="Optional public showcase link">
              <input
                value={profile.identity.instagram}
                onChange={(e) => patch({ ...profile, identity: { ...profile.identity, instagram: e.target.value } })}
                placeholder="@yourstudio"
                className="w-full rounded-xl border border-[#e2e8f0] px-3 py-2.5 text-sm"
              />
            </Field>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#fecdd3] bg-[#fffbf8] p-4 sm:p-5 space-y-3">
        <p className="text-xs font-extrabold tracking-wider text-[#581c47] uppercase">Studio Branding &amp; Images</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {(["photo", "logo", "cover"] as const).map((kind) => {
            const fileId = kind === "photo" ? media?.photoFileId : kind === "logo" ? media?.logoFileId : media?.coverFileId;
            const title = kind === "photo" ? "Profile Photo" : kind === "logo" ? "Studio Logo" : "Cover Banner";
            return (
              <label
                key={kind}
                className="relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#fecdd3] bg-white px-4 py-4 text-center text-xs font-bold text-[#0f172a] transition hover:border-[#f43f5e] hover:bg-[#fff1f2]/50"
              >
                {fileId ? (
                  <>
                    <img
                      src={`/api/files/${fileId}`}
                      alt={title}
                      className="mb-2 h-24 w-full rounded-xl object-cover border border-[#e2e8f0]"
                    />
                    <span className="text-[#0f172a]">{busyKind === kind ? "Uploading…" : `Change ${title}`}</span>
                    <span className="mt-0.5 text-[11px] font-normal text-[#059669]">Saved</span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="mb-1.5 h-5 w-5 text-[#e11d48]" />
                    <span>{busyKind === kind ? "Uploading…" : title}</span>
                    <span className="mt-0.5 text-[11px] font-normal text-[#64748b]">Max 5MB</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setBusyKind(kind);
                    setMediaNotice("");
                    setMediaError("");
                    try {
                      const saved = await uploadFile(file, "glow_media", "PUBLIC");
                      await onMediaUploaded(kind, saved.id);
                      setMediaNotice(`${title} updated.`);
                    } catch (err) {
                      setMediaError(err instanceof Error ? err.message : `Could not upload ${title.toLowerCase()}.`);
                    } finally {
                      setBusyKind(null);
                    }
                  }}
                />
              </label>
            );
          })}
        </div>
        {mediaNotice ? <p className="text-xs font-bold text-[#059669]">{mediaNotice}</p> : null}
        {mediaError ? <p role="alert" className="text-xs font-bold text-[#dc2626]">{mediaError}</p> : null}
      </div>
    </div>
  );
}

export function CredentialsSection({ profile, errors, patch }: SectionProps) {
  const [customLang, setCustomLang] = useState("");
  const [customLanguages, setCustomLanguages] = useState<string[]>(() =>
    profile.credentials.languages.filter((lang) => !GLOW_LANGUAGES.includes(lang)),
  );

  function addCustomLanguage() {
    const name = customLang.trim();
    if (!name) return;
    if (!GLOW_LANGUAGES.includes(name) && !customLanguages.includes(name)) {
      setCustomLanguages((prev) => [...prev, name]);
    }
    if (!profile.credentials.languages.includes(name)) {
      patch({ ...profile, credentials: { ...profile.credentials, languages: [...profile.credentials.languages, name] } });
    }
    setCustomLang("");
  }
  return (
    <div className="space-y-6">
      <div className="grid gap-4 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 sm:grid-cols-2 sm:p-5">
        <Field label="Primary Specialization" required error={errors.primary} hint="Main beauty category shown on your card">
          <select
            id="glow-primary"
            value={profile.credentials.primary}
            onChange={(e) => patch({ ...profile, credentials: { ...profile.credentials, primary: e.target.value } })}
            className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
          >
            <option value="">Select primary category</option>
            {GLOW_CATEGORIES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </Field>
        <Field label="Years of Experience" required error={errors.experienceYears} hint="Whole number from 0 to 60">
          <input
            id="glow-experienceYears"
            inputMode="numeric"
            maxLength={2}
            value={profile.credentials.experienceYears}
            onChange={(e) =>
              patch({ ...profile, credentials: { ...profile.credentials, experienceYears: e.target.value.replace(/\D/g, "").slice(0, 2) } })
            }
            placeholder="e.g. 6"
            className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
          />
        </Field>
      </div>

      <RepeatCredentialCards
        title="Qualifications"
        required
        error={errors.qualifications}
        rows={profile.credentials.qualifications}
        onChange={(qualifications) => patch({ ...profile, credentials: { ...profile.credentials, qualifications } })}
      />

      <RepeatCredentialCards
        title="Certifications"
        error={errors.certifications}
        rows={profile.credentials.certifications}
        onChange={(certifications) => patch({ ...profile, credentials: { ...profile.credentials, certifications } })}
      />

      <Field label="Professional Training & Apprenticeships" hint="Optional workshops, academies, or masterclasses">
        <textarea
          value={profile.credentials.training}
          onChange={(e) => patch({ ...profile, credentials: { ...profile.credentials, training: e.target.value } })}
          className="min-h-24 w-full rounded-xl border border-[#e2e8f0] px-3 py-2.5 text-sm"
        />
      </Field>

      <div id="glow-languages" className="rounded-2xl border border-[#e2e8f0] bg-white p-4 sm:p-5">
        <p className="text-xs font-bold text-[#0f172a]">
          Spoken Languages <span className="text-[#f43f5e]">*</span>
        </p>
        <p className="mt-0.5 text-xs text-[#64748b]">Select all languages your team can communicate in.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {[...GLOW_LANGUAGES, ...customLanguages.filter((lang) => !GLOW_LANGUAGES.includes(lang))].map((language) => {
            const active = profile.credentials.languages.includes(language);
            return (
              <button
                key={language}
                type="button"
                onClick={() => {
                  const next = active
                    ? profile.credentials.languages.filter((item) => item !== language)
                    : [...profile.credentials.languages, language];
                  patch({ ...profile, credentials: { ...profile.credentials, languages: next } });
                }}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  active ? "border-[#f43f5e] bg-[#f43f5e] text-white" : "border-[#e2e8f0] bg-[#f8fafc] text-[#334155] hover:border-[#fecdd3]"
                }`}
              >
                {active ? `✓ ${language}` : language}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex max-w-sm gap-2">
          <input
            value={customLang}
            onChange={(e) => setCustomLang(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomLanguage();
              }
            }}
            placeholder="Add another language"
            className="flex-1 rounded-xl border border-[#e2e8f0] px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={addCustomLanguage}
            className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-xs font-bold text-[#0f172a]"
          >
            Add
          </button>
        </div>
        {errors.languages ? <p className="mt-2 text-xs font-medium text-[#dc2626]">{errors.languages}</p> : null}
      </div>
    </div>
  );
}

function RepeatCredentialCards({
  title,
  required,
  rows,
  onChange,
  error,
}: {
  title: string;
  required?: boolean;
  rows: { title: string; institution: string; year: string }[];
  onChange: (rows: { title: string; institution: string; year: string }[]) => void;
  error?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-[#0f172a]">
          {title} {required ? <span className="text-[#f43f5e]">*</span> : null}
        </p>
        <button
          type="button"
          className="text-xs font-bold text-[#e11d48] hover:underline"
          onClick={() => onChange([...rows, { title: "", institution: "", year: "" }])}
        >
          + Add Another
        </button>
      </div>
      <div className="mt-3 space-y-2.5">
        {rows.map((row, index) => (
          <div key={index} className="grid gap-2.5 rounded-xl bg-[#f8fafc] p-3 sm:grid-cols-[1.2fr_1fr_110px]">
            <input
              className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm"
              placeholder="Title / Diploma"
              value={row.title}
              onChange={(e) => onChange(rows.map((item, i) => (i === index ? { ...item, title: e.target.value } : item)))}
            />
            <input
              className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm"
              placeholder="Academy / Institution"
              value={row.institution}
              onChange={(e) => onChange(rows.map((item, i) => (i === index ? { ...item, institution: e.target.value } : item)))}
            />
            <input
              className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm"
              placeholder="Year"
              inputMode="numeric"
              maxLength={4}
              value={row.year}
              onChange={(e) =>
                onChange(rows.map((item, i) => (i === index ? { ...item, year: e.target.value.replace(/\D/g, "").slice(0, 4) } : item)))
              }
            />
          </div>
        ))}
      </div>
      {rows.length > 1 ? (
        <button type="button" className="mt-2 text-xs font-semibold text-[#64748b] hover:text-[#dc2626]" onClick={() => onChange(rows.slice(0, -1))}>
          Remove last entry
        </button>
      ) : null}
      {error ? <p className="mt-1.5 text-xs font-medium text-[#dc2626]">{error}</p> : null}
    </div>
  );
}

export function LocationSection({ profile, errors, patch, getLatest }: SectionProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-[#581c47] uppercase">
          <MapPin className="h-4 w-4 text-[#f43f5e]" />
          Studio / Service Venue Address
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Studio / Premises Name" hint="Shown alongside your address">
            <input
              value={profile.location.studioName}
              onChange={(e) => patch({ ...profile, location: { ...profile.location, studioName: e.target.value } })}
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
            />
          </Field>
          <Field label="Floor / Shop / Building">
            <input
              value={profile.location.premises}
              onChange={(e) => patch({ ...profile, location: { ...profile.location, premises: e.target.value } })}
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
            />
          </Field>
          <Field label="Street Address" required error={errors.street}>
            <input
              id="glow-street"
              value={profile.location.street}
              onChange={(e) => patch({ ...profile, location: { ...profile.location, street: e.target.value } })}
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
            />
          </Field>
          <Field label="Nearby Landmark">
            <input
              value={profile.location.landmark}
              onChange={(e) => patch({ ...profile, location: { ...profile.location, landmark: e.target.value } })}
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
            />
          </Field>
          <Field label="State" required error={errors.state}>
            <input
              id="glow-state"
              value={profile.location.state}
              onChange={(e) => patch({ ...profile, location: { ...profile.location, state: e.target.value } })}
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
            />
          </Field>
          <Field label="District">
            <input
              value={profile.location.district}
              onChange={(e) => patch({ ...profile, location: { ...profile.location, district: e.target.value } })}
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
            />
          </Field>
          <Field label="City" required error={errors.city}>
            <input
              id="glow-city"
              value={profile.location.city}
              onChange={(e) => patch({ ...profile, location: { ...profile.location, city: e.target.value } })}
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
            />
          </Field>
          <Field label="PIN Code" required error={errors.pincode} hint="6 digits">
            <input
              id="glow-pincode"
              inputMode="numeric"
              maxLength={6}
              value={profile.location.pincode}
              onChange={(e) =>
                patch({ ...profile, location: { ...profile.location, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) } })
              }
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
            />
          </Field>
        </div>
        <Field label="At-Home Service Areas / Neighbourhoods" hint="Optional coverage zones for at-home bookings">
          <input
            value={profile.location.serviceLocations}
            onChange={(e) => patch({ ...profile, location: { ...profile.location, serviceLocations: e.target.value } })}
            placeholder="e.g. Indiranagar, Koramangala, HSR Layout"
            className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
          />
        </Field>
      </div>

      <div id="glow-map" className="rounded-2xl border border-[#e2e8f0] bg-white p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold tracking-wider text-[#581c47] uppercase">
              Map Pin Confirmation <span className="text-[#f43f5e]">*</span>
            </p>
            <p className="text-xs text-[#64748b]">Pin your exact service venue so nearby members can discover you.</p>
          </div>
          {profile.location.latitude != null && profile.location.longitude != null ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-[#059669]">
              <Check className="h-3.5 w-3.5" /> Location Confirmed ({profile.location.latitude.toFixed(4)}, {profile.location.longitude.toFixed(4)})
            </span>
          ) : null}
        </div>
        <ClinicMapPicker
          title="Service location"
          emptyLabel="No service location selected yet."
          latitude={profile.location.latitude}
          longitude={profile.location.longitude}
          mapAddress={profile.location.mapAddress}
          googleMapsUrl=""
          searchPlaceholder="Search salon, street, landmark, or city..."
          latitudePlaceholder="e.g. 13.082700"
          longitudePlaceholder="e.g. 80.270700"
          addressPlaceholder="Selected service address"
          onSelect={(loc) => {
            const latest = getLatest();
            patch({
              ...latest,
              location: {
                ...latest.location,
                latitude: loc.latitude,
                longitude: loc.longitude,
                mapAddress: loc.mapAddress,
                city: loc.components?.city || latest.location.city,
                state: loc.components?.state || latest.location.state,
                pincode: loc.components?.pincode || latest.location.pincode,
                street: loc.components?.streetAddress || latest.location.street,
              },
            });
          }}
        />
        {errors.map ? <p className="mt-2 text-xs font-medium text-[#dc2626]">{errors.map}</p> : null}
      </div>
    </div>
  );
}

export function SpecializationsSection({ profile, errors, patch, getLatest }: SectionProps) {
  const count = profile.specializations.length;
  const showCustom = profile.specializations.includes("Other approved beauty services") || Boolean(profile.customSpecialization.trim());

  return (
    <div id="glow-specializations" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/70 px-4 py-3">
        <p className="text-xs text-[#9f1239]">
          Select non-medical beauty &amp; wellness services only. Medical, fitness, and martial arts remain outside Glow Space.
        </p>
        <span className="shrink-0 rounded-full bg-[#f43f5e] px-3 py-1 text-xs font-bold text-white">
          {count} Specialization{count === 1 ? "" : "s"} Selected
        </span>
      </div>

      {CATEGORY_GROUPS.map((group) => (
        <div key={group.title} className="space-y-2.5">
          <div>
            <h2 className="text-sm font-extrabold text-[#0f172a]">{group.title}</h2>
            <p className="text-xs text-[#64748b]">{group.subtitle}</p>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {group.items.map((item) => {
              const selected = profile.specializations.includes(item);
              return (
                <label
                  key={item}
                  className={`group relative flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 transition-all focus-within:ring-2 focus-within:ring-[#f43f5e] ${
                    selected
                      ? "border-[#f43f5e] bg-[#fff1f2] shadow-xs"
                      : "border-[#e2e8f0] bg-white hover:border-[#fecdd3] hover:bg-[#fffbf8]"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={selected}
                    onChange={(e) => {
                      const current = getLatest();
                      const specializations = e.target.checked
                        ? [...current.specializations, item]
                        : current.specializations.filter((row) => row !== item);
                      patch({ ...current, specializations });
                    }}
                  />
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl transition ${
                        selected ? "bg-[#f43f5e] text-white" : "bg-[#f8fafc] text-[#64748b] group-hover:text-[#e11d48]"
                      }`}
                    >
                      {categoryIcon(item)}
                    </span>
                    <span className="truncate text-xs font-bold text-[#0f172a]">{item}</span>
                  </span>
                  <span
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[11px] font-bold transition ${
                      selected ? "border-[#f43f5e] bg-[#f43f5e] text-white" : "border-[#cbd5e1] bg-white text-transparent"
                    }`}
                  >
                    <Check className="h-3 w-3" />
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ))}

      {showCustom ? (
        <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
          <Field
            label="Custom Approved Beauty Specialization"
            error={errors.customSpecialization}
            hint="Specify an approved non-medical beauty service not listed above."
          >
            <input
              id="glow-customSpecialization"
              value={profile.customSpecialization}
              onChange={(e) => patch({ ...profile, customSpecialization: e.target.value })}
              placeholder="e.g. Organic Henna Artistry"
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-sm"
            />
          </Field>
        </div>
      ) : null}

      {errors.specializations ? <p className="text-xs font-semibold text-[#dc2626]">{errors.specializations}</p> : null}
    </div>
  );
}

export function PreferencesSection({ profile, errors, patch, getLatest }: SectionProps) {
  const prefCards: Array<{ key: "womenOnly" | "appointmentOnly" | "walkIn" | "bridal"; title: string; desc: string; icon: React.ReactNode }> = [
    { key: "womenOnly", title: "Women-Only Service", desc: "Dedicated women-exclusive studio environment", icon: <ShieldCheck className="h-4 w-4" /> },
    { key: "appointmentOnly", title: "Appointment-Only", desc: "Advance slot booking required", icon: <CalendarCheck className="h-4 w-4" /> },
    { key: "walkIn", title: "Walk-In Availability", desc: "Accepting walk-in visits subject to slots", icon: <Users className="h-4 w-4" /> },
    { key: "bridal", title: "Bridal & Event Styling", desc: "Group, bridal & special-occasion bookings", icon: <Crown className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Group A: Client Preferences */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#0f172a]">Group A — Client Preferences</h2>
            <p className="text-xs text-[#64748b]">Configure who your studio serves and how guests book.</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-3 py-1 text-[11px] font-semibold text-[#475569]">
            <Info className="h-3.5 w-3.5 text-[#581c47]" /> Under-18 booking is not enabled
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {prefCards.map((c) => {
            const active = Boolean(profile.preferences[c.key]);
            return (
              <label
                key={c.key}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 transition focus-within:ring-2 focus-within:ring-[#f43f5e] ${
                  active ? "border-[#f43f5e] bg-[#fff1f2]" : "border-[#e2e8f0] bg-white hover:border-[#fecdd3]"
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={active}
                  onChange={(e) => {
                    const current = getLatest();
                    patch({ ...current, preferences: { ...current.preferences, [c.key]: e.target.checked } });
                  }}
                />
                <span className="flex items-start gap-3">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${active ? "bg-[#f43f5e] text-white" : "bg-[#f8fafc] text-[#64748b]"}`}>
                    {c.icon}
                  </span>
                  <span>
                    <span className="block text-sm font-bold text-[#0f172a]">{c.title}</span>
                    <span className="block text-xs text-[#64748b]">{c.desc}</span>
                  </span>
                </span>
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${active ? "border-[#f43f5e] bg-[#f43f5e] text-white" : "border-[#cbd5e1] text-transparent"}`}>
                  <Check className="h-3 w-3" />
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Group B: Service Delivery Mode */}
      <div className="space-y-3">
        <div>
          <h2 className="text-sm font-extrabold text-[#0f172a]">
            Group B — Service Delivery Mode <span className="text-[#f43f5e]">*</span>
          </h2>
          <p className="text-xs text-[#64748b]">Select where you deliver appointments.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { id: "IN_SALON", title: "In-Salon Service", desc: "Members visit your verified studio venue", icon: <Store className="h-5 w-5" /> },
            { id: "AT_HOME", title: "At-Home Service", desc: "Travel to the member's verified residence", icon: <Home className="h-5 w-5" /> },
          ].map((m) => {
            const active = profile.preferences.modes.includes(m.id);
            return (
              <label
                key={m.id}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 transition focus-within:ring-2 focus-within:ring-[#f43f5e] ${
                  active ? "border-[#f43f5e] bg-[#fff1f2] ring-1 ring-[#fecdd3]" : "border-[#e2e8f0] bg-white hover:border-[#fecdd3]"
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={active}
                  onChange={(e) => {
                    const current = getLatest();
                    const modes = e.target.checked
                      ? [...current.preferences.modes, m.id]
                      : current.preferences.modes.filter((item) => item !== m.id);
                    patch({ ...current, preferences: { ...current.preferences, modes } });
                  }}
                />
                <span className="flex items-center gap-3">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${active ? "bg-[#f43f5e] text-white" : "bg-[#f8fafc] text-[#64748b]"}`}>
                    {m.icon}
                  </span>
                  <span>
                    <span className="block text-sm font-extrabold text-[#0f172a]">{m.title}</span>
                    <span className="block text-xs text-[#64748b]">{m.desc}</span>
                  </span>
                </span>
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${active ? "border-[#f43f5e] bg-[#f43f5e] text-white" : "border-[#cbd5e1] text-transparent"}`}>
                  <Check className="h-3 w-3" />
                </span>
              </label>
            );
          })}
        </div>
        {errors.modes ? <p className="text-xs font-medium text-[#dc2626]">{errors.modes}</p> : null}
      </div>

      {/* Group C: Amenities & Facilities */}
      <div className="space-y-3">
        <div>
          <h2 className="text-sm font-extrabold text-[#0f172a]">Group C — Amenities &amp; Facilities</h2>
          <p className="text-xs text-[#64748b]">Highlight comforts and hygiene facilities available at your studio.</p>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {GLOW_AMENITIES.map((item) => {
            const active = profile.preferences.amenities.includes(item);
            return (
              <label
                key={item}
                className={`flex cursor-pointer items-center justify-between gap-2.5 rounded-2xl border p-3 transition focus-within:ring-2 focus-within:ring-[#f43f5e] ${
                  active ? "border-[#f43f5e] bg-[#fff1f2]" : "border-[#e2e8f0] bg-white hover:border-[#fecdd3]"
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={active}
                  onChange={(e) => {
                    const current = getLatest();
                    const amenities = e.target.checked
                      ? [...current.preferences.amenities, item]
                      : current.preferences.amenities.filter((row) => row !== item);
                    patch({ ...current, preferences: { ...current.preferences, amenities } });
                  }}
                />
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${active ? "bg-[#f43f5e] text-white" : "bg-[#f8fafc] text-[#64748b]"}`}>
                    {amenityIcon(item)}
                  </span>
                  <span className="truncate text-xs font-bold text-[#0f172a]">{item}</span>
                </span>
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${active ? "border-[#f43f5e] bg-[#f43f5e] text-white" : "border-[#cbd5e1] text-transparent"}`}>
                  <Check className="h-3 w-3" />
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Group D: Accepted Payment Methods */}
      <div id="glow-payments" className="space-y-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#0f172a]">
              Group D — Accepted Studio Payment Methods <span className="text-[#f43f5e]">*</span>
            </h2>
            <p className="text-xs text-[#64748b]">
              Methods accepted at your studio (platform online checkout remains separately governed in sandbox/gateway mode).
            </p>
          </div>
          <span className="rounded-full bg-[#fff1f2] px-3 py-1 text-xs font-bold text-[#e11d48]">
            {profile.preferences.payments.length} Selected
          </span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {GLOW_PAYMENTS.map((item) => {
            const active = profile.preferences.payments.includes(item);
            return (
              <label
                key={item}
                className={`flex cursor-pointer items-center justify-between gap-2.5 rounded-2xl border p-3.5 transition focus-within:ring-2 focus-within:ring-[#f43f5e] ${
                  active ? "border-[#f43f5e] bg-white ring-1 ring-[#fecdd3]" : "border-[#e2e8f0] bg-white hover:border-[#fecdd3]"
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={active}
                  onChange={(e) => {
                    const current = getLatest();
                    const payments = e.target.checked
                      ? [...current.preferences.payments, item]
                      : current.preferences.payments.filter((row) => row !== item);
                    patch({ ...current, preferences: { ...current.preferences, payments } });
                  }}
                />
                <span className="flex items-center gap-2.5">
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${active ? "bg-[#f43f5e] text-white" : "bg-[#f8fafc] text-[#64748b]"}`}>
                    {paymentIcon(item)}
                  </span>
                  <span className="text-xs font-extrabold text-[#0f172a]">{item}</span>
                </span>
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${active ? "border-[#f43f5e] bg-[#f43f5e] text-white" : "border-[#cbd5e1] text-transparent"}`}>
                  <Check className="h-3 w-3" />
                </span>
              </label>
            );
          })}
        </div>
        {errors.payments ? <p className="text-xs font-semibold text-[#dc2626]">{errors.payments}</p> : null}
      </div>
    </div>
  );
}
