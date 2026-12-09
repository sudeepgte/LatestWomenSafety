"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Landmark,
  MapPin,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCircle2,
} from "lucide-react";
import { api } from "@/lib/api-client";
import {
  GLOW_SECTIONS,
  assessGlowProfile,
  validateGlowSection,
  type GlowProfileData,
  type GlowSectionId,
} from "@/lib/glow-profile";
import { SuccessDialog } from "@/components/glow/glow-ui";
import {
  CredentialsSection,
  IdentitySection,
  LocationSection,
  PreferencesSection,
  SpecializationsSection,
} from "@/components/glow/wizard/glow-wizard-sections-a";
import {
  AboutSection,
  DeclarationsReviewSection,
  DocumentsSection,
  HoursSection,
  PayoutSection,
} from "@/components/glow/wizard/glow-wizard-sections-b";

type Props = {
  email: string;
  phone: string;
  initialProfile: GlowProfileData;
  initialSection?: GlowSectionId;
  mode?: "wizard" | "edit";
  status: string;
  reviewNote?: string | null;
  gallery: { id: string; fileId: string; caption: string; isCover: boolean; category: string }[];
  initialMedia?: { photoFileId?: string | null; logoFileId?: string | null; coverFileId?: string | null };
  onCancelEdit?: () => void;
  onViewProfile?: () => void;
};

type SaveState = "saved" | "unsaved" | "saving" | "draft-saved";

const SECTION_META: Record<
  GlowSectionId,
  { subtitle: string; icon: React.ReactNode }
> = {
  identity: {
    subtitle: "Business profile type, brand name, primary contact details & media.",
    icon: <Building2 className="h-4 w-4" />,
  },
  credentials: {
    subtitle: "Professional experience, training credentials & service languages.",
    icon: <Award className="h-4 w-4" />,
  },
  location: {
    subtitle: "Studio address, pin verification & mobile service coverage.",
    icon: <MapPin className="h-4 w-4" />,
  },
  specializations: {
    subtitle: "Select the beauty, hair, skin, nail & grooming services you offer.",
    icon: <Sparkles className="h-4 w-4" />,
  },
  preferences: {
    subtitle: "Client preferences, service delivery modes, amenities & payment options.",
    icon: <SlidersHorizontal className="h-4 w-4" />,
  },
  hours: {
    subtitle: "Weekly operating shifts, slot intervals & booking lead-time rules.",
    icon: <Clock className="h-4 w-4" />,
  },
  about: {
    subtitle: "Introduce your studio story, hygiene standards & client experience.",
    icon: <UserCircle2 className="h-4 w-4" />,
  },
  payout: {
    subtitle: "Settlement account details (kept private; live payouts remain deferred).",
    icon: <Landmark className="h-4 w-4" />,
  },
  documents: {
    subtitle: "Private verification documents & public portfolio showcase photos.",
    icon: <FileText className="h-4 w-4" />,
  },
  declarations: {
    subtitle: "Review every section, confirm compliance declarations & submit.",
    icon: <ShieldCheck className="h-4 w-4" />,
  },
};

async function uploadFile(file: File, purpose: string, visibility: "PUBLIC" | "PRIVATE", kind?: string) {
  const form = new FormData();
  form.set("file", file);
  form.set("purpose", purpose);
  form.set("visibility", visibility);
  if (kind) form.set("kind", kind);
  return api<{ id: string; fileName: string }>("/api/uploads", { method: "POST", body: form });
}

