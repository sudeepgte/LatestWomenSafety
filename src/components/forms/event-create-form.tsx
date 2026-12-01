"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Eye,
  Lightbulb,
  Save,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { getDistricts, getStates } from "@/lib/locations";
import { EVENT_CATEGORIES_MASTER, EVENT_HOST_ORG_TYPES } from "@/lib/event-host-profile";
import { parseIstDateTime, parseIstDateTimeLocal } from "@/validations/event-host";

const WIZARD_STEPS = [
  { num: 1, title: "Basic Info" },
  { num: 2, title: "Date & Location" },
  { num: 3, title: "Fee & Capacity" },
  { num: 4, title: "Banner & Submit" },
];

export type InitialEventDraft = {
  id?: string;
  currentStep?: number;
  title?: string;
  category?: string;
  organizerType?: string;
  organizerName?: string;
  description?: string;
  eventDate?: string;
  startTime?: string;
  endDate?: string;
  endTime?: string;
  registrationCloses?: string;
  mode?: "OFFLINE" | "ONLINE" | "HYBRID";
  meetingLink?: string;
  virtualInstructions?: string;
  streetAddress?: string;
  country?: string;
  state?: string;
  city?: string;
  customCity?: string;
  pincode?: string;
  area?: string;
  googleMapsUrl?: string;
  latitude?: number | null;
  longitude?: number | null;
  entryFeeType?: "FREE" | "PAID";
  ticketPriceInr?: string;
  boothFeeInr?: string;
  maxParticipants?: string;
  cancellationPolicy?: string;
  refundPolicy?: string;
  ageRestriction?: string;
  whatToBring?: string;
  participantRequirements?: string;
  contactInfo?: string;
  bannerFileId?: string;
};

