"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SuccessModal } from "@/components/ui/success-modal";
import { api } from "@/lib/api-client";
import { BlockedDatesCalendarPicker } from "@/components/fitness/blocked-dates-calendar-picker";
import {
  AMENITIES,
  AUDIENCES,
  COACHING_CATEGORIES,
  DELIVERY_MODES,
  DESIGNATIONS,
  WEEK_DAYS,
  assessTrainerProfile,
  emptyTrainerProfile,
  isExcludedMartialArtsCategory,
  isIfsc,
  isPersonName,
  isPhone,
  isUpi,
  needsStudio,
  onlineOnly,
  parseClock,
  primaryCategory,
  type TrainerProfessionalData,
} from "@/lib/fitness-profile";
import { getDistricts, getStates, validatePincodeForCountry } from "@/lib/locations";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";

type Workspace = {
  user: { name: string; email: string; phone: string | null; emailVerified: boolean };
  profile: TrainerProfessionalData;
  completion: { percent: number; missing: string[]; sectionStatus: Record<string, string>; readyToSubmit: boolean };
};

const SECTIONS = [
  ["identity", "Identity & Professional Credentials"],
  ["location", "Studio & Operational Location"],
  ["categories", "Coaching Categories & Specializations"],
  ["audience", "Target Audience & Delivery"],
  ["amenities", "Studio Amenities"],
  ["availability", "Working Days, Shifts, Breaks & Blocked Leaves"],
  ["bio", "Bio & Philosophy"],
  ["payout", "Payout & Bank Account"],
  ["documents", "Verification Documents & Certifications"],
  ["gallery", "Studio & Training Gallery"],
] as const;

async function uploadFile(file: File, purpose: string, visibility: "PUBLIC" | "PRIVATE") {
  const body = new FormData();
  body.set("file", file);
  body.set("purpose", purpose);
  body.set("visibility", visibility);
  body.set("kind", purpose);
  const saved = await api<{ id: string }>("/api/uploads", { method: "POST", body });
  return saved.id;
}

export function TrainerProfileEditor({ mode }: { mode: "wizard" | "accordion" }) {
  const router = useRouter();
  const [profile, setProfile] = useState<TrainerProfessionalData>(emptyTrainerProfile());
  const [email, setEmail] = useState("");
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [accountNumber, setAccountNumber] = useState("");
  const [confirmAccount, setConfirmAccount] = useState("");
  const [success, setSuccess] = useState<null | { heading: string; message: string; href?: string }>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api<Workspace>("/api/fitness/trainer/workspace")
      .then((workspace) => {
        setProfile(workspace.profile);
        setEmail(workspace.user.email);
        setLoaded(true);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load your profile."));
  }, []);

  const assessment = useMemo(() => assessTrainerProfile(profile), [profile]);
  const sectionKey = SECTIONS[Math.min(step, SECTIONS.length - 1)][0];

  function patch<K extends keyof TrainerProfessionalData>(key: K, value: TrainerProfessionalData[K]) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  async function save(section: string) {
    setPending(true);
    setError("");
    try {
      const data = section === "payout"
        ? { payout: { ...profile.payout, accountNumber, confirmAccountNumber: confirmAccount } }
        : { [section]: profile[section as keyof TrainerProfessionalData] };
      const result = await api<{ completion: Workspace["completion"] }>("/api/fitness/trainer/profile/section", {
        method: "POST",
        body: JSON.stringify({ section, data }),
      });
      setAccountNumber("");
      setConfirmAccount("");
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this section.");
      return null;
    } finally {
      setPending(false);
    }
  }

  async function submit() {
    const assessment = assessTrainerProfile(profile);
    const hasExcludedCategory =
      isExcludedMartialArtsCategory(profile.categories.primary) ||
      isExcludedMartialArtsCategory(profile.categories.customPrimary);

    if (hasExcludedCategory || !assessment.readyToSubmit) {
      const firstIncompleteIdx = SECTIONS.findIndex(
        ([key]) => assessment.sectionStatus[key] === "incomplete" || (hasExcludedCategory && key === "categories")
      );
      if (firstIncompleteIdx >= 0) {
        setStep(firstIncompleteIdx);
      }
      const issues = [
        ...(hasExcludedCategory
          ? ["Primary Coaching Specialization (Self Defence and Kickboxing belong to Martial Arts)"]
          : []),
        ...assessment.missing,
      ];
      setError(`Please correct the following before submitting: ${issues.slice(0, 4).join(", ")}${issues.length > 4 ? ` (+${issues.length - 4} more)` : ""}.`);
      if (typeof window !== "undefined") {
        const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: prefersReduced ? "auto" : "smooth" });
      }
      return;
    }

    setPending(true);
    setError("");
    try {
      await api("/api/fitness/trainer/profile/section", {
        method: "POST",
        body: JSON.stringify({ section: "declarations", data: { declarations: profile.declarations } }),
      });
      await api("/api/fitness/trainer/profile/submit", { method: "POST" });
      setSuccess({
        heading: "Application Submitted Successfully",
        message: "Your coach profile is pending review. It has not been approved or published.",
        href: "/fitness/trainer/verification-status",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission was rejected.");
    } finally {
      setPending(false);
    }
  }

  if (!loaded) return <p className="text-sm text-muted">Loading your coach profile…</p>;

  const fields = (
    <SectionForm
      section={sectionKey}
      profile={profile}
      email={email}
      patch={patch}
      accountNumber={accountNumber}
      confirmAccount={confirmAccount}
      setAccountNumber={setAccountNumber}
      setConfirmAccount={setConfirmAccount}
      onUpload={async (file, purpose, visibility) => uploadFile(file, purpose, visibility)}
    />
  );

  return (
    <div className="space-y-5">
      <div className="surface p-4">
        <div className="flex items-center justify-between text-xs font-bold">
          <span>Profile completion from saved fields</span>
          <span className="text-[var(--primary-button)]">{assessment.percent}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--rose-soft)]">
          <div className="h-full bg-[var(--primary-button)]" style={{ width: `${assessment.percent}%` }} />
        </div>
        {assessment.missing.length ? <p className="mt-2 text-xs text-muted">Still needed: {assessment.missing.slice(0, 6).join(", ")}{assessment.missing.length > 6 ? "…" : ""}</p> : <p className="mt-2 text-xs text-emerald-700">Required profile information is complete.</p>}
      </div>
      {mode === "wizard" ? (
        <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
          <nav className="surface h-max p-3" aria-label="Onboarding sections">
            {SECTIONS.map(([key, label], index) => (
              <button key={key} type="button" className={`mb-1 block w-full rounded-xl px-3 py-2 text-left text-xs font-semibold ${index === step ? "bg-[var(--rose-soft)] text-[var(--primary-button)]" : "text-[var(--navy)]"}`} onClick={() => setStep(index)}>
                {index + 1}. {label}
                <span className="mt-1 block text-[10px] uppercase tracking-wide text-muted">{assessment.sectionStatus[key] || "incomplete"}</span>
              </button>
            ))}
            <button type="button" className={`block w-full rounded-xl px-3 py-2 text-left text-xs font-semibold ${step === 10 ? "bg-[var(--rose-soft)] text-[var(--primary-button)]" : ""}`} onClick={() => setStep(10)}>11. Final review</button>
          </nav>
          <section className="surface p-5">
            <p className="text-xs font-bold tracking-wide text-[var(--primary-button)]">SECTION {Math.min(step + 1, 11)} OF 11</p>
            <h2 className="mt-1 text-xl font-bold text-[var(--navy)]">{step === 10 ? "Final profile review" : SECTIONS[step][1]}</h2>
            <div className="mt-4">{step === 10 ? <Review profile={profile} email={email} missing={assessment.missing} onEdit={setStep} onChange={(declarations) => patch("declarations", declarations)} /> : fields}</div>
            {error ? <p className="mt-3 text-sm text-red-700" role="alert">{error}</p> : null}
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" disabled={step === 0 || pending} onClick={() => setStep((value) => Math.max(0, value - 1))}>Previous</button>
              {step < 10 ? <button type="button" className="bg-brand" disabled={pending} onClick={async () => { const saved = await save(sectionKey); if (saved) setStep((value) => value + 1); }}>Next</button> : null}
              <button type="button" className="btn-secondary" disabled={pending || step === 10} onClick={async () => { const saved = await save(sectionKey); if (saved) setSuccess({ heading: "Draft saved", message: "You can resume this profile later." }); }}>Save Draft</button>
              <button type="button" className="btn-secondary" disabled={pending || step === 10} onClick={async () => { const saved = await save(sectionKey); if (saved) router.push("/fitness/trainer/verification-status"); }}>Resume Later</button>
              {step === 10 ? <button type="button" className="bg-brand" disabled={pending} onClick={() => void submit()}>{pending ? "Submitting…" : "Submit application"}</button> : null}
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-3">
          {SECTIONS.map(([key, label], index) => (
            <details key={key} className="surface p-4" open={index === 0}>
              <summary className="cursor-pointer text-sm font-bold text-[var(--navy)]">{index + 1}. {label}</summary>
              <div className="mt-4">
                <SectionForm section={key} profile={profile} email={email} patch={patch} accountNumber={accountNumber} confirmAccount={confirmAccount} setAccountNumber={setAccountNumber} setConfirmAccount={setConfirmAccount} onUpload={uploadFile} />
                <button type="button" className="bg-brand mt-3" disabled={pending} onClick={async () => { const saved = await save(key); if (saved) setSuccess({ heading: "Profile changes saved", message: "This section was saved. Other sections were left unchanged." }); }}>Save changes</button>
              </div>
            </details>
          ))}
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
          <Link className="inline-block text-sm font-semibold text-[var(--primary-button)]" href="/fitness/trainer/profile-completion">Open Full 10-Section Wizard</Link>
        </div>
      )}
      <SuccessModal
        isOpen={Boolean(success)}
        heading={success?.heading || ""}
        message={success?.message || ""}
        primaryButtonText="Continue"
        onPrimaryClick={() => {
          const href = success?.href;
          setSuccess(null);
          if (href) router.push(href);
          router.refresh();
        }}
      />
    </div>
  );
}

