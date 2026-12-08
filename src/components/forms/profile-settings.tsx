"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle2,
  Compass,
  Edit3,
  HeartHandshake,
  HelpCircle,
  Lock,
  Mail,
  MapPin,
  Phone,
  Save,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  User as UserIcon,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";
import { NAME_REGEX } from "@/validations/auth";

export type MemberProfileInitialData = {
  name: string;
  email: string;
  phone: string;
  timezone: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  mapAddress: string;
  gender: string;
  dateOfBirth: string;
  bio: string;
  avatarKey: string;
  emergencyName: string;
  emergencyPhone: string;
  emergencyLocation: string;
  emergencyLatitude: number | null;
  emergencyLongitude: number | null;
  emergencyRelationship: string;
  profileCompleted: boolean;
};

const PHONE_10_REGEX = /^\d{10}$/;
const RELATIONSHIPS = ["Mother", "Father", "Friend", "Sister", "Brother"] as const;

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function sanitizeTenDigitPhone(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length > 10 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

function validateDob(dobStr: string): string | null {
  if (!dobStr) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dobStr)) {
    return "Please enter a valid date of birth.";
  }
  const [y, m, d] = dobStr.split("-").map(Number);
  const dob = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(dob.getTime()) ||
    dob.getUTCFullYear() !== y ||
    dob.getUTCMonth() !== m - 1 ||
    dob.getUTCDate() !== d
  ) {
    return "Please enter a valid date of birth.";
  }
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  if (dob > todayUtc) {
    return "Date of birth cannot be a future date.";
  }
  const cutoff = new Date(Date.UTC(now.getFullYear() - 12, now.getMonth(), now.getDate()));
  if (dob > cutoff) {
    return "User must be at least 12 years old.";
  }
  return null;
}

function formatReadableDob(dobStr: string): string {
  if (!dobStr) return "Not provided";
  const [y, m, d] = dobStr.split("-").map(Number);
  if (!y || !m || !d) return dobStr;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(date.getTime())) return dobStr;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function getInitials(name: string, fallback = "FD"): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function calculateReadiness(data: MemberProfileInitialData) {
  const checks = [
    { label: "Full Name", ok: Boolean(data.name.trim().length >= 2) },
    { label: "Mobile Number", ok: PHONE_10_REGEX.test(data.phone.trim()) },
    { label: "City / Location", ok: Boolean(data.city.trim()) },
    { label: "Gender", ok: data.gender === "Female" || data.gender === "Other" },
    { label: "Emergency Contact Name", ok: Boolean(data.emergencyName.trim()) },
    { label: "Emergency Contact Number", ok: PHONE_10_REGEX.test(data.emergencyPhone.trim()) },
    { label: "Emergency Contact Location", ok: Boolean(data.emergencyLocation.trim()) },
    {
      label: "Emergency Relationship",
      ok: RELATIONSHIPS.includes(data.emergencyRelationship as (typeof RELATIONSHIPS)[number]),
    },
  ];
  const completedCount = checks.filter((c) => c.ok).length;
  const percent = Math.round((completedCount / checks.length) * 100);
  const missing = checks.filter((c) => !c.ok).map((c) => c.label);

  const personalOk = Boolean(data.name.trim() && (data.gender === "Female" || data.gender === "Other") && data.city.trim());
  const contactOk = Boolean(data.email.trim() && PHONE_10_REGEX.test(data.phone.trim()));
  const emergencyOk = Boolean(
    data.emergencyName.trim() &&
      PHONE_10_REGEX.test(data.emergencyPhone.trim()) &&
      data.emergencyLocation.trim() &&
      RELATIONSHIPS.includes(data.emergencyRelationship as (typeof RELATIONSHIPS)[number]),
  );
  const photoOk = Boolean(data.avatarKey);

  return {
    percent,
    missing,
    allRequiredComplete: missing.length === 0,
    personalOk,
    contactOk,
    emergencyOk,
    photoOk,
  };
}