export function GlowProfileWizard({
  email,
  phone,
  initialProfile,
  initialSection = "identity",
  mode = "wizard",
  status,
  reviewNote,
  gallery,
  initialMedia,
  onCancelEdit,
  onViewProfile,
}: Props) {
  const router = useRouter();
  const [profile, setProfile] = useState(initialProfile);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const [section, setSection] = useState<GlowSectionId>(initialSection);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [messageKind, setMessageKind] = useState<"error" | "success">("error");
  const [pending, setPending] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [returnToReview, setReturnToReview] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [images, setImages] = useState(gallery);
  const [media, setMedia] = useState<{ photoFileId: string | null; logoFileId: string | null; coverFileId: string | null }>({
    photoFileId: initialMedia?.photoFileId || null,
    logoFileId: initialMedia?.logoFileId || null,
    coverFileId: initialMedia?.coverFileId || null,
  });

  const assessment = useMemo(() => assessGlowProfile(profile), [profile]);
  const index = GLOW_SECTIONS.findIndex((item) => item.id === section);
  const currentMeta = GLOW_SECTIONS[index] || GLOW_SECTIONS[0];
  const independent = profile.identity.providerType === "INDEPENDENT";
  const ownerDisplay = profile.identity.ownerName?.trim() || profile.identity.businessName?.trim() || "Partner";

  function patch(next: GlowProfileData) {
    profileRef.current = next;
    setProfile(next);
    setErrors({});
    setMessage("");
    setSaveState("unsaved");
  }

  function goToSection(target: GlowSectionId, opts?: { fromReview?: boolean }) {
    setErrors({});
    setMessage("");
    setMobileNavOpen(false);
    setReturnToReview(Boolean(opts?.fromReview) && target !== "declarations");
    setSection(target);
    requestAnimationFrame(() => {
      document.getElementById("glow-wizard-heading")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  async function onMediaUploaded(kind: "photo" | "logo" | "cover", fileId: string) {
    const mediaKey = kind === "photo" ? "photoFileId" : kind === "logo" ? "logoFileId" : "coverFileId";
    setMedia((prev) => ({ ...prev, [mediaKey]: fileId }));
    setSaveState("saving");
    try {
      await api("/api/glow/provider/profile", {
        method: "POST",
        body: JSON.stringify({ profile: profileRef.current, section, isDraft: true }),
      });
      await api("/api/glow/provider/media", {
        method: "POST",
        body: JSON.stringify({ kind, fileId }),
      });
      setSaveState("draft-saved");
      router.refresh();
    } catch {
      setSaveState("unsaved");
    }
  }

  async function persist(isDraft: boolean, next?: GlowSectionId) {
    const current = profileRef.current;
    const currentErrors = isDraft ? {} : validateGlowSection(current, section);
    setErrors(currentErrors);
    const first = Object.keys(currentErrors)[0];
    if (first) {
      setMessageKind("error");
      setMessage(currentErrors[first]);
      requestAnimationFrame(() => {
        const el = document.getElementById(`glow-${first}`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus?.();
      });
      return;
    }

    setPending(true);
    setSaveState("saving");
    setMessage("");
    try {
      await api("/api/glow/provider/profile", {
        method: "POST",
        body: JSON.stringify({ profile: current, section, isDraft }),
      });
      setSaveState(isDraft ? "draft-saved" : "saved");
      if (next) {
        if (next === "declarations") setReturnToReview(false);
        goToSection(next);
      } else if (mode === "edit") {
        setUpdated(true);
      } else {
        setMessageKind("success");
        setMessage(isDraft ? "Draft saved." : "Section saved.");
      }
      router.refresh();
    } catch (error) {
      setSaveState("unsaved");
      setMessageKind("error");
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
        const failedErrors = validateGlowSection(current, failed.id);
        setReturnToReview(false);
        setSection(failed.id);
        setErrors(failedErrors);
        setMessageKind("error");
        setMessage(failed.missing[0] || "Complete the highlighted section before submitting.");
        requestAnimationFrame(() => {
          document.getElementById("glow-wizard-heading")?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
      return;
    }

    setPending(true);
    setSaveState("saving");
    setMessage("");
    try {
      await api("/api/glow/provider/profile", {
        method: "POST",
        body: JSON.stringify({ profile: current, isDraft: false }),
      });
      await api("/api/glow/provider/submit", { method: "POST", body: JSON.stringify({}) });
      setSaveState("saved");
      setSubmitted(true);
      router.refresh();
    } catch (error) {
      setSaveState("unsaved");
      setMessageKind("error");
      setMessage(error instanceof Error ? error.message : "Submission failed.");
    } finally {
      setPending(false);
    }
  }

  const sectionProps = {
    profile,
    errors,
    independent,
    email,
    phone,
    patch,
    getLatest: () => profileRef.current,
    uploadFile,
    onMediaUploaded,
    media,
  };

  const saveLabel =
    saveState === "saving"
      ? "Saving…"
      : saveState === "unsaved"
        ? "Unsaved changes"
        : saveState === "draft-saved"
          ? "Draft saved"
          : "All changes saved";

  const saveBadgeStyle =
    saveState === "saving"
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : saveState === "unsaved"
        ? "bg-[#fff1f2] text-[#e11d48] border-[#fecdd3]"
        : "bg-emerald-50 text-[#059669] border-emerald-200";

  return (
    <div className="min-w-0 space-y-5 overflow-x-clip">
      {/* Compact Onboarding Header */}
      <header className="rounded-3xl border border-[#fecdd3] bg-gradient-to-r from-[#fff1f2] via-white to-[#fff1f2]/70 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#ffe4e6] px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#e11d48] uppercase">
                <Sparkles className="h-3 w-3" />
                Glow Space Onboarding
              </span>
              <span className="rounded-full border border-[#e2e8f0] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#334155]">
                {status.replaceAll("_", " ")}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${saveBadgeStyle}`}>
                {saveLabel}
              </span>
            </div>
            <h1 className="truncate text-lg font-black tracking-tight text-[#0f172a] sm:text-xl">
              {mode === "edit" ? `Edit Studio Profile · ${ownerDisplay}` : `Welcome, ${ownerDisplay}`}
            </h1>
            <p className="text-xs text-[#64748b] sm:text-sm">
              Step {index + 1} of {GLOW_SECTIONS.length} · {currentMeta.label}
            </p>
          </div>

            <div className="flex items-center gap-3">
            {onCancelEdit ? (
              <button
                type="button"
                onClick={onCancelEdit}
                className="rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-xs font-bold text-[#334155] hover:bg-slate-50"
              >
                Cancel Editing
              </button>
            ) : null}
            <div className="text-right">
              <p className="text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Completion</p>
              <p className="text-xl font-black text-[#e11d48]">{assessment.percent}%</p>
            </div>
            <div className="w-28 sm:w-36">
              <div className="h-2.5 overflow-hidden rounded-full bg-[#ffe4e6]">
                <div
                  className="h-full rounded-full bg-[#f43f5e] transition-all duration-500"
                  style={{ width: `${assessment.percent}%` }}
                />
              </div>
              <p className="mt-1 text-right text-[11px] font-semibold text-[#64748b]">
                {assessment.sections.filter((s) => s.complete).length}/{GLOW_SECTIONS.length} ready
              </p>
            </div>
          </div>
        </div>
      </header>

      {reviewNote ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-amber-800">Verification Reviewer Note</p>
            <p className="mt-0.5 text-sm">{reviewNote}</p>
          </div>
        </div>
      ) : null}

      {/* Mobile Compact Collapsible Step Navigator */}
      <div className="rounded-2xl border border-[#fecdd3] bg-white p-3.5 shadow-xs md:hidden">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-expanded={mobileNavOpen}
            className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-left"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#f43f5e] text-xs font-black text-white">
                {index + 1}
              </span>
              <span className="truncate text-sm font-bold text-[#0f172a]">{currentMeta.label}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="rounded-full bg-[#fff1f2] px-2 py-0.5 text-[11px] font-black text-[#e11d48]">
                {assessment.percent}%
              </span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-[#64748b] transition-transform ${mobileNavOpen ? "rotate-180" : ""}`} />
            </div>
          </button>
        </div>

        {mobileNavOpen ? (
          <nav aria-label="Mobile profile sections" className="mt-3 grid max-h-[55vh] gap-1.5 overflow-y-auto border-t border-[#f1f5f9] pt-3 sm:grid-cols-2">
            {GLOW_SECTIONS.map((item, itemIndex) => {
              const active = item.id === section;
              const done = assessment.sections.find((row) => row.id === item.id)?.complete;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goToSection(item.id)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                    active
                      ? "border-[#f43f5e] bg-[#fff1f2] text-[#e11d48]"
                      : "border-[#e2e8f0] bg-white text-[#334155] hover:bg-[#f8fafc]"
                  }`}
                >
                  <span className="flex min-w-0 items-start gap-2">
                    <span className="text-[11px] font-black">{itemIndex + 1}.</span>
                    <span className="break-words leading-snug">{item.label}</span>
                  </span>
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" />
                  ) : (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-[#cbd5e1]" />
                  )}
                </button>
              );
            })}
          </nav>
        ) : null}
      </div>

      {/* Main Split Stepper + Active Section Canvas */}
      <div className="grid items-start gap-5 md:grid-cols-[232px_minmax(0,1fr)] lg:gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        {/* Tablet & Desktop Sticky Interactive Vertical Progress Stepper */}
        <aside className="hidden md:sticky md:top-20 md:z-10 md:block md:self-start">
          <div className="max-h-[calc(100vh-6rem)] overflow-y-auto overscroll-contain rounded-3xl border border-[#e2e8f0] bg-white p-3.5 lg:p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#f1f5f9] pb-3">
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold tracking-wider text-[#e11d48] uppercase">10-Step Checklist</p>
                <p className="text-xs text-[#64748b]">Click any section to navigate</p>
              </div>
              <span className="shrink-0 rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-xs font-black text-[#e11d48]">
                {assessment.percent}%
              </span>
            </div>

            <nav aria-label="Profile completion steps" className="relative space-y-1">
              <div className="pointer-events-none absolute top-4 bottom-4 left-[19px] w-px bg-[#e2e8f0]" aria-hidden="true" />
              {GLOW_SECTIONS.map((item, itemIndex) => {
                const active = item.id === section;
                const done = assessment.sections.find((row) => row.id === item.id)?.complete;
                const meta = SECTION_META[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goToSection(item.id)}
                    className={`relative flex w-full items-start gap-2.5 rounded-2xl px-2.5 py-2 text-left transition ${
                      active
                        ? "bg-[#fff1f2] text-[#e11d48] ring-1 ring-[#fecdd3]"
                        : "text-[#334155] hover:bg-[#f8fafc]"
                    }`}
                  >
                    <span
                      className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition ${
                        active
                          ? "border-[#f43f5e] bg-[#f43f5e] text-white"
                          : done
                            ? "border-[#059669] bg-emerald-50 text-[#059669]"
                            : "border-[#cbd5e1] bg-white text-[#64748b]"
                      }`}
                    >
                      {done && !active ? <Check className="h-3.5 w-3.5" /> : meta.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-xs font-bold leading-snug">
                        {itemIndex + 1}. {item.label}
                      </p>
                      <p className="mt-0.5 text-[10px] font-medium text-[#64748b]">
                        {done ? "Complete" : active ? "In progress" : "Pending"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Active Section Container */}
        <section className="min-w-0">
          <div className="mx-auto max-w-4xl rounded-3xl border border-[#e2e8f0] bg-white p-4 sm:p-6 lg:p-7 shadow-xs">
            {/* Section Title Header */}
            <div id="glow-wizard-heading" className="scroll-mt-24 mb-6 flex flex-wrap items-start justify-between gap-3 border-b border-[#f1f5f9] pb-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#fff1f2] text-[#e11d48] ring-1 ring-[#fecdd3]">
                  {SECTION_META[section].icon}
                </div>
                <div>
                  <p className="text-[11px] font-extrabold tracking-wider text-[#e11d48] uppercase">
                    Section {index + 1} of {GLOW_SECTIONS.length}
                  </p>
                  <h2 className="text-lg font-black tracking-tight text-[#0f172a] sm:text-xl">
                    {currentMeta.label}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64748b] sm:text-sm">
                    {SECTION_META[section].subtitle}
                  </p>
                </div>
              </div>

              {returnToReview && section !== "declarations" ? (
                <button
                  type="button"
                  onClick={() => goToSection("declarations")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3 py-1.5 text-xs font-bold text-[#e11d48] hover:bg-[#ffe4e6]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Return to Review</span>
                </button>
              ) : null}
            </div>

            {/* Active Step Body */}
            <div className="min-w-0">
              {section === "identity" ? <IdentitySection {...sectionProps} /> : null}
              {section === "credentials" ? <CredentialsSection {...sectionProps} /> : null}
              {section === "location" ? <LocationSection {...sectionProps} /> : null}
              {section === "specializations" ? <SpecializationsSection {...sectionProps} /> : null}
              {section === "preferences" ? <PreferencesSection {...sectionProps} /> : null}
              {section === "hours" ? <HoursSection {...sectionProps} /> : null}
              {section === "about" ? <AboutSection {...sectionProps} /> : null}
              {section === "payout" ? <PayoutSection {...sectionProps} /> : null}
              {section === "documents" ? (
                <DocumentsSection {...sectionProps} images={images} setImages={setImages} />
              ) : null}
              {section === "declarations" ? (
                <DeclarationsReviewSection
                  profile={profile}
                  errors={errors}
                  independent={independent}
                  email={email}
                  phone={phone}
                  patch={patch}
                  getLatest={() => profileRef.current}
                  onJumpSection={(target) => goToSection(target, { fromReview: true })}
                />
              ) : null}
            </div>

            {/* Scoped Validation / Status Feedback Banner (only for current section) */}
            {message ? (
              <div
                role="status"
                className={`mt-6 flex items-start gap-2.5 rounded-2xl border p-3.5 text-sm font-semibold ${
                  messageKind === "success"
                    ? "border-emerald-200 bg-emerald-50 text-[#059669]"
                    : "border-[#fecdd3] bg-[#fff1f2] text-[#e11d48]"
                }`}
              >
                {messageKind === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{message}</span>
              </div>
            ) : null}

            {/* Consistent Action Footer */}
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#f1f5f9] pt-5">
              <div className="flex flex-wrap items-center gap-2">
                {index > 0 ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => goToSection(GLOW_SECTIONS[index - 1].id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-bold text-[#334155] hover:bg-[#f8fafc] disabled:opacity-60"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Previous</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => void persist(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-4 py-2.5 text-sm font-bold text-[#e11d48] hover:bg-[#ffe4e6] disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  <span>Save Draft</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {returnToReview && section !== "declarations" ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void persist(false, "declarations")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-[#0f172a] px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    <span>Save & Return to Review</span>
                  </button>
                ) : null}

                {index < GLOW_SECTIONS.length - 1 ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void persist(false, GLOW_SECTIONS[index + 1].id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#e11d48] disabled:opacity-60"
                  >
                    <span>{pending ? "Saving…" : "Save & Continue"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : mode === "edit" ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void persist(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#e11d48] disabled:opacity-60"
                  >
                    <span>{pending ? "Updating…" : "Update Profile"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void submitProfile()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#e11d48] disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{pending ? "Submitting…" : "Submit for Verification"}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      <SuccessDialog
        open={submitted}
        title="Profile Submitted Successfully"
        body="Your Glow Space profile has been submitted for Fight D Fear verification review."
        action="View Verification Status"
        onAction={() => {
          setSubmitted(false);
          router.push("/salons/verification-status");
        }}
        secondaryAction="Go to Dashboard"
        onSecondary={() => {
          setSubmitted(false);
          router.push("/salons/dashboard");
        }}
      />

      <SuccessDialog
        open={updated}
        title="Profile Updated Successfully"
        body="Your professional profile information has been saved successfully."
        action="View Updated Profile"
        onAction={() => {
          setUpdated(false);
          if (onViewProfile) onViewProfile();
          else router.push("/salons/profile");
        }}
      />
    </div>
  );
}
