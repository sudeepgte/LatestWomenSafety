"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  ImagePlus,
  Info,
  Loader2,
  MapPin,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";
import { api, ApiClientError } from "@/lib/api-client";
import {
  AGE_GROUPS,
  AMENITIES,
  CENTRE_TYPES,
  MARTIAL_DISCIPLINES,
  OFFERINGS,
  WEEKDAYS,
  type CentreProfileData,
  emptyProfileData,
  indianMobile,
  parseClock,
} from "@/lib/martial-arts";

type Workspace = {
  user: { name: string; email: string; phone: string | null };
  centre: null | {
    name: string;
    phone: string | null;
    whatsapp: string | null;
    centreType: string | null;
    designation: string | null;
    yearStarted: number | null;
    affiliation: string | null;
    philosophy: string;
    methodology: string;
    bio: string;
    address: string;
    city: string;
    state: string | null;
    district: string | null;
    country: string | null;
    pincode: string | null;
    latitude: number | null;
    longitude: number | null;
    logoFileId: string | null;
    coverFileId: string | null;
    timezone?: string;
    womenOnly: boolean;
    femaleInstructor: boolean;
    profile: CentreProfileData;
  };
  blockedDates: string[];
  documents: { fileId: string; fileName: string; kind: string }[];
  assessment: { percent: number; missing: string[]; ready: boolean };
  verification: { status: string; reviewNote: string | null } | null;
};

type StepDef = {
  id: string;
  num: string;
  title: string;
  short: string;
  description: string;
  fields: string[];
};

const STEPS: StepDef[] = [
  {
    id: "identity",
    num: "01",
    title: "Centre Identity",
    short: "Identity",
    description: "Official academy name, head coach details, contact numbers, affiliation, and logo.",
    fields: ["name", "centreType", "customCentreType", "ownerName", "phone", "whatsapp", "yearStarted"],
  },
  {
    id: "location",
    num: "02",
    title: "Location & Address",
    short: "Location",
    description: "Training venue street address, state, district, city, pincode, and optional map pin.",
    fields: ["address", "city", "pincode"],
  },
  {
    id: "disciplines",
    num: "03",
    title: "Martial Arts Disciplines",
    short: "Disciplines",
    description: "Select the martial arts and self-defence styles taught at your centre.",
    fields: ["disciplines", "customDiscipline"],
  },
  {
    id: "audience",
    num: "04",
    title: "Training Audience",
    short: "Audience",
    description: "Choose eligible age groups and women-focused training availability.",
    fields: ["ageGroups"],
  },
  {
    id: "amenities",
    num: "05",
    title: "Facilities & Amenities",
    short: "Facilities",
    description: "Highlight training mats, safety gear, changing rooms, and venue amenities.",
    fields: ["amenities"],
  },
  {
    id: "hours",
    num: "06",
    title: "Operational Hours",
    short: "Hours",
    description: "Set weekly operating days, opening and closing hours, and holiday/blocked dates.",
    fields: ["openDays", "openTime", "closeTime"],
  },
  {
    id: "about",
    num: "07",
    title: "About the Centre & Methodology",
    short: "About",
    description: "Describe your academy philosophy, step-by-step teaching approach, and program offerings.",
    fields: ["philosophy", "methodology", "offerings"],
  },
  {
    id: "payout",
    num: "08",
    title: "Payout Details",
    short: "Payouts",
    description: "Review platform commission rules and current sandbox payout configuration.",
    fields: [],
  },
  {
    id: "documents",
    num: "09",
    title: "Verification Documents",
    short: "Documents",
    description: "Upload private registration or academy proof for administrative verification.",
    fields: ["registrationProof"],
  },
  {
    id: "gallery",
    num: "10",
    title: "Gallery & Cover Image",
    short: "Gallery",
    description: "Upload centre photos and select the cover image shown on public listings.",
    fields: [],
  },
  {
    id: "review",
    num: "11",
    title: "Review & Submit",
    short: "Review",
    description: "Verify saved sections, confirm declarations, and submit your application for review.",
    fields: ["declarations"],
  },
];

const ERROR_ORDER = [
  "name",
  "centreType",
  "customCentreType",
  "ownerName",
  "phone",
  "whatsapp",
  "yearStarted",
  "address",
  "city",
  "pincode",
  "disciplines",
  "customDiscipline",
  "ageGroups",
  "openDays",
  "openTime",
  "closeTime",
  "philosophy",
  "methodology",
  "offerings",
  "registrationProof",
  "declarations",
];

function stepIndexForField(field: string): number {
  const idx = STEPS.findIndex((s) => s.fields.includes(field));
  return idx >= 0 ? idx : 0;
}