export function EventCreateForm({
  defaultOrganizerName,
  defaultOrganizerType,
  defaultContactInfo,
  organizerCategories,
  initialDraft,
}: {
  defaultOrganizerName: string;
  defaultOrganizerType?: string;
  defaultContactInfo?: string;
  organizerCategories?: string[];
  initialDraft?: InitialEventDraft | null;
}) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const availableCategories =
    organizerCategories && organizerCategories.length > 0 ? organizerCategories : [...EVENT_CATEGORIES_MASTER];

  const [step, setStep] = useState<number>(initialDraft?.currentStep || 1);
  const [draftId, setDraftId] = useState<string | undefined>(initialDraft?.id);
  const [saving, setSaving] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  // Step 1
  const [title, setTitle] = useState(initialDraft?.title || "");
  const [category, setCategory] = useState(
    initialDraft?.category && availableCategories.includes(initialDraft.category)
      ? initialDraft.category
      : availableCategories[0] || "",
  );
  const [organizerType, setOrganizerType] = useState(initialDraft?.organizerType || defaultOrganizerType || "NGO / Non-Profit");
  const [organizerName, setOrganizerName] = useState(initialDraft?.organizerName || defaultOrganizerName || "");
  const [description, setDescription] = useState(initialDraft?.description || "");

  // Step 2
  const [eventDate, setEventDate] = useState(initialDraft?.eventDate || "");
  const [startTime, setStartTime] = useState(initialDraft?.startTime || "10:00");
  const [endDate, setEndDate] = useState(initialDraft?.endDate || "");
  const [endTime, setEndTime] = useState(initialDraft?.endTime || "13:00");
  const [registrationCloses, setRegistrationCloses] = useState(initialDraft?.registrationCloses || "");
  const [mode, setMode] = useState<"OFFLINE" | "ONLINE" | "HYBRID">(initialDraft?.mode || "OFFLINE");
  const [meetingLink, setMeetingLink] = useState(initialDraft?.meetingLink || "");
  const [virtualInstructions, setVirtualInstructions] = useState(initialDraft?.virtualInstructions || "");
  const [streetAddress, setStreetAddress] = useState(initialDraft?.streetAddress || "");
  const [country] = useState(initialDraft?.country || "India");
  const [state, setState] = useState(initialDraft?.state || "");
  const [city, setCity] = useState(initialDraft?.city || "");
  const [customCity, setCustomCity] = useState(initialDraft?.customCity || "");
  const [pincode, setPincode] = useState(initialDraft?.pincode || "");
  const [area, setArea] = useState(initialDraft?.area || "");
  const [googleMapsUrl, setGoogleMapsUrl] = useState(initialDraft?.googleMapsUrl || "");
  const [latitude, setLatitude] = useState<number | null>(initialDraft?.latitude ?? null);
  const [longitude, setLongitude] = useState<number | null>(initialDraft?.longitude ?? null);

  // Step 3
  const [entryFeeType, setEntryFeeType] = useState<"FREE" | "PAID">(initialDraft?.entryFeeType || "FREE");
  const [ticketPriceInr, setTicketPriceInr] = useState(initialDraft?.ticketPriceInr || "0");
  const [boothFeeInr, setBoothFeeInr] = useState(initialDraft?.boothFeeInr || "0");
  const [maxParticipants, setMaxParticipants] = useState(initialDraft?.maxParticipants || "");
  const [cancellationPolicy, setCancellationPolicy] = useState(
    initialDraft?.cancellationPolicy || "Free cancellation up to 24 hours prior to event start.",
  );
  const [refundPolicy, setRefundPolicy] = useState(
    initialDraft?.refundPolicy || "Full refund for cancellations made at least 24 hours before event start.",
  );
  const [ageRestriction, setAgeRestriction] = useState(initialDraft?.ageRestriction || "18+");
  const [whatToBring, setWhatToBring] = useState(initialDraft?.whatToBring || "");
  const [participantRequirements, setParticipantRequirements] = useState(initialDraft?.participantRequirements || "");

  // Step 4
  const [contactInfo, setContactInfo] = useState(initialDraft?.contactInfo || defaultContactInfo || "");
  const [bannerFileId, setBannerFileId] = useState(initialDraft?.bannerFileId || "");

  const stateList = getStates("India");
  const cityList = state ? getDistricts("India", state) : [];

  function validateStep(targetStep: number): string | null {
    if (targetStep === 1) {
      if (!title.trim() || title.trim().length < 3) return "Event Name is required (min 3 characters).";
      if (!category) return "Category is required.";
      if (!organizerType) return "Organizer Type is required.";
      if (!organizerName.trim()) return "Organizer / Organization Name is required.";
      if (description.trim().length < 20) return "Event Description must be at least 20 characters.";
    }
    if (targetStep === 2) {
      if (!eventDate) return "Event Date is required.";
      if (!startTime) return "Start Time is required.";
      if (!endTime) return "End Time is required.";
      const startDt = parseIstDateTime(eventDate, startTime);
      const endDt = parseIstDateTime(endDate || eventDate, endTime);
      if (!startDt || !endDt) return "Invalid date or time.";
      const now = new Date();
      if (startDt.getTime() < now.getTime()) return "Event date/time cannot be in the past (Asia/Kolkata).";
      if (endDt <= startDt) return "End date/time cannot precede start date/time.";
      if (registrationCloses) {
        const regDt = parseIstDateTimeLocal(registrationCloses);
        if (!regDt) return "Invalid registration closing date/time.";
        if (regDt.getTime() < now.getTime()) return "Registration closing cannot be in the past.";
        if (regDt > startDt) return "Registration closing cannot be after event start.";
      }
      if ((mode === "ONLINE" || mode === "HYBRID") && !meetingLink.trim()) {
        return "Virtual event meeting link is required for Online/Hybrid events.";
      }
      if (mode === "OFFLINE" || mode === "HYBRID") {
        if (!streetAddress.trim()) return "Street Address / Venue Name is required.";
        if (!state) return "State / UT is required.";
        if (!city) return "City / District is required.";
        if (city === "Other" && !customCity.trim()) return "Custom City / Town Name is required.";
      }
    }
    if (targetStep === 3) {
      if (entryFeeType === "PAID" && (!ticketPriceInr || Number(ticketPriceInr) <= 0)) {
        return "Enter a valid ticket price greater than 0 for a Paid Event.";
      }
      if (maxParticipants.trim() && Number(maxParticipants) <= 0) {
        return "Maximum Participants must be positive or left blank for unlimited.";
      }
    }
    if (targetStep === 4) {
      const c = contactInfo.trim();
      if (!/^\d{10}$/.test(c) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) {
        return "Contact Info must be a valid 10-digit phone number or email address.";
      }
    }
    return null;
  }

  async function persistEvent(submit: boolean) {
    if (submit) {
      for (let s = 1; s <= 4; s++) {
        const err = validateStep(s);
        if (err) {
          setStep(s);
          setStepError(err);
          push(err, "err");
          return;
        }
      }
    }

    setSaving(true);
    setStepError(null);
    try {
      const res = await api<{ id: string }>("/api/women-events/host/events/wizard", {
        method: "POST",
        body: JSON.stringify({
          id: draftId,
          submit,
          currentStep: step,
          title,
          category,
          organizerType,
          organizerName,
          description,
          eventDate,
          startTime,
          endDate: endDate || eventDate,
          endTime,
          registrationCloses,
          mode,
          meetingLink,
          virtualInstructions,
          streetAddress,
          country,
          state,
          city,
          customCity,
          pincode,
          area,
          googleMapsUrl,
          latitude,
          longitude,
          entryFeeType,
          ticketPriceInr,
          boothFeeInr,
          maxParticipants: maxParticipants.trim() || null,
          cancellationPolicy,
          refundPolicy,
          ageRestriction,
          whatToBring,
          participantRequirements,
          contactInfo,
          bannerFileId,
        }),
      });
      setDraftId(res.id);
      if (submit) {
        push("Event published successfully!", "ok");
        router.push("/women-events/organizer/events");
        router.refresh();
      } else {
        push("Event saved as draft.", "ok");
        router.push("/women-events/organizer/drafts");
        router.refresh();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save event.";
      setStepError(msg);
      push(msg, "err");
    } finally {
      setSaving(false);
    }
  }

  async function handleBannerUpload(file: File) {
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      push("Event banner must be JPG or PNG.", "err");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      push("Event banner must be 5 MB or smaller.", "err");
      return;
    }
    setUploadingBanner(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("purpose", "event-banner");
      form.append("visibility", "PUBLIC");
      form.append("kind", "EVENT_BANNER");
      const res = await fetch("/api/uploads", { method: "POST", body: form });
      const json = (await res.json()) as { data?: { id: string }; error?: { message?: string } };
      if (!res.ok || !json.data) throw new Error(json.error?.message || "Banner upload failed.");
      setBannerFileId(json.data.id);
      push("Banner uploaded.", "ok");
    } catch (err) {
      push(err instanceof Error ? err.message : "Banner upload failed.", "err");
    } finally {
      setUploadingBanner(false);
    }
  }

  const checklist = [
    { label: "Event name filled", ok: title.trim().length >= 3 },
    { label: "Category selected", ok: Boolean(category) },
    { label: "Description added (20+ chars)", ok: description.trim().length >= 20 },
    { label: "Date & time set", ok: Boolean(eventDate && startTime && endTime) },
    {
      label: "Venue & city added",
      ok: mode === "ONLINE" ? Boolean(meetingLink.trim()) : Boolean(streetAddress.trim() && city),
    },
    { label: "Contact info added", ok: Boolean(contactInfo.trim()) },
  ];

  const fieldCls =
    "mt-1.5 w-full rounded-xl border border-[#E8EAF0] bg-white px-3.5 py-2.5 text-sm text-[var(--navy)] placeholder:text-slate-400 focus:border-[var(--primary-button)] focus:outline-none focus:ring-2 focus:ring-[#E91E63]/15 transition";
  const labelCls = "block text-xs font-semibold text-[var(--navy)]";

  return (
    <div className="space-y-5">
      {/* 4-Step Progress Indicator */}
      <div className="rounded-2xl border border-[#E8EAF0] bg-white px-4 py-4 shadow-[var(--shadow-card)] sm:px-6">
        <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center sm:justify-between sm:gap-2">
          {WIZARD_STEPS.map((s, idx) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <div key={s.num} className="flex items-center sm:flex-1 sm:last:flex-none">
                <button
                  type="button"
                  onClick={() => {
                    setStepError(null);
                    setStep(s.num);
                  }}
                  className={`group flex items-center gap-2.5 rounded-full px-2.5 py-1.5 text-left text-xs transition ${
                    active
                      ? "bg-[#FFF1F5] font-semibold text-[#E91E63]"
                      : done
                        ? "font-medium text-[#172033] hover:bg-[#F8FAFC]"
                        : "font-medium text-[#64748B] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <span
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold transition ${
                      active
                        ? "bg-[#E91E63] text-white"
                        : done
                          ? "bg-[#16A36A] text-white"
                          : "border border-[#E8EAF0] bg-[#F8FAFC] text-[#64748B]"
                    }`}
                  >
                    {done ? "✓" : s.num}
                  </span>
                  <span className="truncate">{s.title}</span>
                </button>
                {idx < WIZARD_STEPS.length - 1 ? (
                  <div
                    className={`mx-2 hidden h-px flex-1 sm:block ${
                      done ? "bg-[#16A36A]/40" : "bg-[#E8EAF0]"
                    }`}
                    aria-hidden="true"
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {stepError ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {stepError}
        </div>
      ) : null}

      {/* Main Form */}
      <div className="space-y-6 rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        {/* STEP 1 */}
        {step === 1 ? (
          <div className="space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-[var(--navy)] sm:text-lg">Step 1: Basic Information</h2>
              <p className="mt-0.5 text-xs text-[var(--text-gray)]">
                Provide the core details of your women safety event.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelCls}>
                  1. Event Name <span className="text-[var(--primary-button)]">*</span>
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Urban Self-Defence & Situational Awareness Workshop"
                  className={fieldCls}
                />
              </div>
              <div>
                <label className={labelCls}>
                  2. Category <span className="text-[var(--primary-button)]">*</span>
                </label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className={fieldCls}>
                  {availableCategories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>
                  3. Organizer Type <span className="text-[var(--primary-button)]">*</span>
                </label>
                <select value={organizerType} onChange={(e) => setOrganizerType(e.target.value)} className={fieldCls}>
                  {EVENT_HOST_ORG_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>
                  4. Organizer / Organization Name <span className="text-[var(--primary-button)]">*</span>
                </label>
                <input
                  value={organizerName}
                  onChange={(e) => setOrganizerName(e.target.value)}
                  className={fieldCls}
                />
              </div>
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <label className={labelCls}>
                    5. Event Description <span className="text-[var(--primary-button)]">*</span>{" "}
                    <span className="font-normal text-[var(--text-gray)]">(min 20 characters)</span>
                  </label>
                  <span className={`text-xs font-semibold ${description.trim().length < 20 ? "text-amber-600" : "text-[#16A36A]"}`}>
                    {description.trim().length} characters
                  </span>
                </div>
                <textarea
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Explain what happens during the event, the target audience, and what participants will gain..."
                  className={fieldCls}
                />
              </div>
            </div>
          </div>
        ) : null}

        {/* STEP 2 */}
        {step === 2 ? (
          <div className="space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-[var(--navy)] sm:text-lg">
                Step 2: Date, Time &amp; Location (Asia/Kolkata)
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-gray)]">
                Set the schedule, format, and venue or virtual link for attendees.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className={labelCls}>
                  1. Event Date <span className="text-[var(--primary-button)]">*</span>
                </label>
                <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>
                  2. Start Time <span className="text-[var(--primary-button)]">*</span>
                </label>
                <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>3. End Date</label>
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={fieldCls} />
              </div>
              <div>
                <label className={labelCls}>
                  4. End Time <span className="text-[var(--primary-button)]">*</span>
                </label>
                <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={fieldCls} />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>5. Registration Closes</label>
                <input
                  type="datetime-local"
                  value={registrationCloses}
                  onChange={(e) => setRegistrationCloses(e.target.value)}
                  className={fieldCls}
                />
              </div>
            </div>

            <div>
              <label className={`${labelCls} mb-2`}>
                6. Event Format <span className="text-[var(--primary-button)]">*</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {(["OFFLINE", "ONLINE", "HYBRID"] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setMode(fmt)}
                    className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${mode === fmt
                      ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white shadow-2xs"
                      : "border-[#E8EAF0] bg-white text-[var(--navy)] hover:bg-slate-50"
                      }`}
                  >
                    {fmt === "OFFLINE" ? "Offline" : fmt === "ONLINE" ? "Online" : "Hybrid"}
                  </button>
                ))}
              </div>
            </div>

            {mode === "ONLINE" || mode === "HYBRID" ? (
              <div className="space-y-3 rounded-xl border border-[#E8EAF0] bg-[#F8FAFC] p-4">
                <p className="text-xs font-bold text-[var(--navy)]">Virtual Event Details</p>
                <div>
                  <label className={labelCls}>
                    Meeting / Stream Link <span className="text-[var(--primary-button)]">*</span>
                  </label>
                  <input
                    value={meetingLink}
                    onChange={(e) => setMeetingLink(e.target.value)}
                    placeholder="https://meet.google.com/..."
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Virtual Joining Instructions</label>
                  <input
                    value={virtualInstructions}
                    onChange={(e) => setVirtualInstructions(e.target.value)}
                    placeholder="Join 10 minutes early with camera on..."
                    className={fieldCls}
                  />
                </div>
              </div>
            ) : null}

            {mode === "OFFLINE" || mode === "HYBRID" ? (
              <div className="space-y-4 border-t border-slate-100 pt-4">
                <p className="text-xs font-bold text-[var(--navy)]">Physical Venue &amp; Map Location</p>
                <ClinicMapPicker
                  title="Select Event Venue Location"
                  emptyLabel="No event venue location selected yet."
                  latitude={latitude}
                  longitude={longitude}
                  mapAddress={streetAddress}
                  googleMapsUrl={googleMapsUrl}
                  onSelect={(loc) => {
                    setLatitude(loc.latitude);
                    setLongitude(loc.longitude);
                    setGoogleMapsUrl(loc.googleMapsUrl);
                    if (!streetAddress.trim()) setStreetAddress(loc.mapAddress);
                  }}
                />
                {latitude !== null && longitude !== null ? (
                  <p className="text-xs font-mono text-[var(--text-gray)]">
                    Coordinates: {latitude}, {longitude}
                  </p>
                ) : null}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>
                      Street Address / Venue Name <span className="text-[var(--primary-button)]">*</span>
                    </label>
                    <input
                      value={streetAddress}
                      onChange={(e) => setStreetAddress(e.target.value)}
                      placeholder="Auditorium, hall, or street address"
                      className={fieldCls}
                    />
                  </div>
                  <div>
                    <label className={`${labelCls} mb-1.5`}>
                      State / UT <span className="text-[var(--primary-button)]">*</span>
                    </label>
                    <SearchableSelect
                      id="event-state"
                      value={state}
                      options={stateList.map((st) => ({ value: st, label: st }))}
                      placeholder="Select State / UT"
                      searchPlaceholder="Search state or UT..."
                      onChange={(val) => {
                        setState(val);
                        setCity("");
                      }}
                    />
                  </div>
                  <div>
                    <label className={`${labelCls} mb-1.5`}>
                      City / District <span className="text-[var(--primary-button)]">*</span>
                    </label>
                    <SearchableSelect
                      id="event-city"
                      value={city}
                      options={[...cityList.map((ct) => ({ value: ct, label: ct })), { value: "Other", label: "Other" }]}
                      placeholder={state ? "Select City / District" : "Select State first"}
                      searchPlaceholder="Search city or district..."
                      disabled={!state}
                      onChange={(val) => setCity(val)}
                    />
                  </div>
                  {city === "Other" ? (
                    <div>
                      <label className={labelCls}>
                        Custom City / Town Name <span className="text-[var(--primary-button)]">*</span>
                      </label>
                      <input value={customCity} onChange={(e) => setCustomCity(e.target.value)} className={fieldCls} />
                    </div>
                  ) : null}
                  <div>
                    <label className={labelCls}>Postal Pincode</label>
                    <input value={pincode} onChange={(e) => setPincode(e.target.value)} className={fieldCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Area / Neighborhood</label>
                    <input value={area} onChange={(e) => setArea(e.target.value)} className={fieldCls} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Google Maps Link</label>
                    <input
                      value={googleMapsUrl}
                      onChange={(e) => setGoogleMapsUrl(e.target.value)}
                      placeholder="https://www.google.com/maps?q=..."
                      className={fieldCls}
                    />
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* STEP 3 */}
        {step === 3 ? (
          <div className="space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-[var(--navy)] sm:text-lg">
                Step 3: Entry Fee, Booth &amp; Capacity
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-gray)]">
                Configure ticket pricing, seat capacity, and attendee policies.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={`${labelCls} mb-2`}>1. Entry Fee</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEntryFeeType("FREE");
                      setTicketPriceInr("0");
                    }}
                    className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${entryFeeType === "FREE"
                      ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white shadow-2xs"
                      : "border-[#E8EAF0] bg-white text-[var(--navy)] hover:bg-slate-50"
                      }`}
                  >
                    Free Event
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryFeeType("PAID")}
                    className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${entryFeeType === "PAID"
                      ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white shadow-2xs"
                      : "border-[#E8EAF0] bg-white text-[var(--navy)] hover:bg-slate-50"
                      }`}
                  >
                    Paid Event
                  </button>
                </div>
              </div>

              {entryFeeType === "PAID" ? (
                <div>
                  <label className={labelCls}>
                    Ticket Price (₹) <span className="text-[var(--primary-button)]">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={ticketPriceInr}
                    onChange={(e) => setTicketPriceInr(e.target.value)}
                    className={fieldCls}
                  />
                </div>
              ) : null}

              <div>
                <label className={labelCls}>2. Booth / Stall Booking Fee (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={boothFeeInr}
                  onChange={(e) => setBoothFeeInr(e.target.value)}
                  className={fieldCls}
                />
              </div>

              <div>
                <label className={labelCls}>3. Maximum Participants (blank = unlimited)</label>
                <input
                  type="number"
                  min={1}
                  value={maxParticipants}
                  onChange={(e) => setMaxParticipants(e.target.value)}
                  placeholder="Unlimited"
                  className={fieldCls}
                />
              </div>
            </div>

            <div className="space-y-4 border-t border-slate-100 pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-gray)]">
                Policies &amp; Participant Info
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>4. Cancellation Policy</label>
                  <textarea rows={2} value={cancellationPolicy} onChange={(e) => setCancellationPolicy(e.target.value)} className={fieldCls} />
                </div>
                <div>
                  <label className={labelCls}>5. Refund Policy</label>
                  <textarea rows={2} value={refundPolicy} onChange={(e) => setRefundPolicy(e.target.value)} className={fieldCls} />
                </div>
                <div>
                  <label className={labelCls}>6. Age Restriction</label>
                  <input value={ageRestriction} onChange={(e) => setAgeRestriction(e.target.value)} placeholder="e.g. 18+" className={fieldCls} />
                </div>
                <div>
                  <label className={labelCls}>7. What to Bring</label>
                  <input value={whatToBring} onChange={(e) => setWhatToBring(e.target.value)} placeholder="e.g. ID, water bottle" className={fieldCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>8. Participant Requirements</label>
                  <input
                    value={participantRequirements}
                    onChange={(e) => setParticipantRequirements(e.target.value)}
                    placeholder="e.g. Comfortable athletic attire"
                    className={fieldCls}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* STEP 4 */}
        {step === 4 ? (
          <div className="space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-[var(--navy)] sm:text-lg">Step 4: Banner &amp; Submit</h2>
              <p className="mt-0.5 text-xs text-[var(--text-gray)]">
                Upload an event banner, verify your checklist, and publish or save as draft.
              </p>
            </div>

            <div>
              <label className={labelCls}>
                Contact Info <span className="text-[var(--primary-button)]">*</span>{" "}
                <span className="font-normal text-[var(--text-gray)]">(10-digit phone or email)</span>
              </label>
              <input
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="9876543210 or events@organization.org"
                className={fieldCls}
              />
            </div>

            <div className="space-y-3 rounded-xl border border-[#E8EAF0] bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[var(--navy)]">Event Banner</p>
                  <p className="text-[11px] text-[var(--text-gray)]">
                    Recommended dimensions: 1200 × 600 px · JPG or PNG · Max 5 MB
                  </p>
                </div>
                {bannerFileId ? (
                  <button
                    type="button"
                    onClick={() => setBannerFileId("")}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                  </button>
                ) : null}
              </div>

              {bannerFileId ? (
                <img
                  src={`/api/files/${bannerFileId}`}
                  alt="Event banner"
                  className="max-h-52 w-full rounded-xl border border-[#E8EAF0] object-cover"
                />
              ) : null}

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[var(--navy)] transition hover:bg-slate-50">
                <Upload className="h-4 w-4 text-[var(--primary-button)]" aria-hidden="true" />
                {uploadingBanner ? "Uploading..." : bannerFileId ? "Replace Banner" : "Click to Upload Banner"}
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleBannerUpload(file);
                  }}
                />
              </label>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2.5 rounded-xl border border-[#E8EAF0] bg-[#F8FAFC] p-4">
                <p className="text-xs font-bold text-[var(--navy)]">Event Checklist</p>
                <ul className="space-y-1.5 text-xs">
                  {checklist.map((item) => (
                    <li key={item.label} className="flex items-center gap-2">
                      {item.ok ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A36A]" aria-hidden="true" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                      )}
                      <span className={item.ok ? "font-medium text-emerald-800" : "text-[var(--text-gray)]"}>
                        {item.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                  <Lightbulb className="h-4 w-4 text-amber-600" aria-hidden="true" /> Tips for a Great Event
                </p>
                <ul className="list-disc space-y-1 pl-4 text-xs text-amber-800">
                  <li>Upload a high-quality banner.</li>
                  <li>Write a clear description.</li>
                  <li>Publish at least two weeks before the event date.</li>
                  <li>Add a maps link for easy navigation.</li>
                </ul>
              </div>
            </div>

            <p className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs font-medium text-emerald-900">
              Your event will be published immediately to the Fight D Fear Women Events listing.
            </p>
          </div>
        ) : null}

        {/* Wizard Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EAF0] pt-5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={step === 1 || saving}
              onClick={() => {
                setStepError(null);
                setStep((s) => Math.max(1, s - 1));
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[#E8EAF0] bg-white px-4 py-2 text-xs font-semibold text-[#172033] transition hover:bg-[#F8FAFC] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => router.push("/women-events/organizer/dashboard")}
              className="rounded-full border border-[#E8EAF0] bg-white px-4 py-2 text-xs font-semibold text-[#64748B] transition hover:bg-[#F8FAFC]"
            >
              Cancel
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => persistEvent(false)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E8EAF0] bg-white px-4 py-2 text-xs font-semibold text-[#172033] transition hover:bg-[#F8FAFC]"
            >
              <Save className="h-4 w-4 text-[#64748B]" aria-hidden="true" /> Save Draft
            </button>

            {step < 4 ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  const err = validateStep(step);
                  if (err) {
                    setStepError(err);
                    push(err, "err");
                    return;
                  }
                  setStepError(null);
                  setStep((s) => Math.min(4, s + 1));
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#E91E63] px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#d81b60]"
              >
                Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setShowPreview(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E8EAF0] bg-white px-4 py-2 text-xs font-semibold text-[#172033] transition hover:bg-[#F8FAFC]"
                >
                  <Eye className="h-4 w-4 text-[#64748B]" aria-hidden="true" /> Review Event
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => persistEvent(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#E91E63] px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#d81b60]"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {saving ? "Publishing..." : "Publish Event"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Review Event Modal */}
      {showPreview ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-4 backdrop-blur-xs">
          <div className="max-h-[85vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[var(--navy)]">Review Event</h3>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--text-gray)] hover:bg-slate-100"
              >
                Close
              </button>
            </div>
            {bannerFileId ? (
              <img src={`/api/files/${bannerFileId}`} alt="Banner preview" className="max-h-40 w-full rounded-xl object-cover" />
            ) : null}
            <p className="text-sm font-bold text-[var(--navy)]">{title || "Untitled Event"}</p>
            <p className="text-[var(--text-gray)]">{category} · {organizerName} ({organizerType})</p>
            <p className="leading-relaxed text-[var(--navy)]">{description}</p>
            <p><strong>Date &amp; Time:</strong> {eventDate} {startTime} – {endDate || eventDate} {endTime}</p>
            <p><strong>Format:</strong> {mode} {mode !== "ONLINE" ? `· ${streetAddress}, ${city}` : `· ${meetingLink}`}</p>
            <p><strong>Entry Fee:</strong> {entryFeeType === "FREE" ? "Free" : `₹${ticketPriceInr}`}</p>
            <p><strong>Contact:</strong> {contactInfo}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
