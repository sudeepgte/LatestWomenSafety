"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";
import {
  GLOW_AMENITIES,
  GLOW_CATEGORIES,
  GLOW_LANGUAGES,
  GLOW_PAYMENTS,
  GLOW_SECTIONS,
  assessGlowProfile,
  validateGlowSection,
  type GlowProfileData,
  type GlowSectionId,
} from "@/lib/glow-profile";
import { Field, SuccessDialog } from "@/components/glow/glow-ui";

type Props = {
  email: string;
  phone: string;
  initialProfile: GlowProfileData;
  initialSection?: GlowSectionId;
  mode?: "wizard" | "edit";
  status: string;
  reviewNote?: string | null;
  gallery: { id: string; fileId: string; caption: string; isCover: boolean; category: string }[];
};

async function uploadFile(file: File, purpose: string, visibility: "PUBLIC" | "PRIVATE", kind?: string) {
  const form = new FormData();
  form.set("file", file);
  form.set("purpose", purpose);
  form.set("visibility", visibility);
  if (kind) form.set("kind", kind);
  return api<{ id: string; fileName: string }>("/api/uploads", { method: "POST", body: form });
}

export function GlowProfileWizard({ email, phone, initialProfile, initialSection = "identity", mode = "wizard", status, reviewNote, gallery }: Props) {
  const router = useRouter();
  const [profile, setProfile] = useState(initialProfile);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const [section, setSection] = useState<GlowSectionId>(initialSection);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [images, setImages] = useState(gallery);
  const assessment = useMemo(() => assessGlowProfile(profile), [profile]);
  const index = GLOW_SECTIONS.findIndex((item) => item.id === section);
  const independent = profile.identity.providerType === "INDEPENDENT";

  function patch(next: GlowProfileData) {
    profileRef.current = next;
    setProfile(next);
    setErrors({});
  }

  async function persist(isDraft: boolean, next?: GlowSectionId) {
    const current = profileRef.current;
    const currentErrors = isDraft ? {} : validateGlowSection(current, section);
    setErrors(currentErrors);
    const first = Object.keys(currentErrors)[0];
    if (first) {
      document.getElementById(`glow-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      document.getElementById(`glow-${first}`)?.focus();
      setMessage(currentErrors[first]);
      return;
    }
    setPending(true);
    setMessage("");
    try {
      await api("/api/glow/provider/profile", { method: "POST", body: JSON.stringify({ profile: current, section, isDraft }) });
      if (next) setSection(next);
      else if (mode === "edit") setUpdated(true);
      else setMessage(isDraft ? "Draft saved." : "Section saved.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The section could not be saved.");
    } finally {
      setPending(false);
    }
  }

  async function submitProfile() {
    const current = profileRef.current;
    const check = assessGlowProfile(current);
    if (!check.readyToSubmit) {
      const failed = check.sections.find((item) => !item.complete);
      if (failed) {
        setSection(failed.id);
        setMessage(failed.missing[0] || "Complete the highlighted section.");
      }
      return;
    }
    setPending(true);
    try {
      await api("/api/glow/provider/profile", { method: "POST", body: JSON.stringify({ profile: current, isDraft: false }) });
      await api("/api/glow/provider/submit", { method: "POST", body: JSON.stringify({}) });
      setSubmitted(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Submission failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="min-w-0 space-y-4">
      {/* Mobile / Tablet Step Selector */}
      <div className="rounded-2xl border border-[#fecdd3] bg-white p-4 shadow-xs lg:hidden">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-[#e11d48] uppercase">Profile Completion</p>
            <p className="text-base font-black text-[#0f172a]">
              Step {index + 1} of {GLOW_SECTIONS.length} · {assessment.percent}%
            </p>
          </div>
          <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-bold text-[#e11d48]">
            {status.replaceAll("_", " ")}
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#ffe4e6]">
          <div className="h-full rounded-full bg-[#f43f5e] transition-all duration-500" style={{ width: `${assessment.percent}%` }} />
        </div>
        <select
          aria-label="Jump to profile section"
          value={section}
          onChange={(e) => setSection(e.target.value as GlowSectionId)}
          className="mt-3 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm font-semibold text-[#0f172a]"
        >
          {GLOW_SECTIONS.map((item, itemIndex) => {
            const done = assessment.sections.find((row) => row.id === item.id)?.complete;
            return (
              <option key={item.id} value={item.id}>
                {itemIndex + 1}. {item.label} {done ? "✓" : ""}
              </option>
            );
          })}
        </select>
      </div>

      <div className="grid min-w-0 gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="hidden lg:sticky lg:top-20 lg:block lg:self-start">
          <div className="rounded-3xl border border-[#fecdd3]/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold tracking-wide text-[#e11d48] uppercase">Profile Progress</p>
              <span className="text-sm font-black text-[#0f172a]">{assessment.percent}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#ffe4e6]">
              <div className="h-full rounded-full bg-[#f43f5e] transition-all duration-500" style={{ width: `${assessment.percent}%` }} />
            </div>
            <p className="mt-2 text-xs text-[#64748b]">
              {assessment.complete} of {assessment.total} sections complete · {status.replaceAll("_", " ")}
            </p>
            <div className="mt-4 grid gap-1">
              {GLOW_SECTIONS.map((item, itemIndex) => {
                const done = assessment.sections.find((row) => row.id === item.id)?.complete;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`flex min-w-0 items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition ${
                      active
                        ? "bg-[#fff1f2] text-[#e11d48] ring-1 ring-[#fecdd3]"
                        : "text-[#334155] hover:bg-[#f8fafc]"
                    }`}
                  >
                    <span
                      className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                        active ? "bg-[#f43f5e] text-white" : done ? "bg-emerald-50 text-[#059669]" : "bg-[#f1f5f9] text-[#64748b]"
                      }`}
                    >
                      {done && !active ? <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" /> : itemIndex + 1}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
        <section className="min-w-0 rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#f1f5f9] pb-4">
            <div>
              <span className="inline-flex items-center rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-[#e11d48] uppercase">
                Section {index + 1} of {GLOW_SECTIONS.length}
              </span>
              <h1 className="mt-1.5 text-2xl font-black tracking-tight text-[#0f172a]">{GLOW_SECTIONS[index].label}</h1>
              <p className="mt-1 text-sm text-[#64748b]">{GLOW_SECTIONS[index].description}</p>
            </div>
          </div>
          {reviewNote ? (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <strong>Administrator note:</strong> {reviewNote}
            </div>
          ) : null}
        <div className="mt-5 space-y-4">
          {section === "identity" ? (
            <>
              <Field label="Provider type" hint="This was chosen at registration."><input id="glow-providerType" className="w-full rounded-xl border px-3 py-2" readOnly value={independent ? "Independent Stylist" : "Salon / Beauty & Wellness Business"} /></Field>
              {!independent ? <Field label="Salon or business name *" error={errors.businessName} hint="Required for salon businesses."><input id="glow-businessName" className="w-full rounded-xl border px-3 py-2" value={profile.identity.businessName} onChange={(event) => patch({ ...profile, identity: { ...profile.identity, businessName: event.target.value } })} /></Field> : null}
              <Field label="Owner or professional name *" error={errors.ownerName} hint="Shown on your professional profile."><input id="glow-ownerName" className="w-full rounded-xl border px-3 py-2" value={profile.identity.ownerName} onChange={(event) => patch({ ...profile, identity: { ...profile.identity, ownerName: event.target.value } })} /></Field>
              <Field label="Designation *" error={errors.designation} hint="For example, Salon Owner or Bridal Stylist."><input id="glow-designation" className="w-full rounded-xl border px-3 py-2" value={profile.identity.designation} onChange={(event) => patch({ ...profile, identity: { ...profile.identity, designation: event.target.value } })} /></Field>
              <Field label="Registered email" hint="Email cannot be changed here."><input className="w-full rounded-xl border bg-[#f8fafc] px-3 py-2" readOnly value={email} /></Field>
              <Field label="Official mobile" hint="Taken from the verified account."><input className="w-full rounded-xl border bg-[#f8fafc] px-3 py-2" readOnly value={phone} /></Field>
              <Field label="WhatsApp number" error={errors.whatsapp} hint="Optional. 10-digit Indian mobile."><input id="glow-whatsapp" inputMode="numeric" maxLength={10} className="w-full rounded-xl border px-3 py-2" value={profile.identity.whatsapp} onChange={(event) => patch({ ...profile, identity: { ...profile.identity, whatsapp: event.target.value.replace(/\D/g, "").slice(0, 10) } })} /></Field>
              {!independent ? <Field label="Year established" error={errors.yearEstablished} hint="Cannot be a future year."><input id="glow-yearEstablished" inputMode="numeric" maxLength={4} className="w-full rounded-xl border px-3 py-2" value={profile.identity.yearEstablished} onChange={(event) => patch({ ...profile, identity: { ...profile.identity, yearEstablished: event.target.value.replace(/\D/g, "").slice(0, 4) } })} /></Field> : null}
              {!independent ? <Field label="Business registration details" hint="Registration number or trade name reference."><input className="w-full rounded-xl border px-3 py-2" value={profile.identity.registrationDetails} onChange={(event) => patch({ ...profile, identity: { ...profile.identity, registrationDetails: event.target.value } })} /></Field> : null}
              <Field label="Website" error={errors.website} hint="Optional. Include https://."><input id="glow-website" className="w-full rounded-xl border px-3 py-2" value={profile.identity.website} onChange={(event) => patch({ ...profile, identity: { ...profile.identity, website: event.target.value } })} /></Field>
              <Field label="Instagram" hint="Optional public profile URL or handle."><input className="w-full rounded-xl border px-3 py-2" value={profile.identity.instagram} onChange={(event) => patch({ ...profile, identity: { ...profile.identity, instagram: event.target.value } })} /></Field>
              <MediaButtons onUpload={async (file, kind) => {
                const saved = await uploadFile(file, kind === "photo" ? "avatar" : "gallery", "PUBLIC");
                await api("/api/glow/provider/media", { method: "POST", body: JSON.stringify({ kind, fileId: saved.id }) });
                router.refresh();
              }} />
            </>
          ) : null}
          {section === "credentials" ? (
            <>
              <Field label="Primary specialization *" error={errors.primary} hint="The main service members should see.">
                <select id="glow-primary" className="w-full rounded-xl border px-3 py-2" value={profile.credentials.primary} onChange={(event) => patch({ ...profile, credentials: { ...profile.credentials, primary: event.target.value } })}>
                  <option value="">Select</option>
                  {GLOW_CATEGORIES.map((item) => <option key={item}>{item}</option>)}
                </select>
              </Field>
              <Field label="Years of experience *" error={errors.experienceYears} hint="Whole number from 0 to 60."><input id="glow-experienceYears" inputMode="numeric" maxLength={2} className="w-full rounded-xl border px-3 py-2" value={profile.credentials.experienceYears} onChange={(event) => patch({ ...profile, credentials: { ...profile.credentials, experienceYears: event.target.value.replace(/\D/g, "").slice(0, 2) } })} /></Field>
              <RepeatRows title="Qualifications" error={errors.qualifications} rows={profile.credentials.qualifications} onChange={(qualifications) => patch({ ...profile, credentials: { ...profile.credentials, qualifications } })} />
              <RepeatRows title="Certifications" error={errors.certifications} rows={profile.credentials.certifications} onChange={(certifications) => patch({ ...profile, credentials: { ...profile.credentials, certifications } })} />
              <Field label="Professional training" hint="Short courses or apprenticeships."><textarea className="min-h-24 w-full rounded-xl border px-3 py-2" value={profile.credentials.training} onChange={(event) => patch({ ...profile, credentials: { ...profile.credentials, training: event.target.value } })} /></Field>
              <LanguagePicker languages={profile.credentials.languages} error={errors.languages} onChange={(languages) => patch({ ...profile, credentials: { ...profile.credentials, languages } })} />
            </>
          ) : null}
          {section === "location" ? (
            <>
              <Field label="Studio name" hint="Name shown with the address."><input className="w-full rounded-xl border px-3 py-2" value={profile.location.studioName} onChange={(event) => patch({ ...profile, location: { ...profile.location, studioName: event.target.value } })} /></Field>
              <Field label="Building or premises" hint="Floor, shop number, or complex."><input className="w-full rounded-xl border px-3 py-2" value={profile.location.premises} onChange={(event) => patch({ ...profile, location: { ...profile.location, premises: event.target.value } })} /></Field>
              <Field label="Street address *" error={errors.street} hint="Include the street and area."><input id="glow-street" className="w-full rounded-xl border px-3 py-2" value={profile.location.street} onChange={(event) => patch({ ...profile, location: { ...profile.location, street: event.target.value } })} /></Field>
              <Field label="Landmark" hint="A nearby place members can recognise."><input className="w-full rounded-xl border px-3 py-2" value={profile.location.landmark} onChange={(event) => patch({ ...profile, location: { ...profile.location, landmark: event.target.value } })} /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="State *" error={errors.state} hint="State or union territory."><input id="glow-state" className="w-full rounded-xl border px-3 py-2" value={profile.location.state} onChange={(event) => patch({ ...profile, location: { ...profile.location, state: event.target.value } })} /></Field>
                <Field label="District" hint="District, if applicable."><input className="w-full rounded-xl border px-3 py-2" value={profile.location.district} onChange={(event) => patch({ ...profile, location: { ...profile.location, district: event.target.value } })} /></Field>
                <Field label="City *" error={errors.city} hint="City used in discovery."><input id="glow-city" className="w-full rounded-xl border px-3 py-2" value={profile.location.city} onChange={(event) => patch({ ...profile, location: { ...profile.location, city: event.target.value } })} /></Field>
                <Field label="PIN code *" error={errors.pincode} hint="Exactly 6 digits."><input id="glow-pincode" inputMode="numeric" maxLength={6} className="w-full rounded-xl border px-3 py-2" value={profile.location.pincode} onChange={(event) => patch({ ...profile, location: { ...profile.location, pincode: event.target.value.replace(/\D/g, "").slice(0, 6) } })} /></Field>
              </div>
              <div id="glow-map">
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
                  onSelect={(loc) => patch({
                    ...profileRef.current,
                    location: {
                      ...profileRef.current.location,
                      latitude: loc.latitude,
                      longitude: loc.longitude,
                      mapAddress: loc.mapAddress,
                      city: loc.components?.city || profileRef.current.location.city,
                      state: loc.components?.state || profileRef.current.location.state,
                      pincode: loc.components?.pincode || profileRef.current.location.pincode,
                      street: loc.components?.streetAddress || profileRef.current.location.street,
                    },
                  })}
                />
                {errors.map ? <p className="mt-1 text-xs text-[#dc2626]">{errors.map}</p> : null}
              </div>
            </>
          ) : null}
          {section === "specializations" ? (
            <div id="glow-specializations">
              <p className="text-xs text-[#64748b]">Select non-medical beauty services only. Medical, fitness, and martial arts categories are outside Glow Space.</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {GLOW_CATEGORIES.map((item) => (
                  <label key={item} className="flex items-center gap-2 rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm">
                    <input type="checkbox" checked={profile.specializations.includes(item)} onChange={(event) => {
                      const specializations = event.target.checked ? [...profile.specializations, item] : profile.specializations.filter((row) => row !== item);
                      patch({ ...profile, specializations });
                    }} />
                    {item}
                  </label>
                ))}
              </div>
              <Field label="Custom specialization" error={errors.customSpecialization} hint="Use this only for an approved beauty service that is not listed.">
                <input id="glow-customSpecialization" className="w-full rounded-xl border px-3 py-2" value={profile.customSpecialization} onChange={(event) => patch({ ...profile, customSpecialization: event.target.value })} />
              </Field>
              {errors.specializations ? <p className="text-xs text-[#dc2626]">{errors.specializations}</p> : null}
            </div>
          ) : null}
          {section === "preferences" ? (
            <>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={profile.preferences.womenOnly} onChange={(event) => patch({ ...profile, preferences: { ...profile.preferences, womenOnly: event.target.checked } })} /> Women-only service</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={profile.preferences.appointmentOnly} onChange={(event) => patch({ ...profile, preferences: { ...profile.preferences, appointmentOnly: event.target.checked } })} /> Appointment-only service</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={profile.preferences.walkIn} onChange={(event) => patch({ ...profile, preferences: { ...profile.preferences, walkIn: event.target.checked } })} /> Walk-in availability</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={profile.preferences.bridal} onChange={(event) => patch({ ...profile, preferences: { ...profile.preferences, bridal: event.target.checked } })} /> Bridal or event service</label>
              <p className="text-xs text-[#64748b]">Under-18 booking is not enabled.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {["IN_SALON", "AT_HOME"].map((modeId) => (
                  <label key={modeId} className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm">
                    <input type="checkbox" checked={profile.preferences.modes.includes(modeId)} onChange={(event) => {
                      const current = profileRef.current;
                      const modes = event.target.checked ? [...current.preferences.modes, modeId] : current.preferences.modes.filter((item) => item !== modeId);
                      patch({ ...current, preferences: { ...current.preferences, modes } });
                    }} />
                    {modeId === "IN_SALON" ? "In-salon service" : "At-home service"}
                  </label>
                ))}
              </div>
              {errors.modes ? <p className="text-xs text-[#dc2626]">{errors.modes}</p> : null}
              <div className="grid gap-2 sm:grid-cols-2">
                {GLOW_AMENITIES.map((item) => (
                  <label key={item} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={profile.preferences.amenities.includes(item)} onChange={(event) => {
                    const amenities = event.target.checked ? [...profile.preferences.amenities, item] : profile.preferences.amenities.filter((row) => row !== item);
                    patch({ ...profile, preferences: { ...profile.preferences, amenities } });
                  }} />{item}</label>
                ))}
              </div>
              <div className="flex flex-wrap gap-3">
                {GLOW_PAYMENTS.map((item) => (
                  <label key={item} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={profile.preferences.payments.includes(item)} onChange={(event) => {
                    const current = profileRef.current;
                    const payments = event.target.checked ? [...current.preferences.payments, item] : current.preferences.payments.filter((row) => row !== item);
                    patch({ ...current, preferences: { ...current.preferences, payments } });
                  }} />{item}</label>
                ))}
              </div>
              {errors.payments ? <p id="glow-payments" className="text-xs text-[#dc2626]">{errors.payments}</p> : null}
            </>
          ) : null}
          {section === "hours" ? (
            <div id="glow-hours" className="space-y-3">
              {profile.hours.days.map((day, dayIndex) => (
                <div key={day.day} className="rounded-2xl border border-[#e2e8f0] p-3">
                  <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={day.enabled} onChange={(event) => {
                    const days = profile.hours.days.map((row, index) => index === dayIndex ? { ...row, enabled: event.target.checked } : row);
                    patch({ ...profile, hours: { ...profile.hours, days } });
                  }} />{["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][day.day]}</label>
                  {day.enabled ? day.shifts.map((shift, shiftIndex) => (
                    <div key={shiftIndex} className="mt-2 grid grid-cols-2 gap-2">
                      <input type="time" value={toTime(shift.open)} onChange={(event) => updateShift(dayIndex, shiftIndex, "open", event.target.value)} />
                      <input type="time" value={toTime(shift.close)} onChange={(event) => updateShift(dayIndex, shiftIndex, "close", event.target.value)} />
                    </div>
                  )) : null}
                  {day.enabled ? <button type="button" className="mt-2 text-xs font-bold text-[#e11d48]" onClick={() => {
                    const days = profile.hours.days.map((row, index) => index === dayIndex ? { ...row, shifts: [...row.shifts, { open: 10 * 60, close: 13 * 60 }] } : row);
                    patch({ ...profile, hours: { ...profile.hours, days } });
                  }}>Add Shift</button> : null}
                </div>
              ))}
              <Field label="Scheduling interval" error={errors.interval} hint="Used when generating member appointment slots.">
                <select id="glow-interval" className="w-full rounded-xl border px-3 py-2" value={profile.hours.interval} onChange={(event) => patch({ ...profile, hours: { ...profile.hours, interval: Number(event.target.value) } })}>
                  {[15, 20, 30, 45, 60].map((item) => <option key={item} value={item}>{item} minutes</option>)}
                </select>
              </Field>
              <Field label="Booking buffer (minutes)" error={errors.buffer} hint="Preparation or cleanup time kept between appointments."><input id="glow-buffer" inputMode="numeric" className="w-full rounded-xl border px-3 py-2" value={profile.hours.buffer} onChange={(event) => patch({ ...profile, hours: { ...profile.hours, buffer: Number(event.target.value.replace(/\D/g, "").slice(0, 3) || 0) } })} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={profile.hours.autoConfirm} onChange={(event) => patch({ ...profile, hours: { ...profile.hours, autoConfirm: event.target.checked } })} /> Confirm paid appointments automatically. Otherwise they wait for acceptance.</label>
              {errors.hours ? <p className="text-xs text-[#dc2626]">{errors.hours}</p> : null}
            </div>
          ) : null}
          {section === "about" ? (
            <>
              <Counter label="About *" id="about" error={errors.about} value={profile.about.about} max={2000} onChange={(about) => patch({ ...profile, about: { ...profile.about, about } })} />
              <Counter label="Professional philosophy" id="philosophy" value={profile.about.philosophy} max={1000} onChange={(philosophy) => patch({ ...profile, about: { ...profile.about, philosophy } })} />
              <Counter label="Beauty service approach" id="approach" value={profile.about.approach} max={1000} onChange={(approach) => patch({ ...profile, about: { ...profile.about, approach } })} />
              <Counter label="Hygiene and safety *" id="hygiene" error={errors.hygiene} value={profile.about.hygiene} max={1000} onChange={(hygiene) => patch({ ...profile, about: { ...profile.about, hygiene } })} />
              <Counter label="Experience highlights" id="highlights" value={profile.about.highlights} max={1000} onChange={(highlights) => patch({ ...profile, about: { ...profile.about, highlights } })} />
              <Counter label="Achievements" id="achievements" value={profile.about.achievements} max={1000} onChange={(achievements) => patch({ ...profile, about: { ...profile.about, achievements } })} />
            </>
          ) : null}
          {section === "payout" ? (
            <>
              <p className="rounded-xl bg-[#fff1f2] px-3 py-2 text-xs text-[#334155]">Bank settlement is deferred. Entering these details does not transfer money. Only a masked account reference is stored.</p>
              <Field label="Account holder" error={errors.holder} hint="Name on the account."><input id="glow-holder" className="w-full rounded-xl border px-3 py-2" value={profile.payout.holder} onChange={(event) => patch({ ...profile, payout: { ...profile.payout, holder: event.target.value } })} /></Field>
              <Field label="Account type" hint="Savings or current."><select className="w-full rounded-xl border px-3 py-2" value={profile.payout.accountType} onChange={(event) => patch({ ...profile, payout: { ...profile.payout, accountType: event.target.value } })}><option>Savings</option><option>Current</option></select></Field>
              <Field label="Bank" hint="Bank name."><input className="w-full rounded-xl border px-3 py-2" value={profile.payout.bank} onChange={(event) => patch({ ...profile, payout: { ...profile.payout, bank: event.target.value } })} /></Field>
              <Field label="Branch" hint="Branch name."><input className="w-full rounded-xl border px-3 py-2" value={profile.payout.branch} onChange={(event) => patch({ ...profile, payout: { ...profile.payout, branch: event.target.value } })} /></Field>
              <Field label="IFSC" error={errors.ifsc} hint="11-character IFSC."><input id="glow-ifsc" className="w-full rounded-xl border px-3 py-2 uppercase" value={profile.payout.ifsc} onChange={(event) => patch({ ...profile, payout: { ...profile.payout, ifsc: event.target.value.toUpperCase().slice(0, 11) } })} /></Field>
              <Field label="Account reference" error={errors.accountMasked} hint="Enter the account number once. Only the last four digits are kept."><input id="glow-accountMasked" className="w-full rounded-xl border px-3 py-2" value={profile.payout.accountMasked} onChange={(event) => patch({ ...profile, payout: { ...profile.payout, accountMasked: event.target.value } })} /></Field>
              <Field label="UPI ID" error={errors.upi} hint="Optional alternative to the bank reference."><input id="glow-upi" className="w-full rounded-xl border px-3 py-2" value={profile.payout.upi} onChange={(event) => patch({ ...profile, payout: { ...profile.payout, upi: event.target.value } })} /></Field>
            </>
          ) : null}
          {section === "documents" ? (
            <div id="glow-documents" className="space-y-3">
              <p className="text-sm text-[#64748b]">Upload private verification files. Gallery images are separate and can be shown publicly after approval.</p>
              <DocButton label="Government identity proof" kind="GOVERNMENT_ID" onDone={(file) => { const current = profileRef.current; patch({ ...current, documents: [...current.documents, file] }); }} />
              {!independent ? <DocButton label="Business registration" kind="BUSINESS_REGISTRATION" onDone={(file) => { const current = profileRef.current; patch({ ...current, documents: [...current.documents, file] }); }} /> : null}
              <DocButton label="Beauty certification" kind="CERTIFICATION" onDone={(file) => { const current = profileRef.current; patch({ ...current, documents: [...current.documents, file] }); }} />
              {profile.documents.map((doc) => <p key={doc.fileId} className="break-all text-sm">{doc.kind}: {doc.fileName}</p>)}
              {errors.documents ? <p className="text-xs text-[#dc2626]">{errors.documents}</p> : null}
              <label className="block text-sm font-semibold">Portfolio image<input className="mt-1 block text-sm" type="file" accept="image/*" onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const saved = await uploadFile(file, "gallery", "PUBLIC");
                const image = await api<{ id: string; fileId: string; caption: string; isCover: boolean; category: string }>("/api/glow/provider/gallery", { method: "POST", body: JSON.stringify({ fileId: saved.id, category: "PORTFOLIO" }) });
                setImages((current) => [...current, image]);
              }} /></label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {images.map((image) => (
                  <div key={image.id} className="rounded-xl border p-2">
                    <img src={`/api/files/${image.fileId}`} alt="" className="h-24 w-full rounded-lg object-cover" />
                    <button type="button" className="mt-2 text-xs font-bold text-[#e11d48]" onClick={async () => { await api("/api/glow/provider/gallery/cover", { method: "POST", body: JSON.stringify({ imageId: image.id }) }); router.refresh(); }}>Set as Cover</button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          {section === "declarations" ? (
            <div className="space-y-2">
              {[
                ["accuracy", "I confirm the professional and business information is accurate."],
                ["authorization", "I am authorized to provide the uploaded credentials and portfolio images."],
                ["terms", "I accept the Fight D Fear Glow Space Partner Terms."],
                ["hygiene", "I will follow applicable professional hygiene and safety requirements. This statement is not a regulatory accreditation."],
                ["privacy", "I will protect customer privacy and confidentiality."],
              ].map(([key, label]) => (
                <label key={key} id={`glow-${key}`} className="flex items-start gap-2 rounded-2xl border border-[#fecdd3] bg-[#fff1f2] p-3 text-sm">
                  <input type="checkbox" checked={Boolean(profile.declarations[key as "accuracy"])} onChange={(event) => { const current = profileRef.current; patch({ ...current, declarations: { ...current.declarations, [key]: event.target.checked, acceptedAt: new Date().toISOString() } }); }} />
                  <span>{label}</span>
                </label>
              ))}
              {Object.entries(errors).map(([key, value]) => <p key={key} className="text-xs text-[#dc2626]">{value}</p>)}
              <p className="text-xs text-[#64748b]">Partner terms version {profile.declarations.policyVersion}. New legal wording should be approved by the platform owner before production use.</p>
            </div>
          ) : null}
        </div>
        {message ? <p className="mt-4 text-sm text-[#334155]">{message}</p> : null}
        <div className="mt-6 flex flex-wrap gap-2">
          <button type="button" className="rounded-xl border px-4 py-2 text-sm font-bold" disabled={index === 0 || pending} onClick={() => setSection(GLOW_SECTIONS[index - 1].id)}>Previous</button>
          <button type="button" className="rounded-xl border px-4 py-2 text-sm font-bold" disabled={pending} onClick={() => void persist(true)}>Save Draft</button>
          {index < GLOW_SECTIONS.length - 1 ? <button type="button" className="rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-bold text-white" disabled={pending} onClick={() => void persist(false, GLOW_SECTIONS[index + 1].id)}>Save & Continue</button> : null}
          {section === "declarations" ? <button type="button" className="rounded-xl bg-[#0f172a] px-4 py-2 text-sm font-bold text-white" disabled={pending} onClick={() => void submitProfile()}>Submit for Verification</button> : null}
          {mode === "edit" ? <button type="button" className="rounded-xl border px-4 py-2 text-sm font-bold" onClick={() => router.push("/salons/profile")}>Cancel Editing</button> : null}
        </div>
      </section>
      <SuccessDialog open={submitted} title="Profile Submitted Successfully" action="View Status" onAction={() => router.push("/salons/verification-status")} body={<p>Your Glow Space professional profile has been submitted for administrator verification.</p>} />
      <SuccessDialog open={updated} title="Profile Updated Successfully" action="Return to Profile Preview" onAction={() => router.push("/salons/profile")} body={<p>The saved changes are stored on your professional profile.</p>} />
      </div>
    </div>
  );

  function updateShift(dayIndex: number, shiftIndex: number, key: "open" | "close", value: string) {
    const [h, m] = value.split(":").map(Number);
    const minute = (h || 0) * 60 + (m || 0);
    const days = profile.hours.days.map((row, index) => index === dayIndex ? { ...row, shifts: row.shifts.map((shift, sIndex) => sIndex === shiftIndex ? { ...shift, [key]: minute } : shift) } : row);
    patch({ ...profile, hours: { ...profile.hours, days } });
  }
}

function toTime(minute: number) {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function RepeatRows({ title, rows, onChange, error }: { title: string; rows: { title: string; institution: string; year: string }[]; onChange: (rows: { title: string; institution: string; year: string }[]) => void; error?: string }) {
  return (
    <div>
      <p className="text-sm font-semibold">{title}</p>
      {rows.map((row, index) => (
        <div key={index} className="mt-2 grid gap-2 sm:grid-cols-3">
          <input className="rounded-xl border px-3 py-2" placeholder="Title" value={row.title} onChange={(event) => onChange(rows.map((item, i) => i === index ? { ...item, title: event.target.value } : item))} />
          <input className="rounded-xl border px-3 py-2" placeholder="Institution" value={row.institution} onChange={(event) => onChange(rows.map((item, i) => i === index ? { ...item, institution: event.target.value } : item))} />
          <input className="rounded-xl border px-3 py-2" placeholder="Year" inputMode="numeric" maxLength={4} value={row.year} onChange={(event) => onChange(rows.map((item, i) => i === index ? { ...item, year: event.target.value.replace(/\D/g, "").slice(0, 4) } : item))} />
        </div>
      ))}
      <button type="button" className="mt-2 text-xs font-bold text-[#e11d48]" onClick={() => onChange([...rows, { title: "", institution: "", year: "" }])}>Add Another</button>
      {rows.length > 1 ? <button type="button" className="ml-3 mt-2 text-xs font-bold text-[#64748b]" onClick={() => onChange(rows.slice(0, -1))}>Remove</button> : null}
      {error ? <p className="mt-1 text-xs text-[#dc2626]">{error}</p> : null}
    </div>
  );
}

function LanguagePicker({ languages, onChange, error }: { languages: string[]; onChange: (languages: string[]) => void; error?: string }) {
  const [custom, setCustom] = useState("");
  return (
    <div id="glow-languages">
      <div className="flex flex-wrap gap-2">
        {GLOW_LANGUAGES.map((language) => (
          <button type="button" key={language} className={`rounded-full border px-3 py-1 text-xs font-semibold ${languages.includes(language) ? "border-[#f43f5e] bg-[#fff1f2] text-[#e11d48]" : "border-[#e2e8f0]"}`} onClick={() => onChange(languages.includes(language) ? languages.filter((item) => item !== language) : [...languages, language])}>{language}</button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input className="rounded-xl border px-3 py-2" value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="Add language" />
        <button type="button" className="rounded-xl border px-3 text-sm font-bold" onClick={() => { const name = custom.trim(); if (name && !languages.includes(name)) onChange([...languages, name]); setCustom(""); }}>Add Language</button>
      </div>
      {error ? <p className="mt-1 text-xs text-[#dc2626]">{error}</p> : null}
    </div>
  );
}

function MediaButtons({ onUpload }: { onUpload: (file: File, kind: "photo" | "logo" | "cover") => Promise<void> }) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {(["photo", "logo", "cover"] as const).map((kind) => (
        <label key={kind} className="rounded-xl border border-dashed border-[#fecdd3] px-3 py-3 text-xs font-semibold">
          {kind === "photo" ? "Profile photograph" : kind === "logo" ? "Salon logo" : "Cover image"}
          <input className="mt-2 block" type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) void onUpload(file, kind); }} />
        </label>
      ))}
    </div>
  );
}

function DocButton({ label, kind, onDone }: { label: string; kind: string; onDone: (file: { kind: string; fileId: string; fileName: string; sizeBytes: number }) => void }) {
  return (
    <label className="block rounded-xl border px-3 py-2 text-sm">
      {label}
      <input className="mt-1 block text-xs" type="file" accept="image/*,application/pdf" onChange={async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const saved = await uploadFile(file, "verification", "PRIVATE", kind);
        onDone({ kind, fileId: saved.id, fileName: saved.fileName || file.name, sizeBytes: file.size });
      }} />
    </label>
  );
}

function Counter({ label, id, value, max, onChange, error }: { label: string; id: string; value: string; max: number; onChange: (value: string) => void; error?: string }) {
  return (
    <Field label={label} error={error} hint={`${value.length}/${max} characters. Long text wraps on the public profile.`}>
      <textarea id={`glow-${id}`} maxLength={max} className="min-h-28 w-full rounded-xl border px-3 py-2" value={value} onChange={(event) => onChange(event.target.value)} />
    </Field>
  );
}