export function CentreProfileEditor({ initial }: { initial: Workspace }) {
  const router = useRouter();
  const profile = initial.centre?.profile || emptyProfileData();

  const knownCentreType =
    initial.centre?.centreType && (CENTRE_TYPES as readonly string[]).includes(initial.centre.centreType)
      ? initial.centre.centreType
      : initial.centre?.centreType
        ? "Other"
        : "";
  const initialCustomType =
    initial.centre?.centreType && !(CENTRE_TYPES as readonly string[]).includes(initial.centre.centreType)
      ? initial.centre.centreType
      : "";

  const [form, setForm] = useState({
    name: initial.centre?.name && initial.centre.name !== "Draft centre" ? initial.centre.name : "",
    ownerName: initial.user.name || "",
    phone: initial.centre?.phone || initial.user.phone || "",
    whatsapp: initial.centre?.whatsapp || "",
    centreType: knownCentreType,
    customCentreType: initialCustomType,
    designation: initial.centre?.designation || "",
    yearStarted: initial.centre?.yearStarted ? String(initial.centre.yearStarted) : "",
    affiliation: initial.centre?.affiliation || "",
    philosophy: initial.centre?.philosophy || "",
    methodology: initial.centre?.methodology || "",
    address: initial.centre?.address || "",
    city: initial.centre?.city || "",
    state: initial.centre?.state || "",
    district: initial.centre?.district || "",
    country: initial.centre?.country || "India",
    pincode: initial.centre?.pincode || "",
    latitude: initial.centre?.latitude ?? null,
    longitude: initial.centre?.longitude ?? null,
    mapAddress: profile.mapAddress || "",
    logoFileId: initial.centre?.logoFileId || "",
    coverFileId: initial.centre?.coverFileId || "",
    womenOnly: initial.centre?.womenOnly || false,
    femaleInstructor: initial.centre?.femaleInstructor || false,
    profile,
    blockedDates: initial.blockedDates,
    registrationProofFileId: profile.documents.registrationProofFileId || initial.documents[0]?.fileId || "",
    registrationProofFileName: initial.documents[0]?.fileName || (profile.documents.registrationProofFileId ? "Uploaded verification document" : ""),
  });

  const [persistedPercent, setPersistedPercent] = useState<number>(initial.assessment.percent);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [statusBanner, setStatusBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [submittedModal, setSubmittedModal] = useState(false);

  const [countries, setCountries] = useState<{ name: string }[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [todayStr, setTodayStr] = useState("");
  const [activeStep, setActiveStep] = useState<number>(0);

  // Restore last relevant incomplete step on first load if draft
  useEffect(() => {
    setTodayStr(new Date().toISOString().slice(0, 10));
    const draft = sessionStorage.getItem("fdf-centre-draft-name");
    if (draft && !form.name) {
      setForm((current) => ({ ...current, name: draft }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    api<{ name: string }[]>("/api/locations/countries")
      .then(setCountries)
      .catch(() => setCountries([{ name: "India" }]));
  }, []);

  useEffect(() => {
    if (!form.country) return;
    api<string[]>(`/api/locations/states?country=${encodeURIComponent(form.country)}`)
      .then(setStates)
      .catch(() => setStates([]));
  }, [form.country]);

  useEffect(() => {
    if (!form.country || !form.state) return;
    api<string[]>(`/api/locations/districts?country=${encodeURIComponent(form.country)}&state=${encodeURIComponent(form.state)}`)
      .then(setCities)
      .catch(() => setCities([]));
  }, [form.country, form.state]);

  function updateForm(updater: (prev: typeof form) => typeof form) {
    setDirty(true);
    setForm(updater);
  }

  function clearFieldError(field: string) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  const payload = useMemo(
    () => ({
      ...form,
      centreType: form.centreType === "Other" ? form.customCentreType || "Other" : form.centreType,
      yearStarted: form.yearStarted,
      logoFileId: form.logoFileId || null,
      coverFileId: form.coverFileId || null,
      latitude: form.latitude,
      longitude: form.longitude,
      profile: {
        ...form.profile,
        mapAddress: form.mapAddress,
        documents: { ...form.profile.documents, registrationProofFileId: form.registrationProofFileId },
      },
    }),
    [form],
  );

  // Per-step completion computed from actual entered/saved data
  const stepCompletion = useMemo(() => {
    const year = new Date().getFullYear();
    const yrNum = form.yearStarted ? Number(form.yearStarted) : null;
    const idOk =
      form.name.trim().length >= 2 &&
      Boolean(form.centreType) &&
      (form.centreType !== "Other" || form.customCentreType.trim().length >= 2) &&
      form.ownerName.trim().length >= 2 &&
      indianMobile(form.phone || "") &&
      (!yrNum || (yrNum >= 1950 && yrNum <= year));
    const locOk = form.address.trim().length >= 5 && form.city.trim().length >= 2 && /^\d{6}$/.test(form.pincode.trim());
    const discOk =
      form.profile.disciplines.length > 0 &&
      (!form.profile.disciplines.includes("Other") || form.profile.customDiscipline.trim().length >= 2);
    const audOk = form.profile.ageGroups.length > 0;
    const amenOk = form.profile.amenities.length > 0;
    const open = parseClock(form.profile.openTime);
    const close = parseClock(form.profile.closeTime);
    const hrsOk = form.profile.openDays.length > 0 && open !== null && close !== null && close > open;
    const aboutOk =
      form.philosophy.trim().length >= 20 &&
      form.methodology.trim().length >= 10 &&
      form.profile.offerings.length > 0;
    const payoutOk = true;
    const docsOk = Boolean(form.registrationProofFileId);
    const galleryOk = form.profile.galleryFileIds.length > 0;
    const decl = form.profile.declarations;
    const reviewOk = decl.accuracy && decl.credentials && decl.terms && decl.safety;
    return [idOk, locOk, discOk, audOk, amenOk, hrsOk, aboutOk, payoutOk, docsOk, galleryOk, reviewOk];
  }, [form]);

  function validateStep(stepIdx: number): Record<string, string> {
    const next: Record<string, string> = {};
    const year = new Date().getFullYear();
    if (stepIdx === 0) {
      if (form.name.trim().length < 2) next.name = "Please enter the Centre name (at least 2 characters).";
      if (!form.centreType.trim()) next.centreType = "Please select a centre type.";
      if (form.centreType === "Other" && form.customCentreType.trim().length < 2) {
        next.customCentreType = "Please specify the centre type.";
      }
      if (form.ownerName.trim().length < 2) next.ownerName = "Please enter the owner or head coach name.";
      if (!indianMobile(form.phone || "")) next.phone = "Please enter a valid 10-digit Indian mobile number.";
      if (form.whatsapp.trim() && !indianMobile(form.whatsapp)) next.whatsapp = "Please enter a valid 10-digit WhatsApp number.";
      if (form.yearStarted.trim()) {
        const y = Number(form.yearStarted);
        if (!Number.isInteger(y) || y < 1950 || y > year) {
          next.yearStarted = `Year started must be between 1950 and ${year}.`;
        }
      }
    } else if (stepIdx === 1) {
      if (form.address.trim().length < 5) next.address = "Please enter the training venue street address (at least 5 characters).";
      if (form.city.trim().length < 2) next.city = "Please enter the city.";
      if (!/^\d{6}$/.test(form.pincode.trim())) next.pincode = "Please enter a valid 6-digit pincode.";
    } else if (stepIdx === 2) {
      if (form.profile.disciplines.length === 0) next.disciplines = "Please select at least one martial arts discipline.";
      if (form.profile.disciplines.includes("Other") && form.profile.customDiscipline.trim().length < 2) {
        next.customDiscipline = "Please specify your custom martial arts discipline.";
      }
    } else if (stepIdx === 3) {
      if (form.profile.ageGroups.length === 0) next.ageGroups = "Please select at least one target age group.";
    } else if (stepIdx === 5) {
      if (form.profile.openDays.length === 0) next.openDays = "Please select at least one operating day.";
      const open = parseClock(form.profile.openTime);
      const close = parseClock(form.profile.closeTime);
      if (open === null) next.openTime = "Please enter a valid opening time.";
      if (close === null) next.closeTime = "Please enter a valid closing time.";
      if (open !== null && close !== null && close <= open) next.closeTime = "Closing time must be later than opening time.";
    } else if (stepIdx === 6) {
      if (form.philosophy.trim().length < 20) next.philosophy = "Please describe the centre in at least 20 characters.";
      if (form.methodology.trim().length < 10) next.methodology = "Please describe the teaching methodology in at least 10 characters.";
      if (form.profile.offerings.length === 0) next.offerings = "Please select at least one program offering.";
    } else if (stepIdx === 8) {
      if (!form.registrationProofFileId) next.registrationProof = "Please upload the required verification document.";
    } else if (stepIdx === 10) {
      const decl = form.profile.declarations;
      if (!decl.accuracy || !decl.credentials || !decl.terms || !decl.safety) {
        next.declarations = "Please confirm each declaration before submitting.";
      }
    }
    return next;
  }

  function validateAll(): Record<string, string> {
    return [0, 1, 2, 3, 5, 6, 8, 10].reduce<Record<string, string>>((acc, idx) => ({ ...acc, ...validateStep(idx) }), {});
  }

  function navigateToFirstError(nextErrors: Record<string, string>) {
    const firstKey = ERROR_ORDER.find((item) => nextErrors[item]) || Object.keys(nextErrors)[0];
    if (!firstKey) return;
    const targetStep = stepIndexForField(firstKey);
    setActiveStep(targetStep);
    setTimeout(() => {
      const el = document.getElementById(firstKey);
      if (el instanceof HTMLElement) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
      }
    }, 60);
  }

  async function upload(file: File, visibility: "PUBLIC" | "PRIVATE", purpose: string) {
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type)) {
      throw new Error("Unsupported file type. Upload a JPG, PNG, WEBP, or PDF file.");
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error("File is too large. Maximum size is 5 MB.");
    }
    const body = new FormData();
    body.set("file", file);
    body.set("visibility", visibility);
    body.set("purpose", purpose);
    body.set("kind", purpose);
    const saved = await api<{ id: string }>("/api/uploads", { method: "POST", body });
    return saved.id;
  }

  async function saveDraft(advanceToNext = false) {
    if (pending || savingDraft) return;
    if (advanceToNext) {
      const stepErrs = validateStep(activeStep);
      if (Object.keys(stepErrs).length > 0) {
        setErrors((prev) => ({ ...prev, ...stepErrs }));
        navigateToFirstError(stepErrs);
        return;
      }
    }
    setSavingDraft(true);
    setStatusBanner(null);
    try {
      const updated = await api<Workspace>("/api/martial-arts/centre/profile", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      if (updated?.assessment?.percent !== undefined) {
        setPersistedPercent(updated.assessment.percent);
      }
      setErrors({});
      setDirty(false);
      setLastSavedAt(new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit" }).format(new Date()));
      setStatusBanner({ kind: "ok", text: "Draft saved successfully." });
      if (advanceToNext && activeStep < STEPS.length - 1) {
        setActiveStep((s) => Math.min(STEPS.length - 1, s + 1));
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      router.refresh();
    } catch (error) {
      const details = error instanceof ApiClientError ? error.details : undefined;
      if (details) {
        setErrors(details);
        navigateToFirstError(details);
      }
      setStatusBanner({
        kind: "err",
        text: error instanceof Error ? error.message : "Could not save draft. Please try again.",
      });
    } finally {
      setSavingDraft(false);
    }
  }

  async function submitApplication() {
    if (pending || savingDraft) return;
    const allErrs = validateAll();
    if (Object.keys(allErrs).length > 0) {
      setErrors(allErrs);
      setStatusBanner({ kind: "err", text: "Please complete the highlighted required fields before submitting." });
      navigateToFirstError(allErrs);
      return;
    }

    setPending(true);
    setStatusBanner(null);
    try {
      const updated = await api<Workspace>("/api/martial-arts/centre/profile", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      if (updated?.assessment?.percent !== undefined) {
        setPersistedPercent(updated.assessment.percent);
      }
      await api("/api/martial-arts/centre/submit", { method: "POST" });
      setErrors({});
      setDirty(false);
      setSubmittedModal(true);
      router.refresh();
    } catch (error) {
      const details = error instanceof ApiClientError ? error.details : undefined;
      if (details) {
        setErrors(details);
        navigateToFirstError(details);
      }
      setStatusBanner({
        kind: "err",
        text: error instanceof Error ? error.message : "Could not submit application.",
      });
    } finally {
      setPending(false);
    }
  }

  function toggleList(list: string[], value: string) {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  const currentStep = STEPS[activeStep];
  const verificationStatus = initial.verification?.status || "DRAFT";
  const isApproved = verificationStatus === "APPROVED";
  const isChangesRequested = verificationStatus === "CHANGES_REQUESTED";

  return (
    <div className="min-w-0 space-y-5">
      {/* Top Status & Unsaved Indicator */}
      {isChangesRequested && initial.verification?.reviewNote ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="min-w-0">
            <p className="font-bold">Administrative Update Requested</p>
            <p className="mt-0.5 text-amber-900">{initial.verification.reviewNote}</p>
          </div>
        </div>
      ) : null}

      {isApproved ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-900">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Approved Centre Profile — Permitted updates save directly to your verified academy record.
          </div>
          {dirty ? <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-800">Unsaved changes</span> : null}
        </div>
      ) : null}

      {/* Mobile & Tablet Step Selector */}
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Profile Completion</p>
            <p className="text-lg font-black text-[#0f172a]">
              Step {currentStep.num} of {STEPS.length} · {persistedPercent}%
            </p>
          </div>
          {dirty ? <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">Unsaved</span> : null}
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#ffe4e6]">
          <div className="h-full rounded-full bg-[#f43f5e] transition-all duration-500" style={{ width: `${persistedPercent}%` }} />
        </div>
        <label className="mt-3 block text-xs font-semibold text-[#334155]">
          Jump to section
          <select
            value={activeStep}
            onChange={(e) => setActiveStep(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm font-semibold text-[#0f172a]"
          >
            {STEPS.map((s, idx) => (
              <option key={s.id} value={idx}>
                {s.num}. {s.title} {stepCompletion[idx] ? "✓" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Main 2-Column Wizard Layout */}
      <div className="grid min-w-0 gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        {/* Left Navigation Panel (Desktop) */}
        <aside className="hidden h-max rounded-3xl border border-[#e2e8f0] bg-white p-5 lg:sticky lg:top-20 lg:block">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Profile Completion</p>
            <span className="text-sm font-black text-[#e11d48]">{persistedPercent}%</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#ffe4e6]">
            <div className="h-full rounded-full bg-[#f43f5e] transition-all duration-500" style={{ width: `${persistedPercent}%` }} />
          </div>
          {lastSavedAt ? <p className="mt-1.5 text-[11px] text-[#64748b]">Last saved at {lastSavedAt}</p> : null}

          <ol className="mt-4 space-y-1">
            {STEPS.map((step, idx) => {
              const isCurrent = idx === activeStep;
              const isDone = stepCompletion[idx];
              const hasStepError = step.fields.some((f) => Boolean(errors[f]));
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                      isCurrent
                        ? "bg-[#fff1f2] text-[#e11d48] ring-1 ring-[#fecdd3]"
                        : hasStepError
                          ? "bg-red-50 text-red-700"
                          : "text-[#334155] hover:bg-[#f8fafc]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                          hasStepError
                            ? "bg-red-600 text-white"
                            : isCurrent
                              ? "bg-[#f43f5e] text-white"
                              : isDone
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-[#f1f5f9] text-[#64748b]"
                        }`}
                      >
                        {hasStepError ? "!" : isDone && !isCurrent ? "✓" : step.num}
                      </span>
                      <span className="truncate">{step.short}</span>
                    </span>
                    {isChangesRequested && !isDone ? <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" /> : null}
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>

        {/* Right Active Form Card */}
        <div className="min-w-0 space-y-4">
          {statusBanner ? (
            <div
              role="status"
              className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium ${
                statusBanner.kind === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-[#fecdd3] bg-[#fff1f2] text-[#9f1239]"
              }`}
            >
              <span className="flex items-center gap-2">
                {statusBanner.kind === "ok" ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <AlertCircle className="h-4 w-4 shrink-0 text-[#e11d48]" />}
                {statusBanner.text}
              </span>
            </div>
          ) : null}

          <section className="min-w-0 rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs sm:p-7">
            {/* Step Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#f1f5f9] pb-4">
              <div className="min-w-0">
                <span className="inline-flex items-center rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-bold text-[#e11d48]">
                  Step {currentStep.num} of {STEPS.length}
                </span>
                <h2 className="mt-1.5 text-xl font-black text-[#0f172a]">{currentStep.title}</h2>
                <p className="mt-0.5 text-sm text-[#64748b]">{currentStep.description}</p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                  stepCompletion[activeStep]
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-[#e2e8f0] bg-[#f8fafc] text-[#64748b]"
                }`}
              >
                {stepCompletion[activeStep] ? <Check className="h-3.5 w-3.5" /> : null}
                {stepCompletion[activeStep] ? "Section Complete" : "In Progress"}
              </span>
            </div>

            {/* Active Step Body */}
            <div className="mt-6 min-w-0 space-y-5">
              {activeStep === 0 && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FieldInput
                      id="name"
                      label="Centre Name"
                      required
                      value={form.name}
                      error={errors.name}
                      placeholder="e.g. Rose Self-Defence Dojo"
                      onChange={(name) => {
                        clearFieldError("name");
                        updateForm((p) => ({ ...p, name }));
                      }}
                    />
                    <FieldSelect
                      id="centreType"
                      label="Centre Type"
                      required
                      value={form.centreType}
                      error={errors.centreType}
                      options={CENTRE_TYPES}
                      onChange={(centreType) => {
                        clearFieldError("centreType");
                        updateForm((p) => ({ ...p, centreType }));
                      }}
                    />
                    {form.centreType === "Other" ? (
                      <FieldInput
                        id="customCentreType"
                        label="Custom Centre Type"
                        required
                        value={form.customCentreType}
                        error={errors.customCentreType}
                        onChange={(customCentreType) => {
                          clearFieldError("customCentreType");
                          updateForm((p) => ({ ...p, customCentreType }));
                        }}
                      />
                    ) : null}
                    <FieldInput
                      id="ownerName"
                      label="Owner / Head Coach Name"
                      required
                      value={form.ownerName}
                      error={errors.ownerName}
                      onChange={(ownerName) => {
                        clearFieldError("ownerName");
                        updateForm((p) => ({ ...p, ownerName }));
                      }}
                    />
                    <FieldInput
                      id="designation"
                      label="Professional Designation"
                      value={form.designation}
                      placeholder="e.g. Chief Sensei / Head Coach"
                      onChange={(designation) => updateForm((p) => ({ ...p, designation }))}
                    />
                    <div>
                      <label className="block text-xs font-bold text-[#0f172a]">Registered Email (Verified)</label>
                      <input
                        type="email"
                        value={initial.user.email}
                        readOnly
                        disabled
                        className="mt-1.5 w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2.5 text-sm text-[#64748b]"
                      />
                    </div>
                    <FieldInput
                      id="phone"
                      label="Official Mobile Number"
                      required
                      value={form.phone}
                      error={errors.phone}
                      placeholder="10-digit Indian mobile"
                      onChange={(phone) => {
                        clearFieldError("phone");
                        updateForm((p) => ({ ...p, phone }));
                      }}
                    />
                    <FieldInput
                      id="whatsapp"
                      label="WhatsApp Number"
                      value={form.whatsapp}
                      error={errors.whatsapp}
                      placeholder="Optional 10-digit WhatsApp"
                      onChange={(whatsapp) => {
                        clearFieldError("whatsapp");
                        updateForm((p) => ({ ...p, whatsapp }));
                      }}
                    />
                    <FieldInput
                      id="yearStarted"
                      label="Year Started"
                      value={form.yearStarted}
                      error={errors.yearStarted}
                      placeholder={`1950–${new Date().getFullYear()}`}
                      onChange={(yearStarted) => {
                        clearFieldError("yearStarted");
                        updateForm((p) => ({ ...p, yearStarted }));
                      }}
                    />
                    <FieldInput
                      id="affiliation"
                      label="Federation / Style Affiliation (Self-Declared)"
                      value={form.affiliation}
                      placeholder="Optional federation or association"
                      onChange={(affiliation) => updateForm((p) => ({ ...p, affiliation }))}
                    />
                  </div>

                  <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
                    <p className="text-xs font-bold text-[#0f172a]">Centre Logo or Facade Image</p>
                    <p className="mt-0.5 text-xs text-[#64748b]">Supported: JPG, PNG, WEBP up to 5 MB.</p>
                    <div className="mt-3 flex flex-wrap items-center gap-4">
                      {form.logoFileId ? (
                        <div className="relative h-20 w-20 overflow-hidden rounded-2xl border border-[#fecdd3] bg-white">
                          <img src={`/api/media/${form.logoFileId}`} alt="Centre logo" className="h-full w-full object-cover" />
                        </div>
                      ) : null}
                      <UploadDropzone
                        label={form.logoFileId ? "Replace Logo" : "Upload Logo"}
                        accept="image/jpeg,image/png,image/webp"
                        onFile={async (file) => {
                          const id = await upload(file, "PUBLIC", "centre-logo");
                          updateForm((p) => ({ ...p, logoFileId: id }));
                        }}
                      />
                      {form.logoFileId ? (
                        <button
                          type="button"
                          onClick={() => updateForm((p) => ({ ...p, logoFileId: "" }))}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-semibold text-[#64748b] hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                </>
              )}

              {activeStep === 1 && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <FieldInput
                        id="address"
                        label="Street / Hall / Landmark"
                        required
                        value={form.address}
                        error={errors.address}
                        placeholder="Full training venue address"
                        onChange={(address) => {
                          clearFieldError("address");
                          updateForm((p) => ({ ...p, address }));
                        }}
                      />
                    </div>
                    <FieldSelect
                      id="country"
                      label="Country"
                      value={form.country}
                      options={countries.map((c) => c.name)}
                      onChange={(country) => updateForm((p) => ({ ...p, country, state: "", district: "" }))}
                    />
                    <FieldSelect
                      id="state"
                      label="State"
                      value={form.state}
                      options={states}
                      onChange={(state) => updateForm((p) => ({ ...p, state, district: "" }))}
                    />
                    <FieldSelect
                      id="district"
                      label="District"
                      value={form.district}
                      options={cities}
                      onChange={(district) => updateForm((p) => ({ ...p, district, city: district || p.city }))}
                    />
                    <FieldInput
                      id="city"
                      label="City"
                      required
                      value={form.city}
                      error={errors.city}
                      onChange={(city) => {
                        clearFieldError("city");
                        updateForm((p) => ({ ...p, city }));
                      }}
                    />
                    <FieldInput
                      id="pincode"
                      label="6-Digit Pincode"
                      required
                      value={form.pincode}
                      error={errors.pincode}
                      placeholder="e.g. 560001"
                      onChange={(pincode) => {
                        clearFieldError("pincode");
                        updateForm((p) => ({ ...p, pincode: pincode.replace(/\D/g, "").slice(0, 6) }));
                      }}
                    />
                  </div>
                  <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
                    <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[#0f172a]">
                      <MapPin className="h-4 w-4 text-[#f43f5e]" />
                      Training Venue Map Pin (Optional)
                    </div>
                    <ClinicMapPicker
                      title="Training venue location"
                      emptyLabel="No map location selected. You can continue using the written address above."
                      latitude={form.latitude}
                      longitude={form.longitude}
                      mapAddress={form.mapAddress}
                      googleMapsUrl={form.latitude && form.longitude ? `https://www.google.com/maps?q=${form.latitude},${form.longitude}` : ""}
                      onSelect={(loc) =>
                        updateForm((p) => ({ ...p, latitude: loc.latitude, longitude: loc.longitude, mapAddress: loc.mapAddress }))
                      }
                    />
                  </div>
                </>
              )}

              {activeStep === 2 && (
                <>
                  <ChipGrid
                    id="disciplines"
                    values={form.profile.disciplines}
                    options={MARTIAL_DISCIPLINES}
                    error={errors.disciplines}
                    onToggle={(value) => {
                      clearFieldError("disciplines");
                      updateForm((p) => ({
                        ...p,
                        profile: { ...p.profile, disciplines: toggleList(p.profile.disciplines, value) },
                      }));
                    }}
                  />
                  {form.profile.disciplines.includes("Other") ? (
                    <FieldInput
                      id="customDiscipline"
                      label="Custom Martial Arts Discipline"
                      required
                      value={form.profile.customDiscipline}
                      error={errors.customDiscipline}
                      onChange={(customDiscipline) => {
                        clearFieldError("customDiscipline");
                        updateForm((p) => ({ ...p, profile: { ...p.profile, customDiscipline } }));
                      }}
                    />
                  ) : null}
                </>
              )}

              {activeStep === 3 && (
                <>
                  <div className="flex items-start gap-2.5 rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/70 p-3.5 text-xs text-[#9f1239]">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>
                      Under-18 enrollment stays unavailable until an approved guardian-consent workflow is active. Adult women members must be 18 years or older.
                    </p>
                  </div>
                  <div id="ageGroups" className="grid gap-3 sm:grid-cols-2">
                    {AGE_GROUPS.map((grp) => {
                      const active = form.profile.ageGroups.includes(grp.id);
                      return (
                        <button
                          key={grp.id}
                          type="button"
                          onClick={() => {
                            clearFieldError("ageGroups");
                            updateForm((p) => ({
                              ...p,
                              profile: { ...p.profile, ageGroups: toggleList(p.profile.ageGroups, grp.id) },
                            }));
                          }}
                          className={`flex items-center justify-between rounded-2xl border p-4 text-left transition ${
                            active
                              ? "border-[#f43f5e] bg-[#fff1f2] text-[#9f1239]"
                              : "border-[#e2e8f0] bg-white text-[#334155] hover:border-[#fecdd3]"
                          }`}
                        >
                          <span className="text-sm font-bold">{grp.label}</span>
                          <span className={`grid h-5 w-5 place-items-center rounded-full text-xs ${active ? "bg-[#f43f5e] text-white" : "border border-[#cbd5e1]"}`}>
                            {active ? "✓" : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {errors.ageGroups ? <p className="text-xs font-medium text-[#e11d48]">{errors.ageGroups}</p> : null}

                  <div className="space-y-2.5 pt-2">
                    <label className="flex items-center gap-3 rounded-2xl border border-[#e2e8f0] p-3.5 text-sm font-medium text-[#0f172a]">
                      <input
                        type="checkbox"
                        checked={form.womenOnly}
                        onChange={(e) => updateForm((p) => ({ ...p, womenOnly: e.target.checked }))}
                        className="h-4 w-4 accent-[#f43f5e]"
                      />
                      Dedicated women-only training batches available
                    </label>
                    <label className="flex items-center gap-3 rounded-2xl border border-[#e2e8f0] p-3.5 text-sm font-medium text-[#0f172a]">
                      <input
                        type="checkbox"
                        checked={form.femaleInstructor}
                        onChange={(e) => updateForm((p) => ({ ...p, femaleInstructor: e.target.checked }))}
                        className="h-4 w-4 accent-[#f43f5e]"
                      />
                      Female instructor available on staff
                    </label>
                  </div>
                </>
              )}

              {activeStep === 4 && (
                <>
                  <ChipGrid
                    values={form.profile.amenities}
                    options={AMENITIES}
                    onToggle={(value) =>
                      updateForm((p) => ({
                        ...p,
                        profile: { ...p.profile, amenities: toggleList(p.profile.amenities, value) },
                      }))
                    }
                  />
                  {form.profile.amenities.includes("Other") ? (
                    <FieldInput
                      label="Custom Facility / Amenity"
                      value={form.profile.customAmenity}
                      onChange={(customAmenity) => updateForm((p) => ({ ...p, profile: { ...p.profile, customAmenity } }))}
                    />
                  ) : null}
                </>
              )}

              {activeStep === 5 && (
                <>
                  <div>
                    <p className="mb-2 text-xs font-bold text-[#0f172a]">
                      Operating Days <span className="text-[#f43f5e]">*</span>
                    </p>
                    <ChipGrid
                      id="openDays"
                      values={form.profile.openDays}
                      options={WEEKDAYS}
                      error={errors.openDays}
                      onToggle={(value) => {
                        clearFieldError("openDays");
                        updateForm((p) => ({
                          ...p,
                          profile: { ...p.profile, openDays: toggleList(p.profile.openDays, value) },
                        }));
                      }}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FieldInput
                      id="openTime"
                      label="Opening Time"
                      type="time"
                      required
                      value={form.profile.openTime}
                      error={errors.openTime}
                      onChange={(openTime) => {
                        clearFieldError("openTime");
                        updateForm((p) => ({ ...p, profile: { ...p.profile, openTime } }));
                      }}
                    />
                    <FieldInput
                      id="closeTime"
                      label="Closing Time"
                      type="time"
                      required
                      value={form.profile.closeTime}
                      error={errors.closeTime}
                      onChange={(closeTime) => {
                        clearFieldError("closeTime");
                        updateForm((p) => ({ ...p, profile: { ...p.profile, closeTime } }));
                      }}
                    />
                  </div>
                  <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
                    <label htmlFor="blockedDate" className="block text-xs font-bold text-[#0f172a]">
                      Blocked / Holiday Dates ({initial.centre?.timezone || "Asia/Kolkata"})
                    </label>
                    <p className="mt-0.5 text-xs text-[#64748b]">
                      Select future dates when the centre is closed. Blocked dates are unavailable for new member bookings and sessions.
                    </p>
                    <input
                      id="blockedDate"
                      type="date"
                      min={todayStr || undefined}
                      onChange={(e) => {
                        const date = e.target.value;
                        if (!date || form.blockedDates.includes(date)) return;
                        updateForm((p) => ({ ...p, blockedDates: [...p.blockedDates, date].sort() }));
                      }}
                      className="mt-2 max-w-xs rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-sm"
                    />
                    {form.blockedDates.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {form.blockedDates.map((date) => (
                          <button
                            key={date}
                            type="button"
                            onClick={() => updateForm((p) => ({ ...p, blockedDates: p.blockedDates.filter((d) => d !== date) }))}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#fecdd3] bg-[#fff1f2] px-3 py-1 text-xs font-semibold text-[#9f1239]"
                          >
                            {date} <span aria-hidden="true">×</span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </>
              )}

              {activeStep === 6 && (
                <>
                  <FieldTextarea
                    id="philosophy"
                    label="About the Centre & Philosophy"
                    required
                    minHint={20}
                    value={form.philosophy}
                    error={errors.philosophy}
                    onChange={(philosophy) => {
                      clearFieldError("philosophy");
                      updateForm((p) => ({ ...p, philosophy }));
                    }}
                  />
                  <FieldTextarea
                    id="methodology"
                    label="How We Teach & Training Methodology"
                    required
                    minHint={10}
                    value={form.methodology}
                    error={errors.methodology}
                    onChange={(methodology) => {
                      clearFieldError("methodology");
                      updateForm((p) => ({ ...p, methodology }));
                    }}
                  />
                  <div>
                    <p className="mb-2 text-xs font-bold text-[#0f172a]">
                      Program Offerings <span className="text-[#f43f5e]">*</span>
                    </p>
                    <ChipGrid
                      id="offerings"
                      values={form.profile.offerings}
                      options={OFFERINGS}
                      error={errors.offerings}
                      onToggle={(value) => {
                        clearFieldError("offerings");
                        updateForm((p) => ({
                          ...p,
                          profile: { ...p.profile, offerings: toggleList(p.profile.offerings, value) },
                        }));
                      }}
                    />
                  </div>
                </>
              )}

              {activeStep === 7 && (
                <div className="space-y-4 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold tracking-wider text-[#64748b] uppercase">Payout Configuration</p>
                      <p className="mt-1 text-base font-extrabold text-[#0f172a]">
                        Status: {form.profile.payout.status === "DEFERRED" ? "Deferred (Sandbox Mode)" : form.profile.payout.status}
                      </p>
                    </div>
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                      Deferred
                    </span>
                  </div>
                  <p className="text-sm text-[#334155]">
                    Live bank payouts are not enabled on this portal. Bank account numbers are not collected here. All student fee collections operate in sandbox mode using the platform&apos;s centralized commission rule at purchase time.
                  </p>
                </div>
              )}

              {activeStep === 8 && (
                <div id="registrationProof" className="space-y-4">
                  <div className="flex items-start gap-2.5 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 text-xs text-[#475569]">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#e11d48]" />
                    <p>
                      Verification documents are stored privately and are accessible only to authorized Fight D Fear verification administrators. Uploading a file does not auto-approve your centre.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#e2e8f0] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#0f172a]">
                          Centre Registration / Academy Proof <span className="text-[#f43f5e]">*</span>
                        </p>
                        <p className="text-xs text-[#64748b]">Supported formats: PDF, JPG, PNG, WEBP · Max 5 MB</p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                          form.registrationProofFileId ? "bg-emerald-50 text-emerald-700" : "bg-[#fff1f2] text-[#be123c]"
                        }`}
                      >
                        {form.registrationProofFileId ? "Uploaded" : "Required"}
                      </span>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <UploadDropzone
                        label={form.registrationProofFileId ? "Replace Verification Document" : "Upload Verification Document"}
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        onFile={async (file) => {
                          const id = await upload(file, "PRIVATE", "verification");
                          clearFieldError("registrationProof");
                          updateForm((p) => ({
                            ...p,
                            registrationProofFileId: id,
                            registrationProofFileName: file.name,
                          }));
                        }}
                      />
                    </div>
                    {form.registrationProofFileId ? (
                      <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-900">
                        <FileText className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span className="truncate">{form.registrationProofFileName || "Verification document attached"}</span>
                      </div>
                    ) : null}
                    {errors.registrationProof ? (
                      <p className="mt-2 text-xs font-medium text-[#e11d48]">{errors.registrationProof}</p>
                    ) : null}
                  </div>
                </div>
              )}

              {activeStep === 9 && (
                <div className="space-y-4">
                  <UploadDropzone
                    label="Add Gallery Photo"
                    accept="image/jpeg,image/png,image/webp"
                    onFile={async (file) => {
                      const id = await upload(file, "PUBLIC", "centre-gallery");
                      updateForm((p) => ({
                        ...p,
                        profile: { ...p.profile, galleryFileIds: [...p.profile.galleryFileIds, id] },
                        coverFileId: p.coverFileId || id,
                      }));
                    }}
                  />
                  {form.profile.galleryFileIds.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                      {form.profile.galleryFileIds.map((id) => {
                        const isCover = form.coverFileId === id;
                        return (
                          <div key={id} className={`overflow-hidden rounded-2xl border ${isCover ? "border-[#f43f5e] ring-2 ring-[#fecdd3]" : "border-[#e2e8f0]"} bg-white`}>
                            <div className="relative h-28 w-full bg-[#f8fafc]">
                              <img src={`/api/media/${id}`} alt="Centre gallery" className="h-full w-full object-cover" />
                              {isCover ? (
                                <span className="absolute top-2 left-2 rounded-full bg-[#f43f5e] px-2 py-0.5 text-[10px] font-bold text-white">
                                  Current Cover
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center justify-between gap-2 p-2.5 text-xs">
                              <button
                                type="button"
                                onClick={() => updateForm((p) => ({ ...p, coverFileId: id }))}
                                className="font-bold text-[#e11d48] hover:underline"
                              >
                                {isCover ? "Cover" : "Set as Cover"}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateForm((p) => ({
                                    ...p,
                                    profile: {
                                      ...p.profile,
                                      galleryFileIds: p.profile.galleryFileIds.filter((item) => item !== id),
                                    },
                                    coverFileId: p.coverFileId === id ? "" : p.coverFileId,
                                  }))
                                }
                                className="text-[#64748b] hover:text-red-600"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-8 text-center text-xs text-[#64748b]">
                      <ImagePlus className="mx-auto mb-2 h-6 w-6 text-[#94a3b8]" />
                      No gallery photos added yet. Upload photos of your training hall and equipment.
                    </div>
                  )}
                </div>
              )}

              {activeStep === 10 && (
                <div className="space-y-5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {STEPS.slice(0, 10).map((s, idx) => (
                      <div key={s.id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0f172a]">
                            {s.num}. {s.title}
                          </p>
                          <p className={`text-[11px] font-semibold ${stepCompletion[idx] ? "text-emerald-700" : "text-amber-700"}`}>
                            {stepCompletion[idx] ? "Complete" : "Needs attention"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveStep(idx)}
                          className="shrink-0 rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1 text-xs font-bold text-[#334155] hover:border-[#fecdd3] hover:text-[#e11d48]"
                        >
                          Edit
                        </button>
                      </div>
                    ))}
                  </div>

                  <div id="declarations" className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
                    <p className="text-sm font-bold text-[#0f172a]">Required Declarations</p>
                    <div className="mt-3 space-y-2.5">
                      {(["accuracy", "credentials", "terms", "safety"] as const).map((key) => (
                        <label key={key} className="flex items-start gap-2.5 text-sm text-[#334155]">
                          <input
                            type="checkbox"
                            checked={form.profile.declarations[key]}
                            onChange={(e) => {
                              clearFieldError("declarations");
                              updateForm((p) => ({
                                ...p,
                                profile: {
                                  ...p.profile,
                                  declarations: { ...p.profile.declarations, [key]: e.target.checked },
                                },
                              }));
                            }}
                            className="mt-1 h-4 w-4 shrink-0 accent-[#f43f5e]"
                          />
                          <span>
                            I confirm{" "}
                            {key === "accuracy"
                              ? "all centre information provided is accurate and truthful."
                              : key === "credentials"
                                ? "all instructor and registration credentials are authentic."
                                : key === "terms"
                                  ? "agreement to Fight D Fear platform terms and policies."
                                  : "compliance with applicable women safety and safeguarding standards."}
                          </span>
                        </label>
                      ))}
                    </div>
                    {errors.declarations ? <p className="mt-2 text-xs font-medium text-[#e11d48]">{errors.declarations}</p> : null}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Navigation Controls */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#f1f5f9] pt-5">
              <div>
                {activeStep > 0 ? (
                  <button
                    type="button"
                    onClick={() => setActiveStep((s) => Math.max(0, s - 1))}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] transition hover:bg-[#f8fafc]"
                  >
                    <ArrowLeft className="h-4 w-4" /> Previous
                  </button>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={savingDraft || pending}
                  onClick={() => void saveDraft(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0f172a] transition hover:border-[#fecdd3] hover:bg-[#fff1f2]/50 disabled:opacity-60"
                >
                  {savingDraft ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 text-[#64748b]" />}
                  Save Draft
                </button>

                {activeStep < STEPS.length - 1 ? (
                  <button
                    type="button"
                    disabled={savingDraft || pending}
                    onClick={() => void saveDraft(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#e11d48] disabled:opacity-60"
                  >
                    Save &amp; Continue
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={pending || savingDraft}
                    onClick={() => void submitApplication()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#e11d48] disabled:opacity-60"
                  >
                    {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    {pending ? "Submitting…" : "Submit for Verification"}
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Submission Success Modal */}
      {submittedModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-success-heading"
          className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/50 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#fecdd3] bg-white p-7 text-center shadow-xl">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600">
              <Sparkles className="h-7 w-7" />
            </div>
            <h2 id="submit-success-heading" className="mt-4 text-xl font-black text-[#0f172a]">
              Application Submitted Successfully!
            </h2>
            <p className="mt-2 text-sm text-[#64748b]">
              Your Martial Arts Centre application has been submitted to the Fight D Fear verification team. You will be notified once your application has been reviewed.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmittedModal(false);
                router.push("/centres/verification-status");
                router.refresh();
              }}
              className="mt-6 w-full rounded-xl bg-[#f43f5e] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#e11d48]"
            >
              View Verification Status
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FieldInput({
  id,
  label,
  value,
  onChange,
  error,
  required,
  placeholder,
  type = "text",
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="block min-w-0 text-xs font-bold text-[#0f172a]">
      {label} {required ? <span className="text-[#f43f5e]">*</span> : null}
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 text-sm font-normal text-[#0f172a] ${
          error ? "border-[#f43f5e]" : "border-[#e2e8f0]"
        }`}
      />
      {error ? <span className="mt-1 block text-xs font-medium text-[#e11d48]">{error}</span> : null}
    </label>
  );
}

function FieldSelect({
  id,
  label,
  value,
  onChange,
  options,
  error,
  required,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  error?: string;
  required?: boolean;
}) {
  return (
    <label className="block min-w-0 text-xs font-bold text-[#0f172a]">
      {label} {required ? <span className="text-[#f43f5e]">*</span> : null}
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 text-sm font-normal text-[#0f172a] ${
          error ? "border-[#f43f5e]" : "border-[#e2e8f0]"
        }`}
      >
        <option value="">Select</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {error ? <span className="mt-1 block text-xs font-medium text-[#e11d48]">{error}</span> : null}
    </label>
  );
}

function FieldTextarea({
  id,
  label,
  value,
  onChange,
  error,
  required,
  minHint,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  minHint?: number;
}) {
  const len = value.trim().length;
  return (
    <label className="block min-w-0 text-xs font-bold text-[#0f172a]">
      {label} {required ? <span className="text-[#f43f5e]">*</span> : null}
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`mt-1.5 min-h-28 w-full rounded-xl border bg-white px-3 py-2.5 text-sm font-normal text-[#0f172a] ${
          error ? "border-[#f43f5e]" : "border-[#e2e8f0]"
        }`}
      />
      <span className="mt-1 flex items-center justify-between text-[11px] font-normal text-[#64748b]">
        <span>{len} characters</span>
        {minHint ? <span>Minimum {minHint} characters</span> : null}
      </span>
      {error ? <span className="mt-1 block text-xs font-medium text-[#e11d48]">{error}</span> : null}
    </label>
  );
}

function ChipGrid({
  id,
  values,
  options,
  onToggle,
  error,
}: {
  id?: string;
  values: string[];
  options: readonly string[];
  onToggle: (value: string) => void;
  error?: string;
}) {
  return (
    <div id={id} className="min-w-0">
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = values.includes(option);
          return (
            <button
              key={option}
              type="button"
              onClick={() => onToggle(option)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-[#f43f5e] bg-[#f43f5e] text-white shadow-xs"
                  : "border-[#fecdd3] bg-[#fff1f2] text-[#9f1239] hover:bg-[#ffe4e6]"
              }`}
            >
              {active ? `✓ ${option}` : option}
            </button>
          );
        })}
      </div>
      {error ? <p className="mt-2 text-xs font-medium text-[#e11d48]">{error}</p> : null}
    </div>
  );
}

function UploadDropzone({
  label,
  accept,
  onFile,
}: {
  label: string;
  accept: string;
  onFile: (file: File) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function handle(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setErr("");
    try {
      await onFile(file);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-w-0">
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void handle(e.dataTransfer.files?.[0]);
        }}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#fecdd3] bg-[#fff1f2] px-4 py-2.5 text-xs font-bold text-[#e11d48] transition hover:bg-[#ffe4e6]"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
        <span>{busy ? "Uploading…" : label}</span>
        <input type="file" accept={accept} className="sr-only" onChange={(e) => void handle(e.target.files?.[0])} />
      </label>
      {err ? <p className="mt-1.5 text-xs font-medium text-[#e11d48]">{err}</p> : null}
    </div>
  );
}