function Field({
  label,
  required,
  error,
  help,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string | null;
  help?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1">
      <label className="text-xs font-semibold text-[var(--navy)]">
        {label}
        {required ? <span className="text-rose-500 ml-1">*</span> : null}
      </label>
      {children}
      {error ? (
        <p className="text-[11px] font-medium text-rose-600 flex items-center gap-1">
          <span>⚠</span> {error}
        </p>
      ) : help ? (
        <p className="text-[11px] text-muted">{help}</p>
      ) : null}
    </div>
  );
}

const inputClass = (hasError?: boolean) =>
  `rounded-xl border px-3 py-2 text-sm transition outline-none font-normal ${
    hasError
      ? "border-rose-400 bg-rose-50/30 text-rose-900 focus:border-rose-500 focus:ring-1 focus:ring-rose-400"
      : "border-line bg-white text-[var(--navy)] focus:border-[var(--primary-button)] focus:ring-1 focus:ring-[var(--primary-button)]"
  }`;

function SectionForm(props: {
  section: string;
  profile: TrainerProfessionalData;
  email: string;
  patch: <K extends keyof TrainerProfessionalData>(key: K, value: TrainerProfessionalData[K]) => void;
  accountNumber: string;
  confirmAccount: string;
  setAccountNumber: (value: string) => void;
  setConfirmAccount: (value: string) => void;
  onUpload: (file: File, purpose: string, visibility: "PUBLIC" | "PRIVATE") => Promise<string>;
}) {
  const { section, profile, patch } = props;
  const studio = needsStudio(profile);

  if (section === "identity") {
    const identity = profile.identity;
    const nameValid = isPersonName(identity.fullName);
    const phoneValid = isPhone(identity.phone);
    const whatsappValid = !identity.whatsapp || isPhone(identity.whatsapp);
    const expValid = Number.isInteger(identity.experienceYears) && identity.experienceYears >= 0 && identity.experienceYears <= 60;
    const customValid = identity.designation !== "Other" || identity.customDesignation.trim().length >= 2;

    return (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="col-span-full">
          <Field
            label="Profile Photograph"
            required
            error={!identity.photoFileId ? "Profile photo is required." : null}
            help="Upload a clear, professional passport-style photograph (JPEG or PNG, max 10MB)."
          >
            <div className="flex items-center gap-4">
              {identity.photoFileId ? (
                <img
                  src={`/api/media/${identity.photoFileId}`}
                  alt="Profile Preview"
                  className="h-16 w-16 rounded-full object-cover border border-line shadow-sm"
                />
              ) : (
                <div className="h-16 w-16 rounded-full bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-xs text-muted">
                  No Photo
                </div>
              )}
              <input
                className={inputClass(!identity.photoFileId)}
                type="file"
                accept="image/jpeg,image/png"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  patch("identity", { ...identity, photoFileId: await props.onUpload(file, "avatar", "PUBLIC") });
                }}
              />
            </div>
          </Field>
        </div>

        <Field
          label="Full Legal Name"
          required
          error={identity.fullName.trim() && !nameValid ? "Enter your real name (2-80 letters, spaces, hyphens)." : !identity.fullName.trim() ? "Full name is required." : null}
          help="Enter your real full name as printed on your government identity cards."
        >
          <input
            className={inputClass(Boolean(identity.fullName.trim() && !nameValid))}
            placeholder="e.g. Sudeep K V"
            value={identity.fullName}
            onChange={(event) => patch("identity", { ...identity, fullName: event.target.value })}
          />
        </Field>

        <Field
          label="Primary Designation"
          required
          error={!identity.designation ? "Please select your primary fitness designation." : null}
          help="Select the credential title that represents your core coaching identity."
        >
          <select
            className={inputClass(!identity.designation)}
            value={identity.designation}
            onChange={(event) => patch("identity", { ...identity, designation: event.target.value })}
          >
            <option value="">Select your designation</option>
            {DESIGNATIONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>

        {identity.designation === "Other" ? (
          <div className="col-span-full">
            <Field
              label="Custom Designation"
              required
              error={!customValid ? "Custom designation must be at least 2 characters." : null}
              help="Specify your professional title (e.g. Calisthenics Master Coach)."
            >
              <input
                className={inputClass(!customValid)}
                placeholder="Enter custom title"
                value={identity.customDesignation}
                onChange={(event) => patch("identity", { ...identity, customDesignation: event.target.value })}
              />
            </Field>
          </div>
        ) : null}

        <Field
          label="Registered Email"
          help="This is your verified login and communication email address (read-only)."
        >
          <input className={`${inputClass()} bg-slate-50 cursor-not-allowed`} value={props.email} readOnly />
        </Field>

        <Field
          label="Official Contact Phone"
          required
          error={identity.phone && !phoneValid ? "Enter a valid 10-digit mobile number (+91)." : !identity.phone ? "Phone number is required." : null}
          help="Primary contact number used for booking alerts and official communications."
        >
          <input
            className={inputClass(Boolean(identity.phone && !phoneValid))}
            placeholder="e.g. 9876543210"
            value={identity.phone}
            onChange={(event) => patch("identity", { ...identity, phone: event.target.value })}
          />
        </Field>

        <Field
          label="WhatsApp Business / Contact Number"
          error={identity.whatsapp && !whatsappValid ? "Enter a valid 10-digit mobile number." : null}
          help="Optional. Clients can reach you via WhatsApp for consultation support if provided."
        >
          <input
            className={inputClass(Boolean(identity.whatsapp && !whatsappValid))}
            placeholder="e.g. 9876543210 (optional)"
            value={identity.whatsapp}
            onChange={(event) => patch("identity", { ...identity, whatsapp: event.target.value })}
          />
        </Field>

        <Field
          label="Years of Experience"
          required
          error={!expValid ? "Experience must be a positive integer between 0 and 60." : null}
          help="Total years of professional fitness training or coaching experience."
        >
          <input
            className={inputClass(!expValid)}
            type="number"
            min={0}
            max={60}
            value={identity.experienceYears}
            onChange={(event) => patch("identity", { ...identity, experienceYears: Number(event.target.value) })}
          />
        </Field>

        <Field
          label="Primary Certification / Registration ID"
          help="Optional. Your master fitness registration ID (e.g. ACE-123456, REPs India ID)."
        >
          <input
            className={inputClass()}
            placeholder="e.g. ACE-10928374 or REPs-IN-9821"
            value={identity.certificationRegistrationId}
            onChange={(event) => patch("identity", { ...identity, certificationRegistrationId: event.target.value })}
          />
        </Field>
      </div>
    );
  }

  if (section === "location") {
    const location = profile.location;
    const states = getStates(location.country || "India");
    const cities = getDistricts(location.country || "India", location.state);

    const studioNameValid = !studio || location.studioName.trim().length >= 2;
    const addressValid = !studio || location.address.trim().length >= 8;
    const countryValid = !studio || Boolean(location.country.trim());
    const stateValid = !studio || Boolean(location.state.trim());
    const cityValid = !studio || Boolean(location.city.trim());
    const pinValid = !studio || validatePincodeForCountry(location.country || "India", location.pinCode);

    return (
      <div className="grid gap-4">
        {!studio ? (
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-800">
            ℹ You have currently selected <strong>Online-only delivery</strong> in Target Audience. Studio address is optional. If you offer in-studio personal training or gym classes, physical studio details are mandatory.
          </div>
        ) : (
          <p className="text-xs text-muted">
            Provide the verified physical location of your gym, studio, or coaching facility. Clients will see this address and map pin for in-person bookings.
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="Studio or Gym Name"
            required={studio}
            error={studio && !studioNameValid ? "Studio name must be at least 2 characters." : null}
            help="Name of your physical fitness centre or gym studio."
          >
            <input
              className={inputClass(studio && !studioNameValid)}
              placeholder="e.g. Gold's Gym JP Nagar or Cult Studio"
              value={location.studioName}
              onChange={(event) => patch("location", { ...location, studioName: event.target.value })}
            />
          </Field>

          <Field
            label="Country"
            required={studio}
            error={studio && !countryValid ? "Country is required." : null}
            help="Country where your studio is physically based."
          >
            <input
              className={inputClass(studio && !countryValid)}
              value={location.country}
              onChange={(event) => patch("location", { ...location, country: event.target.value, state: "", city: "" })}
            />
          </Field>

          <Field
            label="State / Union Territory"
            required={studio}
            error={studio && !stateValid ? "Please select your state." : null}
            help="Select the state or territory of the studio."
          >
            <select
              className={inputClass(studio && !stateValid)}
              value={location.state}
              onChange={(event) => patch("location", { ...location, state: event.target.value, city: "" })}
            >
              <option value="">Select State</option>
              {states.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="City / District"
            required={studio}
            error={studio && !cityValid ? "Please select your city." : null}
            help="Select the city or district where the studio is located."
          >
            <select
              className={inputClass(studio && !cityValid)}
              value={location.city}
              onChange={(event) => patch("location", { ...location, city: event.target.value })}
            >
              <option value="">Select City / District</option>
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </Field>

          <div className="col-span-full">
            <Field
              label="Street Address"
              required={studio}
              error={studio && !addressValid ? "Address must be at least 8 characters with door/building number." : null}
              help="Complete physical street address, building/floor number, and cross street."
            >
              <input
                className={inputClass(studio && !addressValid)}
                placeholder="e.g. #42, 2nd Floor, 15th Main Road, 4th Phase"
                value={location.address}
                onChange={(event) => patch("location", { ...location, address: event.target.value })}
              />
            </Field>
          </div>

          <Field
            label="Locality / Neighborhood"
            help="Area name or neighborhood (e.g. JP Nagar, Indiranagar, HSR Layout)."
          >
            <input
              className={inputClass()}
              placeholder="e.g. Bilekahalli"
              value={location.locality}
              onChange={(event) => patch("location", { ...location, locality: event.target.value })}
            />
          </Field>

          <Field
            label="Postal PIN Code"
            required={studio}
            error={studio && !pinValid ? "Enter a valid 6-digit Indian PIN code." : null}
            help="6-digit postal code of the studio area."
          >
            <input
              className={inputClass(studio && !pinValid)}
              placeholder="e.g. 560076"
              maxLength={6}
              value={location.pinCode}
              onChange={(event) => patch("location", { ...location, pinCode: event.target.value })}
            />
          </Field>

          <Field
            label="Prominent Landmark"
            help="Helpful landmark for directions (e.g. Opposite Vega City Mall, Behind Apollo Hospital)."
          >
            <input
              className={inputClass()}
              placeholder="e.g. Near Vega City Mall"
              value={location.landmark}
              onChange={(event) => patch("location", { ...location, landmark: event.target.value })}
            />
          </Field>

          <Field
            label="Google Maps URL"
            help="Direct Google Maps share link or coordinates URL."
          >
            <input
              className={inputClass()}
              placeholder="https://maps.google.com/?q=..."
              value={location.mapsUrl}
              onChange={(event) => patch("location", { ...location, mapsUrl: event.target.value })}
            />
          </Field>
        </div>

        <div className="mt-2 rounded-xl border border-line bg-slate-50/50 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--navy)] mb-1">Interactive Google Map Location Picker</p>
          <p className="text-xs text-muted mb-3">Click below to search address, use current GPS coordinates, or pick a precise pinpoint on Google Maps.</p>
          <ClinicMapPicker
            latitude={null}
            longitude={null}
            mapAddress={location.address}
            googleMapsUrl={location.mapsUrl}
            title="Locate Studio on Map"
            emptyLabel="Click to search address or pick location with Google Maps."
            onSelect={(loc) => {
              patch("location", {
                ...location,
                address: location.address || loc.mapAddress,
                mapsUrl: loc.googleMapsUrl || `https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`,
              });
            }}
          />
        </div>
      </div>
    );
  }

  if (section === "categories") {
    const categories = profile.categories;
    const primarySelected = Boolean(primaryCategory(profile));
    const allCategories = [primaryCategory(profile), ...categories.additional].filter(Boolean);
    const hasDuplicates = new Set(allCategories).size !== allCategories.length;

    function toggle(item: string) {
      if (item === categories.primary) return;
      const additional = categories.additional.includes(item)
        ? categories.additional.filter((value) => value !== item)
        : [...categories.additional, item];
      patch("categories", { ...categories, additional });
    }

    return (
      <div className="grid gap-4">
        <Field
          label="Primary Coaching Specialization"
          required
          error={!primarySelected ? "Please select your primary coaching specialization." : null}
          help="Your primary discipline (e.g. Yoga, Strength Training, Zumba, HIIT)."
        >
          <select
            className={inputClass(!primarySelected)}
            value={categories.primary}
            onChange={(event) =>
              patch("categories", {
                ...categories,
                primary: event.target.value,
                additional: categories.additional.filter((item) => item !== event.target.value),
              })
            }
          >
            <option value="">Select Specialization</option>
            {COACHING_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>

        {categories.primary === "Other" ? (
          <Field
            label="Custom Specialization"
            required
            error={!categories.customPrimary.trim() ? "Specify your custom specialization." : null}
            help="Name your specialized coaching category (e.g. Aerial Silk, Kettlebell Specialist)."
          >
            <input
              className={inputClass(!categories.customPrimary.trim())}
              placeholder="e.g. Aerial Yoga"
              value={categories.customPrimary}
              onChange={(event) => patch("categories", { ...categories, customPrimary: event.target.value })}
            />
          </Field>
        ) : null}

        <div>
          <label className="text-xs font-semibold text-[var(--navy)] block mb-1">
            Additional Secondary Specializations (Optional)
          </label>
          <p className="text-xs text-muted mb-2">Click to select other disciplines you are certified or experienced in:</p>
          <div className="flex flex-wrap gap-2">
            {COACHING_CATEGORIES.filter((item) => item !== categories.primary).map((item) => (
              <button
                type="button"
                key={item}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  categories.additional.includes(item)
                    ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)] shadow-xs"
                    : "border-line bg-white hover:border-slate-400 text-slate-700"
                }`}
                onClick={() => toggle(item)}
              >
                {categories.additional.includes(item) ? "✓ " : "+ "}
                {item}
              </button>
            ))}
          </div>
          {hasDuplicates ? <p className="mt-2 text-xs font-medium text-rose-600">Duplicate specializations selected.</p> : null}
        </div>

        <Field
          label="Relevant Professional Expertise & Methodology"
          help="Describe your coaching certifications, credentials, techniques, and equipment you specialize in (max 500 characters)."
        >
          <textarea
            className={inputClass()}
            rows={3}
            maxLength={500}
            placeholder="e.g. Specializing in functional hypertrophy, postural correction, kettlebell conditioning, and breathing techniques."
            value={categories.expertise}
            onChange={(event) => patch("categories", { ...categories, expertise: event.target.value })}
          />
        </Field>
        <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
          ⚠ <strong>Compliance Notice:</strong> Do not make unsupported medical or curative treatment claims (e.g. curing chronic illnesses, medical diagnostics).
        </p>
      </div>
    );
  }

  if (section === "audience") {
    const audience = profile.audience;
    const hasGroups = audience.groups.length > 0;
    const hasDelivery = audience.delivery.length > 0;
    const kidsSelected = audience.groups.includes("Kids / Teens");
    const otherSelected = audience.groups.includes("Other");

    return (
      <div className="grid gap-4">
        <div>
          <label className="text-xs font-semibold text-[var(--navy)] block mb-1">
            Target Audience <span className="text-rose-500">*</span>
          </label>
          <p className="text-xs text-muted mb-2">Select the groups of clients you actively coach (at least one is required):</p>
          <div className="flex flex-wrap gap-2">
            {AUDIENCES.map((item) => (
              <button
                type="button"
                key={item}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  audience.groups.includes(item)
                    ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                    : "border-line bg-white hover:border-slate-400 text-slate-700"
                }`}
                onClick={() =>
                  patch("audience", {
                    ...audience,
                    groups: audience.groups.includes(item)
                      ? audience.groups.filter((value) => value !== item)
                      : [...audience.groups, item],
                  })
                }
              >
                {audience.groups.includes(item) ? "✓ " : "+ "}
                {item}
              </button>
            ))}
          </div>
          {!hasGroups ? <p className="mt-1.5 text-[11px] font-medium text-rose-600">Please select at least one target audience group.</p> : null}
        </div>

        <div>
          <label className="text-xs font-semibold text-[var(--navy)] block mb-1">
            Coaching Delivery Modes <span className="text-rose-500">*</span>
          </label>
          <p className="text-xs text-muted mb-2">How do you deliver training sessions? Select all that apply:</p>
          <div className="flex flex-wrap gap-2">
            {DELIVERY_MODES.map((item) => (
              <button
                type="button"
                key={item}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  audience.delivery.includes(item)
                    ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                    : "border-line bg-white hover:border-slate-400 text-slate-700"
                }`}
                onClick={() =>
                  patch("audience", {
                    ...audience,
                    delivery: audience.delivery.includes(item)
                      ? audience.delivery.filter((value) => value !== item)
                      : [...audience.delivery, item],
                  })
                }
              >
                {audience.delivery.includes(item) ? "✓ " : "+ "}
                {item}
              </button>
            ))}
          </div>
          {!hasDelivery ? <p className="mt-1.5 text-[11px] font-medium text-rose-600">Please select at least one delivery mode.</p> : null}
        </div>

        {kidsSelected ? (
          <div className="rounded-xl border border-amber-300 bg-amber-50/60 p-3">
            <label className="flex items-start gap-2.5 text-xs font-semibold text-amber-900 cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 rounded border-amber-400 text-[var(--primary-button)] focus:ring-amber-500"
                checked={audience.minorSafeguarding}
                onChange={(event) => patch("audience", { ...audience, minorSafeguarding: event.target.checked })}
              />
              <span>
                I agree to verify guardian consent and enforce strict child safety and safeguarding protocols before any training session involving minors under 18 years old. <span className="text-rose-600">*</span>
              </span>
            </label>
            {!audience.minorSafeguarding ? (
              <p className="mt-1 text-[11px] font-semibold text-rose-600 pl-6">Minor safeguarding acknowledgement is required when coaching Kids/Teens.</p>
            ) : null}
          </div>
        ) : null}

        {otherSelected ? (
          <Field
            label="Custom Audience Details"
            required
            error={audience.customAudience.trim().length < 2 ? "Please specify your custom audience." : null}
            help="Detail any specific demographic or specialized audience you serve."
          >
            <input
              className={inputClass(audience.customAudience.trim().length < 2)}
              placeholder="e.g. Senior citizens, competitive athletes, post-rehab"
              value={audience.customAudience}
              onChange={(event) => patch("audience", { ...audience, customAudience: event.target.value })}
            />
          </Field>
        ) : null}
      </div>
    );
  }

  if (section === "amenities") {
    const amenities = profile.amenities;
    const isOnline = onlineOnly(profile);

    return (
      <div className="grid gap-4">
        {isOnline ? (
          <label className="flex items-center gap-2 text-xs font-semibold text-[var(--navy)] bg-slate-50 border border-line p-3 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={amenities.notApplicable}
              onChange={(event) => patch("amenities", { ...amenities, notApplicable: event.target.checked })}
            />
            Not applicable — I deliver coaching exclusively online.
          </label>
        ) : (
          <p className="text-xs text-muted">
            Select physical studio amenities that are genuinely available on-site for your students and clients:
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {AMENITIES.map((item) => (
            <button
              type="button"
              key={item}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                amenities.selected.includes(item)
                  ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                  : "border-line bg-white hover:border-slate-400 text-slate-700"
              }`}
              onClick={() =>
                patch("amenities", {
                  ...amenities,
                  selected: amenities.selected.includes(item)
                    ? amenities.selected.filter((value) => value !== item)
                    : [...amenities.selected, item],
                })
              }
            >
              {amenities.selected.includes(item) ? "✓ " : "+ "}
              {item}
            </button>
          ))}
        </div>

        <Field
          label="Other Studio Amenities"
          help="Optional. Specify any unique amenities not listed above (e.g. Steam room, Cafe, Ice bath)."
        >
          <input
            className={inputClass()}
            placeholder="e.g. Steam room, Olympic lifting platform"
            value={amenities.other}
            onChange={(event) => patch("amenities", { ...amenities, other: event.target.value })}
          />
        </Field>
      </div>
    );
  }

  if (section === "availability") {
    const availability = profile.availability;
    const enabledDays = WEEK_DAYS.filter((day) => availability.days[day]?.enabled);
    const hasEnabledDay = enabledDays.length > 0;

    return (
      <div className="grid gap-4">
        <div>
          <label className="text-xs font-semibold text-[var(--navy)] block mb-1">
            Weekly Working Days & Shift Timings <span className="text-rose-500">*</span>
          </label>
          <p className="text-xs text-muted mb-2">Enable at least one active coaching day and configure your working shift hours:</p>
          {!hasEnabledDay ? <p className="mb-2 text-[11px] font-semibold text-rose-600">Please enable at least one working day.</p> : null}
        </div>

        {WEEK_DAYS.map((day) => {
          const schedule = availability.days[day];
          let shiftError: string | null = null;
          let breakError: string | null = null;

          if (schedule.enabled) {
            for (const shift of schedule.shifts) {
              const start = parseClock(shift.start);
              const end = parseClock(shift.end);
              if (start === null || end === null || end <= start) {
                shiftError = "Closing time must be later than opening time.";
              }
            }
            if (schedule.breakStart || schedule.breakEnd) {
              const bStart = parseClock(schedule.breakStart);
              const bEnd = parseClock(schedule.breakEnd);
              if (bStart === null || bEnd === null || bEnd <= bStart) {
                breakError = "Break end time must be later than break start time.";
              } else {
                const inside = schedule.shifts.some((shift) => {
                  const s = parseClock(shift.start);
                  const e = parseClock(shift.end);
                  return s !== null && e !== null && bStart >= s && bEnd <= e;
                });
                if (!inside) {
                  breakError = "Break must fall completely inside one of your active shift windows.";
                }
              }
            }
          }

          return (
            <div
              key={day}
              className={`rounded-xl border p-3.5 transition ${
                schedule.enabled ? "border-slate-300 bg-white shadow-xs" : "border-line bg-slate-50/50"
              }`}
            >
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2.5 text-xs font-bold text-[var(--navy)] cursor-pointer">
                  <input
                    type="checkbox"
                    className="rounded border-slate-300 text-[var(--primary-button)] focus:ring-[var(--primary-button)]"
                    checked={schedule.enabled}
                    onChange={(event) =>
                      patch("availability", {
                        ...availability,
                        days: {
                          ...availability.days,
                          [day]: {
                            ...schedule,
                            enabled: event.target.checked,
                            shifts: schedule.shifts.length ? schedule.shifts : [{ start: "06:00", end: "10:00" }],
                          },
                        },
                      })
                    }
                  />
                  <span>{day}</span>
                </label>
                <span className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full ${schedule.enabled ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"}`}>
                  {schedule.enabled ? "Open" : "Closed"}
                </span>
              </div>

              {schedule.enabled ? (
                <div className="mt-3 space-y-3 pt-3 border-t border-line">
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold text-muted">Daily Working Shifts ({schedule.shifts.length})</p>
                    {schedule.shifts.map((shift, sIndex) => (
                      <div key={sIndex} className="flex flex-wrap items-end gap-3">
                        <Field label={sIndex === 0 ? "Morning / Shift Opens" : `Shift ${sIndex + 1} Opens`}>
                          <input
                            className={inputClass()}
                            type="time"
                            value={shift.start || ""}
                            onChange={(event) => {
                              const nextShifts = [...schedule.shifts];
                              nextShifts[sIndex] = { ...shift, start: event.target.value };
                              patch("availability", {
                                ...availability,
                                days: { ...availability.days, [day]: { ...schedule, shifts: nextShifts } },
                              });
                            }}
                          />
                        </Field>
                        <Field label={sIndex === 0 ? "Closes" : `Shift ${sIndex + 1} Closes`}>
                          <input
                            className={inputClass()}
                            type="time"
                            value={shift.end || ""}
                            onChange={(event) => {
                              const nextShifts = [...schedule.shifts];
                              nextShifts[sIndex] = { ...shift, end: event.target.value };
                              patch("availability", {
                                ...availability,
                                days: { ...availability.days, [day]: { ...schedule, shifts: nextShifts } },
                              });
                            }}
                          />
                        </Field>
                        {schedule.shifts.length > 1 ? (
                          <button
                            type="button"
                            className="mb-2 text-xs font-semibold text-rose-600 hover:underline"
                            onClick={() => {
                              const nextShifts = schedule.shifts.filter((_, idx) => idx !== sIndex);
                              patch("availability", {
                                ...availability,
                                days: { ...availability.days, [day]: { ...schedule, shifts: nextShifts } },
                              });
                            }}
                          >
                            Remove Shift
                          </button>
                        ) : null}
                      </div>
                    ))}
                    {shiftError ? <p className="text-[11px] font-medium text-rose-600">⚠ {shiftError}</p> : null}

                    {schedule.shifts.length < 3 ? (
                      <button
                        type="button"
                        className="text-xs font-semibold text-[var(--primary-button)] hover:underline inline-block mt-1"
                        onClick={() => {
                          patch("availability", {
                            ...availability,
                            days: {
                              ...availability.days,
                              [day]: {
                                ...schedule,
                                shifts: [...schedule.shifts, { start: "16:00", end: "20:00" }],
                              },
                            },
                          });
                        }}
                      >
                        + Add another shift window (e.g. Evening shift)
                      </button>
                    ) : null}
                  </div>

                  <div className="grid gap-3 pt-2 border-t border-line md:grid-cols-2">
                    <Field label="Break Start (Optional)" help="Start time of lunch/rest break.">
                      <input
                        className={inputClass(Boolean(breakError))}
                        type="time"
                        value={schedule.breakStart || ""}
                        onChange={(event) =>
                          patch("availability", {
                            ...availability,
                            days: { ...availability.days, [day]: { ...schedule, breakStart: event.target.value } },
                          })
                        }
                      />
                    </Field>
                    <Field label="Break End (Optional)" help="End time of lunch/rest break.">
                      <input
                        className={inputClass(Boolean(breakError))}
                        type="time"
                        value={schedule.breakEnd || ""}
                        onChange={(event) =>
                          patch("availability", {
                            ...availability,
                            days: { ...availability.days, [day]: { ...schedule, breakEnd: event.target.value } },
                          })
                        }
                      />
                    </Field>
                  </div>
                  {breakError ? <p className="text-[11px] font-medium text-rose-600">⚠ {breakError}</p> : null}
                </div>
              ) : null}
            </div>
          );
        })}

        <div className="grid gap-4 md:grid-cols-3">
          <Field
            label="Session Duration (Minutes)"
            required
            error={availability.sessionMinutes < 15 || availability.sessionMinutes > 180 ? "Duration must be between 15 and 180 minutes." : null}
            help="Standard duration per 1-on-1 coaching session (e.g. 60 mins)."
          >
            <input
              className={inputClass(availability.sessionMinutes < 15 || availability.sessionMinutes > 180)}
              type="number"
              min={15}
              max={180}
              value={availability.sessionMinutes}
              onChange={(event) => patch("availability", { ...availability, sessionMinutes: Number(event.target.value) })}
            />
          </Field>

          <Field
            label="Buffer Between Sessions"
            required
            error={availability.bufferMinutes < 0 || availability.bufferMinutes > 60 ? "Buffer must be between 0 and 60 minutes." : null}
            help="Rest/prep buffer time between back-to-back sessions (e.g. 10 mins)."
          >
            <input
              className={inputClass(availability.bufferMinutes < 0 || availability.bufferMinutes > 60)}
              type="number"
              min={0}
              max={60}
              value={availability.bufferMinutes}
              onChange={(event) => patch("availability", { ...availability, bufferMinutes: Number(event.target.value) })}
            />
          </Field>

          <Field
            label="Advance Booking Window (Days)"
            required
            error={availability.advanceBookingDays < 1 || availability.advanceBookingDays > 180 ? "Window must be between 1 and 180 days." : null}
            help="How far into the future clients can book your sessions (e.g. 14 days)."
          >
            <input
              className={inputClass(availability.advanceBookingDays < 1 || availability.advanceBookingDays > 180)}
              type="number"
              min={1}
              max={180}
              value={availability.advanceBookingDays}
              onChange={(event) => patch("availability", { ...availability, advanceBookingDays: Number(event.target.value) })}
            />
          </Field>
        </div>

        <Field
          label="Blocked Dates"
          help="Select individual dates or a date range from the calendar when you are unavailable."
        >
          <BlockedDatesCalendarPicker
            blockedDates={availability.blockedDates}
            onChange={(nextDates) =>
              patch("availability", {
                ...availability,
                blockedDates: nextDates,
              })
            }
          />
        </Field>

        <div className="rounded-xl border border-line bg-slate-50/50 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--navy)]">Scheduled Leaves & Time-Off</span>
              <p className="text-xs text-muted">Block out multiday vacations or personal leave.</p>
            </div>
            <button
              type="button"
              className="text-xs font-semibold text-[var(--primary-button)] hover:underline"
              onClick={() => {
                const today = new Date().toISOString().slice(0, 10);
                patch("availability", {
                  ...availability,
                  leaves: [...availability.leaves, { from: today, to: today, reason: "" }],
                });
              }}
            >
              + Add Leave Period
            </button>
          </div>

          {availability.leaves.map((leave, idx) => (
            <div key={idx} className="flex flex-wrap items-end gap-3 pt-3 border-t border-line">
              <Field label="From Date">
                <input
                  className={inputClass()}
                  type="date"
                  value={leave.from}
                  onChange={(e) => {
                    const nextLeaves = [...availability.leaves];
                    nextLeaves[idx] = { ...leave, from: e.target.value };
                    patch("availability", { ...availability, leaves: nextLeaves });
                  }}
                />
              </Field>
              <Field label="To Date">
                <input
                  className={inputClass(leave.to < leave.from)}
                  type="date"
                  value={leave.to}
                  onChange={(e) => {
                    const nextLeaves = [...availability.leaves];
                    nextLeaves[idx] = { ...leave, to: e.target.value };
                    patch("availability", { ...availability, leaves: nextLeaves });
                  }}
                />
              </Field>
              <Field label="Reason (Optional)">
                <input
                  className={inputClass()}
                  placeholder="e.g. Annual Vacation"
                  value={leave.reason}
                  onChange={(e) => {
                    const nextLeaves = [...availability.leaves];
                    nextLeaves[idx] = { ...leave, reason: e.target.value };
                    patch("availability", { ...availability, leaves: nextLeaves });
                  }}
                />
              </Field>
              <button
                type="button"
                className="mb-2 text-xs font-semibold text-rose-600 hover:underline"
                onClick={() => {
                  patch("availability", {
                    ...availability,
                    leaves: availability.leaves.filter((_, lIdx) => lIdx !== idx),
                  });
                }}
              >
                Remove
              </button>
            </div>
          ))}
          {availability.leaves.length === 0 ? <p className="text-xs text-muted">No scheduled leaves added.</p> : null}
        </div>
      </div>
    );
  }

  if (section === "bio") {
    const bio = profile.bio;
    const shortValid = bio.short.trim().length >= 40 && bio.short.trim().length <= 280;
    const detailedValid = bio.detailed.trim().length >= 80 && bio.detailed.trim().length <= 4000;
    const philValid = bio.philosophy.trim().length >= 20 && bio.philosophy.trim().length <= 2000;
    const quoteValid = bio.quote.trim().length <= 180;

    return (
      <div className="grid gap-4">
        <Field
          label="Short Professional Bio"
          required
          error={!shortValid ? `Short bio must be between 40 and 280 characters (${bio.short.trim().length}/280).` : null}
          help="Concise summary shown on search cards and coach preview badges (min 40 characters)."
        >
          <textarea
            className={inputClass(!shortValid)}
            rows={2}
            maxLength={280}
            placeholder="e.g. Certified strength coach with 6+ years transforming lives through functional hypertrophy, core stability, and habit coaching."
            value={bio.short}
            onChange={(event) => patch("bio", { ...bio, short: event.target.value })}
          />
        </Field>

        <Field
          label="Detailed Biography & Journey"
          required
          error={!detailedValid ? `Detailed biography must be between 80 and 4000 characters (${bio.detailed.trim().length}/4000).` : null}
          help="Tell your athletic background, coaching milestones, credentials, and achievements (min 80 characters)."
        >
          <textarea
            className={inputClass(!detailedValid)}
            rows={5}
            maxLength={4000}
            placeholder="Share your full journey, experience with past clients, specialized workshops conducted, and coaching history."
            value={bio.detailed}
            onChange={(event) => patch("bio", { ...bio, detailed: event.target.value })}
          />
        </Field>

        <Field
          label="Coaching Philosophy"
          required
          error={!philValid ? `Philosophy must be between 20 and 2000 characters (${bio.philosophy.trim().length}/2000).` : null}
          help="What is your core training philosophy? (e.g. Progressive overload, injury prevention, sustainability)."
        >
          <textarea
            className={inputClass(!philValid)}
            rows={3}
            maxLength={2000}
            placeholder="e.g. Fitness is a lifelong discipline built on consistency, proper mechanics, and progressive mastery rather than extreme fads."
            value={bio.philosophy}
            onChange={(event) => patch("bio", { ...bio, philosophy: event.target.value })}
          />
        </Field>

        <Field
          label="Personal Motivational Quote"
          error={!quoteValid ? `Quote cannot exceed 180 characters (${bio.quote.trim().length}/180).` : null}
          help="Optional. A motivational motto displayed on your profile card (max 180 characters)."
        >
          <input
            className={inputClass(!quoteValid)}
            maxLength={180}
            placeholder="e.g. Master the fundamentals and the results will follow."
            value={bio.quote}
            onChange={(event) => patch("bio", { ...bio, quote: event.target.value })}
          />
        </Field>
      </div>
    );
  }

  if (section === "payout") {
    const payout = profile.payout;
    const ifscValid = !payout.ifsc || isIfsc(payout.ifsc);
    const upiValid = !payout.upiId || isUpi(payout.upiId);

    return (
      <div className="grid gap-4">
        <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3.5 text-xs text-blue-900 space-y-1">
          <p className="font-bold">🔒 Bank Account & Payout Safeguard</p>
          <p>
            Live payouts are managed via secure payment rails. For your security, full bank account numbers are never stored in plain text. You may choose to defer entering bank details during onboarding, or provide verified details now.
          </p>
        </div>

        <label className="flex items-center gap-2.5 text-xs font-semibold text-[var(--navy)] bg-slate-50 border border-line p-3 rounded-xl cursor-pointer">
          <input
            type="checkbox"
            className="rounded border-slate-300 text-[var(--primary-button)] focus:ring-[var(--primary-button)]"
            checked={payout.deferred}
            onChange={(event) => patch("payout", { ...payout, deferred: event.target.checked })}
          />
          <span>I choose to defer bank payout details until account verification is complete.</span>
        </label>

        {!payout.deferred ? (
          <div className="grid gap-4 md:grid-cols-2 pt-2 border-t border-line">
            <Field
              label="Bank Name"
              required
              error={!payout.bankName.trim() ? "Bank name is required." : null}
              help="Full name of your bank (e.g. State Bank of India, HDFC Bank)."
            >
              <input
                className={inputClass(!payout.bankName.trim())}
                placeholder="e.g. HDFC Bank"
                value={payout.bankName}
                onChange={(event) => patch("payout", { ...payout, bankName: event.target.value })}
              />
            </Field>

            <Field
              label="Account Holder Name"
              required
              error={!payout.accountHolder.trim() ? "Account holder name is required." : null}
              help="Name exactly as printed on your bank passbook/statement."
            >
              <input
                className={inputClass(!payout.accountHolder.trim())}
                placeholder="e.g. Sudeep K V"
                value={payout.accountHolder}
                onChange={(event) => patch("payout", { ...payout, accountHolder: event.target.value })}
              />
            </Field>

            <Field
              label="Bank Account Number"
              required
              help="Enter your complete account number."
            >
              <input
                className={inputClass()}
                type="password"
                placeholder="Enter account number"
                value={props.accountNumber}
                onChange={(event) => props.setAccountNumber(event.target.value)}
                autoComplete="off"
              />
            </Field>

            <Field
              label="Confirm Bank Account Number"
              required
              error={props.accountNumber && props.confirmAccount && props.accountNumber !== props.confirmAccount ? "Account numbers do not match." : null}
              help="Re-enter your account number for verification."
            >
              <input
                className={inputClass(Boolean(props.accountNumber && props.confirmAccount && props.accountNumber !== props.confirmAccount))}
                placeholder="Re-enter account number"
                value={props.confirmAccount}
                onChange={(event) => props.setConfirmAccount(event.target.value)}
                autoComplete="off"
              />
            </Field>

            <Field
              label="Bank IFSC Code"
              required
              error={payout.ifsc && !ifscValid ? "Enter a valid 11-character Indian IFSC code (e.g. HDFC0001234)." : !payout.ifsc ? "IFSC code is required." : null}
              help="11-character alphanumeric code found on your chequebook/passbook."
            >
              <input
                className={inputClass(Boolean(payout.ifsc && !ifscValid))}
                placeholder="e.g. HDFC0001234"
                maxLength={11}
                value={payout.ifsc}
                onChange={(event) => patch("payout", { ...payout, ifsc: event.target.value.toUpperCase() })}
              />
            </Field>

            <Field
              label="Account Type"
              required
              error={!payout.accountType ? "Select your account type." : null}
              help="Savings or Current account."
            >
              <select
                className={inputClass(!payout.accountType)}
                value={payout.accountType}
                onChange={(event) => patch("payout", { ...payout, accountType: event.target.value })}
              >
                <option value="">Select Account Type</option>
                <option value="SAVINGS">Savings Account</option>
                <option value="CURRENT">Current Account</option>
              </select>
            </Field>
          </div>
        ) : null}

        <Field
          label="UPI ID / VPA (Optional)"
          error={payout.upiId && !upiValid ? "Enter a valid UPI ID (e.g. name@okhdfcbank or phone@upi)." : null}
          help="Optional UPI ID for instantaneous micro-payouts."
        >
          <input
            className={inputClass(Boolean(payout.upiId && !upiValid))}
            placeholder="e.g. trainer@upi"
            value={payout.upiId}
            onChange={(event) => patch("payout", { ...payout, upiId: event.target.value })}
          />
        </Field>

        <p className="text-[11px] text-muted">
          Current stored account reference: <strong>{payout.accountLast4 ? `•••• ${payout.accountLast4}` : "None (Deferred)"}</strong>
        </p>
      </div>
    );
  }

  if (section === "documents") {
    const documents = profile.documents;
    const hasGovId = Boolean(documents.governmentIdFileId);
    const hasCerts = documents.certifications.length > 0;

    return (
      <div className="grid gap-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-700">
          🔒 <strong>Confidentiality Notice:</strong> Uploaded identification and verification certificates remain strictly private and accessible only to administrators for credential review.
        </div>

        <Field
          label="Government Identity Proof (Aadhaar / Passport / Driving License)"
          required
          error={!hasGovId ? "Government identity document is required." : null}
          help="Upload a clear scan or photo of your government-issued ID (PDF, JPG, PNG, max 10MB)."
        >
          <div className="flex items-center gap-3">
            <input
              className={inputClass(!hasGovId)}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                patch("documents", { ...documents, governmentIdFileId: await props.onUpload(file, "verification", "PRIVATE") });
              }}
            />
          </div>
          {hasGovId ? (
            <p className="mt-1 text-xs text-emerald-700 font-semibold flex items-center gap-1">
              <span>✓</span> Government ID document uploaded successfully.
            </p>
          ) : null}
        </Field>

        <div className="space-y-3 pt-3 border-t border-line">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--navy)]">Fitness Coaching Certifications</span>
              <p className="text-xs text-muted">Attach at least one coaching certification or diploma <span className="text-rose-500">*</span></p>
            </div>
            <button
              type="button"
              className="text-xs font-semibold text-[var(--primary-button)] hover:underline"
              onClick={() =>
                patch("documents", {
                  ...documents,
                  certifications: [
                    ...documents.certifications,
                    {
                      id: `cert-${Date.now()}`,
                      name: "",
                      organization: "",
                      registrationId: "",
                      issueDate: "",
                      expiryDate: "",
                      fileId: "",
                    },
                  ],
                })
              }
            >
              + Add Another Certification
            </button>
          </div>

          {!hasCerts ? (
            <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-3">
              ⚠ At least one valid certification is required for platform onboarding. Click &quot;+ Add Another Certification&quot; below.
            </p>
          ) : null}

          {documents.certifications.map((cert, index) => {
            const certNameValid = cert.name.trim().length >= 2;
            const certOrgValid = cert.organization.trim().length >= 2;
            const certFileValid = Boolean(cert.fileId);
            const datesValid = !cert.issueDate || !cert.expiryDate || cert.expiryDate >= cert.issueDate;

            return (
              <div key={cert.id} className="rounded-xl border border-slate-300 bg-white p-4 space-y-3 shadow-xs">
                <div className="flex items-center justify-between border-b border-line pb-2">
                  <span className="text-xs font-bold text-[var(--navy)]">Certification #{index + 1}</span>
                  <button
                    type="button"
                    className="text-xs font-semibold text-rose-600 hover:underline"
                    onClick={() =>
                      patch("documents", {
                        ...documents,
                        certifications: documents.certifications.filter((_, item) => item !== index),
                      })
                    }
                  >
                    Remove Certification
                  </button>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <Field
                    label="Certificate / Course Name"
                    required
                    error={!certNameValid ? "Certificate name is required (min 2 chars)." : null}
                    help="e.g. Certified Personal Trainer (CPT), 200-Hour RYT Yoga Teacher"
                  >
                    <input
                      className={inputClass(!certNameValid)}
                      placeholder="e.g. Certified Personal Trainer (CPT)"
                      value={cert.name}
                      onChange={(event) => updateCert(index, { name: event.target.value })}
                    />
                  </Field>

                  <Field
                    label="Issuing Organization"
                    required
                    error={!certOrgValid ? "Issuing organization is required (min 2 chars)." : null}
                    help="e.g. ACE, NASM, ISSA, Yoga Alliance, K11"
                  >
                    <input
                      className={inputClass(!certOrgValid)}
                      placeholder="e.g. ACE (American Council on Exercise)"
                      value={cert.organization}
                      onChange={(event) => updateCert(index, { organization: event.target.value })}
                    />
                  </Field>

                  <Field label="Certificate / Credential ID" help="Optional registration or credential verification number.">
                    <input
                      className={inputClass()}
                      placeholder="e.g. ACE-CPT-982341"
                      value={cert.registrationId}
                      onChange={(event) => updateCert(index, { registrationId: event.target.value })}
                    />
                  </Field>

                  <Field
                    label="Certificate Document (PDF/JPG/PNG)"
                    required
                    error={!certFileValid ? "Upload the certificate document file." : null}
                    help="Upload certificate scan."
                  >
                    <input
                      className={inputClass(!certFileValid)}
                      type="file"
                      accept="application/pdf,image/jpeg,image/png"
                      onChange={async (event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        updateCert(index, { fileId: await props.onUpload(file, "verification", "PRIVATE") });
                      }}
                    />
                    {certFileValid ? <p className="text-xs text-emerald-700 font-medium">✓ Certificate file attached.</p> : null}
                  </Field>

                  <Field label="Issue Date" help="Date credential was issued.">
                    <input
                      className={inputClass()}
                      type="date"
                      value={cert.issueDate}
                      onChange={(event) => updateCert(index, { issueDate: event.target.value })}
                    />
                  </Field>

                  <Field
                    label="Expiry Date (If applicable)"
                    error={!datesValid ? "Expiry date cannot be earlier than issue date." : null}
                    help="Leave blank if credential does not expire."
                  >
                    <input
                      className={inputClass(!datesValid)}
                      type="date"
                      value={cert.expiryDate}
                      onChange={(event) => updateCert(index, { expiryDate: event.target.value })}
                    />
                  </Field>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );

    function updateCert(index: number, value: Partial<(typeof documents.certifications)[number]>) {
      patch("documents", {
        ...documents,
        certifications: documents.certifications.map((cert, item) => (item === index ? { ...cert, ...value } : cert)),
      });
    }
  }

  const gallery = profile.gallery;
  const authorizedCount = gallery.images.filter((img) => img.authorized && img.fileId).length;

  return (
    <div className="grid gap-4">
      {!studio ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-800">
          ℹ Gallery photos are optional for online-only coaches, but uploading training photos or client workout highlights significantly boosts profile credibility.
        </div>
      ) : (
        <p className="text-xs text-muted">
          Upload studio photos, equipment showcases, and training sessions. At least one authorized photo is required for physical studio verification.
        </p>
      )}

      <div>
        <Field
          label="Upload Studio & Training Images"
          help="Select one or more images (JPG, PNG, WebP, max 10MB each)."
        >
          <input
            className={inputClass()}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={async (event) => {
              const files = [...(event.target.files || [])];
              const images = [...gallery.images];
              for (const file of files) {
                const fileId = await props.onUpload(file, "gallery", "PUBLIC");
                images.push({ fileId, caption: "", sort: images.length, cover: images.length === 0, authorized: true });
              }
              patch("gallery", { images });
            }}
          />
        </Field>
      </div>

      {studio && authorizedCount === 0 ? (
        <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-3">
          ⚠ In-studio coaches must upload at least one image with &quot;Authorized for publication&quot; checked.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {gallery.images.map((image, index) => (
          <div
            key={image.fileId}
            className={`rounded-xl border bg-white p-3 space-y-2.5 shadow-xs transition ${
              image.cover ? "border-[#f43f5e] ring-2 ring-[#fecdd3]" : "border-line"
            }`}
          >
            <div className="relative aspect-video overflow-hidden rounded-lg bg-slate-100">
              <img src={`/api/media/${image.fileId}`} alt={image.caption || "Studio"} className="h-full w-full object-cover" />
              {image.cover ? (
                <span className="absolute top-2 left-2 rounded-md bg-[#f43f5e] text-white text-[10px] font-bold px-2 py-0.5 shadow-xs">
                  Cover Photo
                </span>
              ) : null}
            </div>

            <Field label="Photo Caption" help="Brief description (e.g. Free weights zone, Yoga studio).">
              <input
                className={inputClass()}
                placeholder="Caption (optional)"
                value={image.caption}
                onChange={(event) =>
                  patch("gallery", {
                    images: gallery.images.map((item, itemIndex) => (itemIndex === index ? { ...item, caption: event.target.value } : item)),
                  })
                }
              />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded border-slate-300 text-[var(--primary-button)] focus:ring-[var(--primary-button)]"
                  checked={image.authorized}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    patch("gallery", {
                      images: gallery.images.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, authorized: checked, cover: checked ? item.cover : false } : item,
                      ),
                    });
                  }}
                />
                Authorized for Public Display
              </label>

              <div className="flex items-center gap-2">
                {!image.cover ? (
                  <button
                    type="button"
                    className="text-xs font-semibold text-[var(--primary-button)] hover:underline"
                    onClick={() =>
                      patch("gallery", {
                        images: gallery.images.map((item, itemIndex) => ({
                          ...item,
                          cover: itemIndex === index,
                          authorized: itemIndex === index ? true : item.authorized,
                        })),
                      })
                    }
                  >
                    Set as Cover
                  </button>
                ) : (
                  <button
                    type="button"
                    className="text-xs font-semibold text-slate-600 hover:underline"
                    onClick={() =>
                      patch("gallery", {
                        images: gallery.images.map((item) => ({ ...item, cover: false })),
                      })
                    }
                  >
                    Remove Cover
                  </button>
                )}

                <button
                  type="button"
                  className="text-xs font-semibold text-rose-600 hover:underline"
                  onClick={() =>
                    patch("gallery", {
                      images: gallery.images.filter((_, itemIndex) => itemIndex !== index),
                    })
                  }
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Review({ profile, email, missing, onEdit, onChange }: { profile: TrainerProfessionalData; email: string; missing: string[]; onEdit: (step: number) => void; onChange: (value: TrainerProfessionalData["declarations"]) => void }) {
  const declarations = profile.declarations;
  return (
    <div className="space-y-4 text-sm">
      {SECTIONS.map(([key, label], index) => (
        <div key={key} className="flex items-center justify-between gap-3 border-b border-line py-2">
          <div>
            <p className="font-semibold text-[var(--navy)]">{label}</p>
            <p className="text-xs text-muted">{key === "identity" ? `${profile.identity.fullName} · ${email}` : key === "categories" ? profile.categories.primary || "Not selected" : key === "audience" ? profile.audience.delivery.join(", ") || "Not selected" : "Open the section to review the saved fields."}</p>
          </div>
          <button type="button" className="text-xs font-bold text-[var(--primary-button)]" onClick={() => onEdit(index)}>Edit</button>
        </div>
      ))}
      {missing.length ? <p className="text-red-700">Missing: {missing.join(", ")}</p> : <p className="text-emerald-700">No missing mandatory fields detected in this browser check. The server checks again on submission.</p>}
      <div className="grid gap-2">
        {([
          ["accurateInfo", "The information is accurate."],
          ["credentialOwnership", "I own the credentials and documents I uploaded."],
          ["partnerTerms", "I agree to the partner terms."],
          ["verificationPolicy", "I understand that upload is not independent certification."],
          ["noMedicalClaims", "I will not publish unsupported medical or therapeutic claims."],
        ] as const).map(([key, label]) => (
          <label key={key} className="flex gap-2"><input type="checkbox" checked={declarations[key]} onChange={(event) => onChange({ ...declarations, [key]: event.target.checked })} />{label}</label>
        ))}
      </div>
    </div>
  );
}