export function ProfileSettings({ initial }: { initial: MemberProfileInitialData }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [saved, setSaved] = useState<MemberProfileInitialData>(initial);
  const [form, setForm] = useState<MemberProfileInitialData>(initial);
  const [editing, setEditing] = useState(!initial.profileCompleted);
  const [pending, setPending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [successModal, setSuccessModal] = useState(false);

  const todayIso = useMemo(() => getTodayIso(), []);
  const readiness = useMemo(() => calculateReadiness(saved), [saved]);
  const isDirty = useMemo(() => editing && JSON.stringify(form) !== JSON.stringify(saved), [editing, form, saved]);

  useEffect(() => {
    if (!isDirty) return;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  function setField<K extends keyof MemberProfileInitialData>(key: K, val: MemberProfileInitialData[K]) {
    setForm((prev) => ({ ...prev, [key]: val }));
    setErrors((prev) => {
      if (!prev[key] && !prev.form) return prev;
      const next = { ...prev };
      delete next[key];
      delete next.form;
      return next;
    });
  }

  function openEdit(focusSection?: "photo" | "personal" | "contact" | "emergency") {
    setForm(saved);
    setErrors({});
    setEditing(true);
    if (focusSection) {
      requestAnimationFrame(() => {
        document.getElementById(`member-${focusSection}-section`)?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    }
  }

  async function handlePhotoUpload(file: File, persistImmediately = false) {
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      const msg = "Profile photo must be JPG or PNG.";
      setErrors((p) => ({ ...p, avatarKey: msg }));
      push(msg, "err");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      const msg = "Profile photo must be 5 MB or smaller.";
      setErrors((p) => ({ ...p, avatarKey: msg }));
      push(msg, "err");
      return;
    }

    setUploading(true);
    setUploadProgress(25);
    setErrors((p) => {
      const next = { ...p };
      delete next.avatarKey;
      return next;
    });

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", "avatar");
      fd.append("visibility", "PUBLIC");
      setUploadProgress(65);
      const uploaded = await api<{ id: string }>("/api/uploads", { method: "POST", body: fd });
      setUploadProgress(100);
      setAvatarFailed(false);
      setField("avatarKey", uploaded.id);

      if (persistImmediately) {
        const cleanPhone = saved.phone.trim();
        const cleanEmPhone = saved.emergencyPhone.trim();
        await api("/api/auth/me", {
          method: "PUT",
          body: JSON.stringify({
            name: saved.name.trim(),
            timezone: saved.timezone || "Asia/Kolkata",
            avatarKey: uploaded.id,
            ...(PHONE_10_REGEX.test(cleanPhone) ? { phone: cleanPhone } : {}),
            ...(saved.city.trim() ? { city: saved.city.trim() } : {}),
            ...(saved.gender === "Female" || saved.gender === "Other" ? { gender: saved.gender } : {}),
            ...(saved.dateOfBirth && !validateDob(saved.dateOfBirth) ? { dateOfBirth: saved.dateOfBirth } : {}),
            ...(saved.emergencyName.trim() ? { emergencyName: saved.emergencyName.trim() } : {}),
            ...(PHONE_10_REGEX.test(cleanEmPhone) ? { emergencyPhone: cleanEmPhone } : {}),
            ...(saved.emergencyLocation.trim() ? { emergencyLocation: saved.emergencyLocation.trim() } : {}),
            ...(RELATIONSHIPS.includes(saved.emergencyRelationship as (typeof RELATIONSHIPS)[number])
              ? { emergencyRelationship: saved.emergencyRelationship }
              : {}),
          }),
        });
        setSaved((prev) => ({ ...prev, avatarKey: uploaded.id }));
        setForm((prev) => ({ ...prev, avatarKey: uploaded.id }));
        router.refresh();
      }
      push("Profile photo updated.", "ok");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not upload photo.";
      setErrors((p) => ({ ...p, avatarKey: msg }));
      push(msg, "err");
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 600);
    }
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;

    const nextErrs: Record<string, string> = {};
    const cleanName = form.name.trim();
    if (!cleanName || cleanName.length < 2) {
      nextErrs.name = "Full Name must be at least 2 characters.";
    } else if (!NAME_REGEX.test(cleanName)) {
      nextErrs.name = "Please enter a valid name using letters, spaces, hyphens, or apostrophes.";
    }

    const cleanPhone = sanitizeTenDigitPhone(form.phone);
    if (!PHONE_10_REGEX.test(cleanPhone)) {
      nextErrs.phone = "Enter a valid 10-digit mobile number.";
    }

    const cleanCity = form.city.trim();
    if (!cleanCity || cleanCity.length < 2) {
      nextErrs.city = "City / Location is required.";
    }

    if (form.gender !== "Female" && form.gender !== "Other") {
      nextErrs.gender = "Please select a valid gender.";
    }

    const dobErr = validateDob(form.dateOfBirth);
    if (dobErr) {
      nextErrs.dateOfBirth = dobErr;
    }

    const cleanEmName = form.emergencyName.trim();
    if (!cleanEmName || cleanEmName.length < 2) {
      nextErrs.emergencyName = "Emergency Contact Name is required.";
    } else if (!NAME_REGEX.test(cleanEmName)) {
      nextErrs.emergencyName = "Please enter a valid emergency contact name.";
    }

    const cleanEmPhone = sanitizeTenDigitPhone(form.emergencyPhone);
    if (!PHONE_10_REGEX.test(cleanEmPhone)) {
      nextErrs.emergencyPhone = "Enter a valid 10-digit emergency contact number.";
    }

    const cleanEmLocation = form.emergencyLocation.trim();
    if (!cleanEmLocation || cleanEmLocation.length < 2) {
      nextErrs.emergencyLocation = "Emergency Contact Location is required.";
    }

    if (!RELATIONSHIPS.includes(form.emergencyRelationship as (typeof RELATIONSHIPS)[number])) {
      nextErrs.emergencyRelationship = "Please select a relationship.";
    }

    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      push("Please fix the highlighted fields.", "err");
      return;
    }

    setErrors({});
    setPending(true);
    try {
      const payload = {
        name: cleanName,
        phone: cleanPhone,
        timezone: form.timezone || "Asia/Kolkata",
        city: cleanCity,
        latitude: form.latitude,
        longitude: form.longitude,
        mapAddress: form.mapAddress.trim(),
        gender: form.gender as "Female" | "Other",
        dateOfBirth: form.dateOfBirth || "",
        bio: form.bio.trim(),
        avatarKey: form.avatarKey || null,
        emergencyName: cleanEmName,
        emergencyPhone: cleanEmPhone,
        emergencyLocation: cleanEmLocation,
        emergencyLatitude: form.emergencyLatitude,
        emergencyLongitude: form.emergencyLongitude,
        emergencyRelationship: form.emergencyRelationship,
      };
      const res = await api<{ memberProfile?: { profileCompleted?: boolean } }>("/api/auth/me", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      const nextSaved: MemberProfileInitialData = {
        ...form,
        name: cleanName,
        phone: cleanPhone,
        city: cleanCity,
        mapAddress: form.mapAddress.trim(),
        bio: form.bio.trim(),
        emergencyName: cleanEmName,
        emergencyPhone: cleanEmPhone,
        emergencyLocation: cleanEmLocation,
        profileCompleted: Boolean(res.memberProfile?.profileCompleted ?? true),
      };
      setSaved(nextSaved);
      setForm(nextSaved);
      setEditing(false);
      setSuccessModal(true);
      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not save profile.";
      setErrors({ form: msg });
      push(msg, "err");
    } finally {
      setPending(false);
    }
  }

  const activeData = editing ? form : saved;
  const activeAvatar = activeData.avatarKey && !avatarFailed ? `/api/files/${activeData.avatarKey}` : null;
  const initials = getInitials(activeData.name, "M");
  const emergencyInitials = getInitials(saved.emergencyName, "EC");

  return (
    <>
      <div className="min-w-0 space-y-6 pb-8">
        {/* 1. Premium Profile Hero Card */}
        <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
          <div className="bg-gradient-to-r from-[#FFF1F2] via-[#FFF8F9] to-white px-5 py-5 sm:px-6 sm:py-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
                <div className="relative h-20 w-20 shrink-0 sm:h-24 sm:w-24">
                  {activeAvatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activeAvatar}
                      alt={activeData.name || "Member"}
                      onError={() => setAvatarFailed(true)}
                      className="h-full w-full rounded-2xl border-4 border-white bg-white object-cover shadow-md"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center rounded-2xl border-4 border-white bg-[#FFF1F2] text-2xl font-black text-[#E11D48] shadow-md">
                      {initials}
                    </div>
                  )}
                  <label
                    title="Change Photo"
                    className="absolute -bottom-1.5 -right-1.5 grid h-8 w-8 cursor-pointer place-items-center rounded-xl border border-[#FECDD3] bg-white text-[#E11D48] shadow-sm transition hover:bg-[#FFF1F2]"
                  >
                    <Camera className="h-4 w-4" />
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      className="sr-only"
                      disabled={uploading}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (f) void handlePhotoUpload(f, !editing);
                      }}
                    />
                  </label>
                </div>

                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#FECDD3] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#E11D48]">
                      <Sparkles className="h-3 w-3" />
                      Member Account
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        readiness.allRequiredComplete
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-amber-200 bg-amber-50 text-amber-800"
                      }`}
                    >
                      {readiness.allRequiredComplete ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <AlertCircle className="h-3 w-3" />
                      )}
                      {readiness.allRequiredComplete ? "Profile Complete" : "Completion Needed"}
                    </span>
                  </div>

                  <h1 className="break-words text-xl font-black tracking-tight text-[#0F172A] sm:text-2xl">
                    {saved.name || "Member"}
                  </h1>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[#64748B] sm:text-sm">
                    <span className="inline-flex min-w-0 items-center gap-1.5 break-all">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-[#F43F5E]" />
                      {saved.email}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F43F5E]" />
                      {saved.city || "Location not set"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs font-bold text-[#0F172A] shadow-2xs transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]/60">
                  <Upload className="h-3.5 w-3.5 text-[#F43F5E]" />
                  <span>{uploading ? "Uploading…" : "Change Photo"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    className="sr-only"
                    disabled={uploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) void handlePhotoUpload(f, !editing);
                    }}
                  />
                </label>

                {!editing ? (
                  <button
                    type="button"
                    onClick={() => openEdit("personal")}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#F43F5E] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#E11D48]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit Profile</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      setForm(saved);
                      setErrors({});
                      setEditing(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-bold text-[#0F172A] transition hover:bg-[#F8FAFC] disabled:opacity-60"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Cancel Editing</span>
                  </button>
                )}
              </div>
            </div>

            {uploading || uploadProgress > 0 ? (
              <div className="mt-4 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#64748B]">
                  <span>Uploading profile photograph…</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#FFE4E6]">
                  <div
                    className="h-full rounded-full bg-[#F43F5E] transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* 2. Profile Readiness / Completion Card */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${
                      readiness.allRequiredComplete
                        ? "bg-emerald-50 text-emerald-600"
                        : "bg-amber-50 text-amber-600"
                    }`}
                  >
                    {readiness.allRequiredComplete ? (
                      <ShieldCheck className="h-4 w-4" />
                    ) : (
                      <AlertCircle className="h-4 w-4" />
                    )}
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-[#0F172A] sm:text-base">
                      {readiness.allRequiredComplete
                        ? "Profile Ready"
                        : "Complete Your Member & Safety Profile"}
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      {readiness.allRequiredComplete
                        ? "All required personal, contact, and emergency contact details are saved."
                        : `Missing: ${readiness.missing.join(", ")}`}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-lg font-black ${
                    readiness.allRequiredComplete ? "text-emerald-600" : "text-[#E11D48]"
                  }`}
                >
                  {readiness.percent}%
                </span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    readiness.allRequiredComplete ? "bg-emerald-500" : "bg-[#F43F5E]"
                  }`}
                  style={{ width: `${readiness.percent}%` }}
                />
              </div>
            </div>

            {!readiness.allRequiredComplete && !editing ? (
              <button
                type="button"
                onClick={() => openEdit("personal")}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#E11D48]"
              >
                <span>Complete Profile</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <ReadinessPill label="Personal Information" done={readiness.personalOk} />
            <ReadinessPill label="Contact Information" done={readiness.contactOk} />
            <ReadinessPill label="Emergency Contact" done={readiness.emergencyOk} />
            <ReadinessPill
              label="Profile Photograph"
              done={readiness.photoOk}
              optionalLabel="Optional"
            />
          </div>
        </section>

        {errors.form ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errors.form}</span>
          </div>
        ) : null}

        {editing ? (
          <form onSubmit={(e) => void handleSave(e)} noValidate className="space-y-6">
            {isDirty ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
                <span className="inline-flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  You have unsaved changes. Remember to save before leaving this page.
                </span>
              </div>
            ) : null}

            {/* A. Profile Photograph */}
            <section id="member-photo-section" className="scroll-mt-24 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6">
              <div className="mb-4 flex items-center gap-2.5 border-b border-[#E2E8F0] pb-3">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#FFF1F2] text-[#E11D48]">
                  <Camera className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">Profile Photograph</h2>
                  <p className="text-xs text-[#64748B]">Shown in your member workspace header and appointments.</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                {activeAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeAvatar}
                    alt={form.name || "Member"}
                    onError={() => setAvatarFailed(true)}
                    className="h-20 w-20 rounded-2xl border border-[#E2E8F0] object-cover"
                  />
                ) : (
                  <div className="grid h-20 w-20 place-items-center rounded-2xl border border-dashed border-[#FECDD3] bg-[#FFF1F2] text-lg font-black text-[#E11D48]">
                    {initials}
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-bold text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]/50">
                    <Upload className="h-3.5 w-3.5 text-[#F43F5E]" />
                    <span>{uploading ? "Uploading…" : "Upload New Photo"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      className="sr-only"
                      disabled={uploading}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (f) void handlePhotoUpload(f, false);
                      }}
                    />
                  </label>
                  <p className="text-xs text-[#64748B]">Supported formats: JPG or PNG, maximum file size 5 MB.</p>
                  {errors.avatarKey ? <p className="text-xs font-medium text-rose-600">{errors.avatarKey}</p> : null}
                </div>
              </div>
            </section>

            {/* B. Personal Information */}
            <section id="member-personal-section" className="scroll-mt-24 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6">
              <div className="mb-4 flex items-center gap-2.5 border-b border-[#E2E8F0] pb-3">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#FFF1F2] text-[#E11D48]">
                  <UserIcon className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">Personal Information</h2>
                  <p className="text-xs text-[#64748B]">Your identity details used across consultations and bookings.</p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                    Full Name *
                    <input
                      value={form.name}
                      maxLength={80}
                      onChange={(e) => setField("name", e.target.value)}
                      onBlur={() => setField("name", form.name.trim())}
                      placeholder="Enter your full name"
                      className={errors.name ? "border-rose-400" : ""}
                    />
                  </label>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Letters, spaces, hyphens, and apostrophes only.
                  </p>
                  {errors.name ? <p className="mt-1 text-xs font-medium text-rose-600">{errors.name}</p> : null}
                </div>

                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                    Registered Email
                    <input value={form.email} disabled className="bg-slate-100 text-[#64748B]" />
                  </label>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Read-only. Email updates require separate verification in Account Settings.
                  </p>
                </div>

                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                    Gender *
                    <select
                      value={form.gender}
                      onChange={(e) => setField("gender", e.target.value)}
                      className={errors.gender ? "border-rose-400" : ""}
                    >
                      <option value="">Select gender</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </label>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Helps personalize your healthcare and wellness experience.
                  </p>
                  {errors.gender ? <p className="mt-1 text-xs font-medium text-rose-600">{errors.gender}</p> : null}
                </div>

                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                    Date of Birth
                    <input
                      type="date"
                      max={todayIso}
                      value={form.dateOfBirth}
                      onChange={(e) => setField("dateOfBirth", e.target.value)}
                      className={errors.dateOfBirth ? "border-rose-400" : ""}
                    />
                  </label>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Must be a past date; members must be at least 12 years old.
                  </p>
                  {errors.dateOfBirth ? (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.dateOfBirth}</p>
                  ) : null}
                </div>
              </div>
            </section>

            {/* C. Contact & Location Information */}
            <section id="member-contact-section" className="scroll-mt-24 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6">
              <div className="mb-4 flex items-center gap-2.5 border-b border-[#E2E8F0] pb-3">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#FFF1F2] text-[#E11D48]">
                  <MapPin className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">Contact & Location Information</h2>
                  <p className="text-xs text-[#64748B]">Your primary mobile number and city for nearby services.</p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                    Mobile Number (10 digits) *
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={form.phone}
                      onChange={(e) => setField("phone", sanitizeTenDigitPhone(e.target.value))}
                      placeholder="10-digit mobile number"
                      className={errors.phone ? "border-rose-400" : ""}
                    />
                  </label>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Enter 10 numeric digits without country code (e.g. 9876543210).
                  </p>
                  {errors.phone ? <p className="mt-1 text-xs font-medium text-rose-600">{errors.phone}</p> : null}
                </div>

                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                    City / Location *
                    <input
                      value={form.city}
                      maxLength={160}
                      onChange={(e) => setField("city", e.target.value)}
                      onBlur={() => setField("city", form.city.trim())}
                      placeholder="e.g. Bengaluru"
                      className={errors.city ? "border-rose-400" : ""}
                    />
                  </label>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Enter your city or select an exact location from the map below.
                  </p>
                  {errors.city ? <p className="mt-1 text-xs font-medium text-rose-600">{errors.city}</p> : null}
                </div>

                <div className="sm:col-span-2">
                  <ClinicMapPicker
                    latitude={form.latitude}
                    longitude={form.longitude}
                    mapAddress={form.mapAddress}
                    googleMapsUrl=""
                    title="Select Personal Location"
                    emptyLabel="No personal location selected yet."
                    onSelect={(loc) => {
                      setField("latitude", loc.latitude);
                      setField("longitude", loc.longitude);
                      setField("mapAddress", loc.mapAddress);
                      if (loc.mapAddress && !form.city.trim()) {
                        setField("city", loc.mapAddress.split(",")[0]?.trim() || loc.mapAddress);
                      }
                    }}
                  />
                </div>
              </div>
            </section>

            {/* D. Emergency Contact Information */}
            <section
              id="member-emergency-section"
              className="scroll-mt-24 rounded-2xl border border-[#FECDD3] bg-gradient-to-b from-[#FFF1F2]/35 to-white p-5 shadow-xs sm:p-6"
            >
              <div className="mb-4 flex items-center gap-2.5 border-b border-[#FECDD3] pb-3">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#FFE4E6] text-[#E11D48]">
                  <ShieldAlert className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">Emergency Contact Information</h2>
                  <p className="text-xs text-[#64748B]">
                    Kept private on your account. Please ensure these details stay current.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                    Emergency Contact Name *
                    <input
                      value={form.emergencyName}
                      maxLength={80}
                      onChange={(e) => setField("emergencyName", e.target.value)}
                      onBlur={() => setField("emergencyName", form.emergencyName.trim())}
                      placeholder="e.g. Sunita Verma"
                      className={errors.emergencyName ? "border-rose-400" : ""}
                    />
                  </label>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Full name of a trusted family member or friend.
                  </p>
                  {errors.emergencyName ? (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.emergencyName}</p>
                  ) : null}
                </div>

                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                    Emergency Contact Number (10 digits) *
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={form.emergencyPhone}
                      onChange={(e) => setField("emergencyPhone", sanitizeTenDigitPhone(e.target.value))}
                      placeholder="10-digit mobile number"
                      className={errors.emergencyPhone ? "border-rose-400" : ""}
                    />
                  </label>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Numeric digits only, maximum 10 digits.
                  </p>
                  {errors.emergencyPhone ? (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.emergencyPhone}</p>
                  ) : null}
                </div>

                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                    Relationship *
                    <select
                      value={form.emergencyRelationship}
                      onChange={(e) => setField("emergencyRelationship", e.target.value)}
                      className={errors.emergencyRelationship ? "border-rose-400" : ""}
                    >
                      <option value="">Select relationship</option>
                      {RELATIONSHIPS.map((rel) => (
                        <option key={rel} value={rel}>
                          {rel}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Your relationship to this emergency contact.
                  </p>
                  {errors.emergencyRelationship ? (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.emergencyRelationship}</p>
                  ) : null}
                </div>

                <div className="sm:col-span-2 space-y-2">
                  <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                    Emergency Contact Location *
                    <input
                      value={form.emergencyLocation}
                      maxLength={300}
                      onChange={(e) => setField("emergencyLocation", e.target.value)}
                      onBlur={() => setField("emergencyLocation", form.emergencyLocation.trim())}
                      placeholder="Enter address or select from map"
                      className={errors.emergencyLocation ? "border-rose-400" : ""}
                    />
                  </label>
                  <p className="text-[11px] text-[#64748B]">
                    Address or city where your emergency contact resides.
                  </p>
                  <ClinicMapPicker
                    latitude={form.emergencyLatitude}
                    longitude={form.emergencyLongitude}
                    mapAddress={form.emergencyLocation}
                    googleMapsUrl=""
                    title="Select Emergency Contact Location"
                    emptyLabel="No emergency contact location selected yet."
                    onSelect={(loc) => {
                      setField("emergencyLatitude", loc.latitude);
                      setField("emergencyLongitude", loc.longitude);
                      if (loc.mapAddress) {
                        setField("emergencyLocation", loc.mapAddress);
                      }
                    }}
                  />
                  {errors.emergencyLocation ? (
                    <p className="text-xs font-medium text-rose-600">{errors.emergencyLocation}</p>
                  ) : null}
                </div>
              </div>
            </section>

            {/* Form Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-5 py-4 shadow-xs">
              <p className="text-xs text-[#64748B]">
                All updates are saved securely to your private member profile.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setForm(saved);
                    setErrors({});
                    setEditing(false);
                  }}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-bold text-[#0F172A] transition hover:bg-[#F8FAFC] disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pending || uploading}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F43F5E] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#E11D48] disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  <span>{pending ? "Saving Changes…" : "Save Changes"}</span>
                </button>
              </div>
            </div>
          </form>
        ) : (
          <>
            {/* 3. Two-Column Personal Info & Emergency Contact Cards */}
            <div className="grid gap-5 lg:grid-cols-2">
              {/* Personal Information Card */}
              <article className="flex flex-col rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-[#E11D48]">
                      <UserIcon className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 className="text-base font-bold text-[#0F172A]">Personal Information</h2>
                      <p className="text-xs text-[#64748B]">Account & contact details</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEdit("personal")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-bold text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]/60 hover:text-[#E11D48]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit Personal Information</span>
                  </button>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <InfoRow icon={<UserIcon className="h-4 w-4" />} label="Full Name" value={saved.name || "Not provided"} />
                  <InfoRow icon={<Mail className="h-4 w-4" />} label="Registered Email" value={saved.email} breakAll />
                  <InfoRow icon={<Phone className="h-4 w-4" />} label="Mobile Number" value={saved.phone || "Not provided"} />
                  <InfoRow icon={<Sparkles className="h-4 w-4" />} label="Gender" value={saved.gender || "Not specified"} />
                  <InfoRow
                    icon={<Calendar className="h-4 w-4" />}
                    label="Date of Birth"
                    value={formatReadableDob(saved.dateOfBirth)}
                  />
                  <InfoRow
                    icon={<MapPin className="h-4 w-4" />}
                    label="City / Location"
                    value={saved.mapAddress || saved.city || "Not provided"}
                  />
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {activeAvatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={activeAvatar}
                        alt={saved.name}
                        className="h-9 w-9 shrink-0 rounded-lg border border-[#E2E8F0] object-cover"
                      />
                    ) : (
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#FFF1F2] text-xs font-black text-[#E11D48]">
                        {initials}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#64748B]">Profile Photograph</p>
                      <p className="truncate text-xs font-bold text-[#0F172A]">
                        {saved.avatarKey ? "Uploaded & active" : "No photograph uploaded"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEdit("photo")}
                    className="shrink-0 text-xs font-bold text-[#E11D48] hover:underline"
                  >
                    {saved.avatarKey ? "Update" : "Add Photo"}
                  </button>
                </div>
              </article>

              {/* Emergency Contact Information Card */}
              <article className="flex flex-col rounded-2xl border border-[#FECDD3] bg-gradient-to-b from-[#FFF1F2]/40 to-white p-5 shadow-xs sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#FECDD3] pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#FFE4E6] text-[#E11D48]">
                      <ShieldAlert className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-bold text-[#0F172A]">Emergency Contact</h2>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            readiness.emergencyOk
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                              : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                          }`}
                        >
                          {readiness.emergencyOk ? "Complete" : "Incomplete"}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B]">Trusted personal safety contact</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEdit("emergency")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-white px-3 py-1.5 text-xs font-bold text-[#E11D48] transition hover:bg-[#FFF1F2]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit Emergency Contact</span>
                  </button>
                </div>

                {/* Contact Avatar Summary */}
                <div className="mb-4 flex items-center gap-3 rounded-xl border border-[#FECDD3]/80 bg-white p-3.5">
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-sm font-black text-[#E11D48] ring-1 ring-[#FECDD3]">
                    {emergencyInitials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-bold text-[#0F172A]">
                        {saved.emergencyName || "No emergency contact added"}
                      </p>
                      {saved.emergencyRelationship ? (
                        <span className="rounded-full bg-[#FFF1F2] px-2 py-0.5 text-[11px] font-bold text-[#E11D48]">
                          {saved.emergencyRelationship}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      {saved.emergencyPhone ? `+91 ${saved.emergencyPhone}` : "Phone number not provided"}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <InfoRow
                    icon={<HeartHandshake className="h-4 w-4" />}
                    label="Emergency Contact Name"
                    value={saved.emergencyName || "Not provided"}
                  />
                  <InfoRow
                    icon={<Phone className="h-4 w-4" />}
                    label="Emergency Contact Number"
                    value={saved.emergencyPhone || "Not provided"}
                  />
                  <InfoRow
                    icon={<UserIcon className="h-4 w-4" />}
                    label="Relationship"
                    value={saved.emergencyRelationship || "Not specified"}
                  />
                  <InfoRow
                    icon={<MapPin className="h-4 w-4" />}
                    label="Emergency Contact Location"
                    value={saved.emergencyLocation || "Not provided"}
                  />
                </div>

                <div className="mt-auto pt-4">
                  <div className="flex items-start gap-2.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/70 px-3.5 py-2.5 text-xs text-[#64748B]">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
                    <span>
                      Your emergency contact information is kept private. Keeping these details up to date helps ensure someone you trust can be reached if needed.
                    </span>
                  </div>
                </div>
              </article>
            </div>

            {/* 4. Compact Account & Safety Quick Actions */}
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6">
              <div className="mb-3.5 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A] sm:text-base">Account & Safety Quick Actions</h2>
                  <p className="text-xs text-[#64748B]">Shortcuts to manage your account, safety details, and services.</p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Link
                  href="/settings"
                  className="group flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]/50"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#0F172A] shadow-2xs group-hover:text-[#E11D48]">
                    <Settings className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A]">Account Settings</p>
                    <p className="truncate text-[11px] text-[#64748B]">Password & security</p>
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={() => openEdit("emergency")}
                  className="group flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-left transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]/50"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#E11D48] shadow-2xs">
                    <ShieldAlert className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A]">Manage Emergency Contact</p>
                    <p className="truncate text-[11px] text-[#64748B]">Update trusted contact</p>
                  </div>
                </button>

                <Link
                  href="/dashboard#explore-services"
                  className="group flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]/50"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#0F172A] shadow-2xs group-hover:text-[#E11D48]">
                    <Compass className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A]">Explore Services</p>
                    <p className="truncate text-[11px] text-[#64748B]">Doctors, legal & wellness</p>
                  </div>
                </Link>

                <Link
                  href="/support"
                  className="group flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]/50"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#0F172A] shadow-2xs group-hover:text-[#E11D48]">
                    <HelpCircle className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A]">Help & Support</p>
                    <p className="truncate text-[11px] text-[#64748B]">Get assistance anytime</p>
                  </div>
                </Link>
              </div>
            </section>
          </>
        )}
      </div>

      {successModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-updated-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-emerald-100 bg-white p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setSuccessModal(false)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-4 ring-emerald-50/70">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 id="profile-updated-title" className="mt-4 text-center text-lg font-black text-[#0F172A]">
              Profile Updated Successfully!
            </h2>
            <p className="mt-2 text-center text-sm leading-relaxed text-[#64748B]">
              Your personal and emergency contact information has been updated successfully.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => setSuccessModal(false)}
                className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function ReadinessPill({
  label,
  done,
  optionalLabel,
}: {
  label: string;
  done: boolean;
  optionalLabel?: string;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
        done
          ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
          : optionalLabel
            ? "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
            : "border-amber-200 bg-amber-50/70 text-amber-900"
      }`}
    >
      <span className="truncate">{label}</span>
      <span
        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
          done
            ? "bg-emerald-100 text-emerald-700"
            : optionalLabel
              ? "bg-slate-200/70 text-slate-700"
              : "bg-amber-100 text-amber-800"
        }`}
      >
        {done ? "Complete" : optionalLabel || "Pending"}
      </span>
    </div>
  );
}

function InfoRow({
  icon,
  label,
  value,
  breakAll = false,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  breakAll?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2.5 rounded-xl border border-[#E2E8F0]/80 bg-[#F8FAFC]/70 p-3">
      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white text-[#F43F5E] shadow-2xs">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">{label}</p>
        <p
          className={`mt-0.5 text-sm font-semibold text-[#0F172A] ${
            breakAll ? "break-all" : "break-words"
          }`}
        >
          {value}
        </p>
      </div>
    </div>
  );
}
