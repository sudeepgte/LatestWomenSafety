"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Edit3,
  Loader2,
  MapPin,
  Plus,
  Save,
  Stethoscope,
  Trash2,
  Upload,
  User as UserIcon,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { WEEKDAYS, validatePincodeForCountry } from "@/lib/locations";
import type { DoctorDaySchedule, DoctorProfessionalData } from "@/lib/doctor-profile";

type QualificationRow = {
  id: string;
  degreeName: string;
  stream: string;
  university: string;
  completionYear: number;
};

type DraftApiResponse = {
  profile?: {
    specialization: string;
    qualifications: string;
    registrationNumber: string;
    experienceYears: number;
    clinicName: string;
    clinicAddress: string;
    city: string;
    bio: string;
    feeInPersonMinor: number;
    feeOnlineMinor: number;
    modes: string;
    professionalData?: DoctorProfessionalData;
  } | null;
  verification?: {
    status: string;
    reviewNote?: string | null;
    documents?: { file: { id: string; fileName: string }; kind: string }[];
  } | null;
  user?: { name: string; email: string; phone?: string | null } | null;
};

type FormState = {
  avatarFileId: string;
  doctorName: string;
  phone: string;
  gender: string;
  specialization: string;
  qualifications: string;
  qualificationsList: QualificationRow[];
  registrationNumber: string;
  experienceYears: string;
  bio: string;
  languagesText: string;
  servicesText: string;
  clinicName: string;
  clinicAddress: string;
  country: string;
  state: string;
  city: string;
  pincode: string;
  latitude: string;
  longitude: string;
  modes: "ONLINE" | "IN_PERSON" | "BOTH";
  feeInPerson: string;
  feeOnline: string;
  feeChat: string;
  emergencyAvailable: boolean;
  autoConfirm: boolean;
  durationMinutes: number;
  bufferMinutes: number;
  breakStart: string;
  breakEnd: string;
  blockedDates: string[];
  schedule: DoctorDaySchedule[];
  upiId: string;
  accountType: "SAVINGS" | "CURRENT";
  accountHolderName: string;
  bankName: string;
  branchName: string;
  ifscCode: string;
  accountNumber: string;
  confirmAccountNumber: string;
};

const EDIT_STEPS = [
  "Personal",
  "Professional",
  "Clinic",
  "Fees",
  "Availability",
  "Payout",
  "Review",
] as const;

const NAME_REGEX = /^[\p{L}\s.'-]+$/u;
const PHONE_REGEX = /^\+?[0-9]{10,15}$/;
const UPI_REGEX = /^[\w.\-]+@[\w.\-]+$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

function toMinutes(hhmm: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function buildDefaultSchedule(existing?: DoctorDaySchedule[]): DoctorDaySchedule[] {
  return WEEKDAYS.map((w) => {
    const found = existing?.find((s) => s.day === w.key);
    if (found) {
      return {
        day: w.key,
        enabled: Boolean(found.enabled),
        slots: found.slots?.length ? found.slots : [{ startTime: "09:00", endTime: "13:00" }],
      };
    }
    return {
      day: w.key,
      enabled: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"].includes(w.key),
      slots: [{ startTime: "09:00", endTime: "13:00" }],
    };
  });
}

function buildFormState(data: DraftApiResponse): FormState {
  const p = data.profile;
  const pd = p?.professionalData;
  const u = data.user;
  const rawQuals = pd?.education?.qualificationsList || [];
  const qualificationsList: QualificationRow[] =
    rawQuals.length > 0
      ? rawQuals.map((q, i) => ({
          id: q.id || `q-${i}`,
          degreeName: q.degreeName || "",
          stream: q.stream || "",
          university: q.university || "",
          completionYear: q.completionYear || 2018,
        }))
      : [{ id: "q-0", degreeName: p?.qualifications || "MBBS", stream: "", university: "", completionYear: 2018 }];

  return {
    avatarFileId: pd?.personal?.avatarFileId || "",
    doctorName: u?.name || "",
    phone: u?.phone || "",
    gender: pd?.personal?.gender || "FEMALE",
    specialization: p?.specialization || "",
    qualifications: p?.qualifications || "",
    qualificationsList,
    registrationNumber: p?.registrationNumber || "",
    experienceYears: String(p?.experienceYears ?? 0),
    bio: p?.bio || "",
    languagesText: (pd?.personal?.languages || []).join(", "),
    servicesText: (pd?.specialization?.services || []).join(", "),
    clinicName: p?.clinicName || "",
    clinicAddress: p?.clinicAddress || "",
    country: pd?.clinic?.country || "India",
    state: pd?.clinic?.state || "",
    city: p?.city || pd?.clinic?.district || "",
    pincode: pd?.clinic?.pinCode || "",
    latitude: pd?.clinic?.latitude !== undefined && pd?.clinic?.latitude !== null ? String(pd.clinic.latitude) : "",
    longitude: pd?.clinic?.longitude !== undefined && pd?.clinic?.longitude !== null ? String(pd.clinic.longitude) : "",
    modes: p?.modes === "ONLINE" || p?.modes === "IN_PERSON" ? p.modes : "BOTH",
    feeInPerson: String(((p?.feeInPersonMinor ?? 0) / 100).toFixed(0)),
    feeOnline: String(((p?.feeOnlineMinor ?? 0) / 100).toFixed(0)),
    feeChat: String(pd?.consultation?.feeChat ?? "0"),
    emergencyAvailable: Boolean(pd?.consultation?.emergencyAvailable),
    autoConfirm: Boolean(pd?.consultation?.autoConfirm),
    durationMinutes: Number(pd?.consultation?.durationMinutes || 30),
    bufferMinutes: Number(pd?.consultation?.bufferMinutes || 0),
    breakStart: pd?.consultation?.breakStart || "",
    breakEnd: pd?.consultation?.breakEnd || "",
    blockedDates: pd?.consultation?.blockedDates || [],
    schedule: buildDefaultSchedule(pd?.consultation?.schedule),
    upiId: pd?.payout?.upiId || "",
    accountType: pd?.payout?.accountType === "CURRENT" ? "CURRENT" : "SAVINGS",
    accountHolderName: pd?.payout?.accountHolderName || "",
    bankName: pd?.payout?.bankName || "",
    branchName: pd?.payout?.branchName || "",
    ifscCode: pd?.payout?.ifscCode || "",
    accountNumber: "",
    confirmAccountNumber: "",
  };
}

export function DoctorProfileManager() {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DraftApiResponse | null>(null);
  const [editing, setEditing] = useState(false);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [newBlockedDate, setNewBlockedDate] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successModal, setSuccessModal] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<DraftApiResponse>("/api/doctors/provider/draft");
      setData(res);
      setForm(buildFormState(res));
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not load profile.", "err");
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function handleAvatarUpload(file: File) {
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setFieldErrors((prev) => ({ ...prev, avatarFileId: "Profile photo must be JPG or PNG." }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFieldErrors((prev) => ({ ...prev, avatarFileId: "Profile photo must be 5 MB or smaller." }));
      return;
    }
    setAvatarUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", "avatar");
      fd.append("visibility", "PUBLIC");
      const uploaded = await api<{ id: string }>("/api/uploads", { method: "POST", body: fd });
      setField("avatarFileId", uploaded.id);
      push("Profile photo uploaded.", "ok");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not upload photo.";
      setFieldErrors((prev) => ({ ...prev, avatarFileId: msg }));
      push(msg, "err");
    } finally {
      setAvatarUploading(false);
    }
  }

  function validateStep(targetStep: number): Record<string, string> {
    if (!form) return {};
    const errs: Record<string, string> = {};

    if (targetStep === 0 || targetStep === 6) {
      const name = form.doctorName.trim();
      if (!name || name.length < 2 || name.length > 80 || !NAME_REGEX.test(name)) {
        errs.doctorName = "Enter a valid doctor name (2–80 characters).";
      }
      const cleanPhone = form.phone.trim().replace(/[\s()-]/g, "");
      if (!cleanPhone || !PHONE_REGEX.test(cleanPhone)) {
        errs.phone = "Enter a valid mobile number (10–15 digits).";
      }
      if (!form.gender) {
        errs.gender = "Select a gender.";
      }
    }

    if (targetStep === 1 || targetStep === 6) {
      if (!form.specialization.trim() || form.specialization.trim().length < 2) {
        errs.specialization = "Specialization is required.";
      }
      if (!form.qualifications.trim() || form.qualifications.trim().length < 2) {
        errs.qualifications = "Qualifications are required.";
      }
      if (!form.registrationNumber.trim() || form.registrationNumber.trim().length < 3 || form.registrationNumber.trim().length > 60) {
        errs.registrationNumber = "Medical registration number must be 3–60 characters.";
      }
      const exp = Number(form.experienceYears);
      if (!Number.isInteger(exp) || exp < 0 || exp > 50) {
        errs.experienceYears = "Experience must be a whole number between 0 and 50.";
      }
      if (form.bio.trim().length < 50 || form.bio.trim().length > 2000) {
        errs.bio = "Professional bio must be between 50 and 2000 characters.";
      }
      if (!form.languagesText.split(",").map((s) => s.trim()).filter(Boolean).length) {
        errs.languagesText = "Enter at least one language.";
      }
      if (!form.servicesText.split(",").map((s) => s.trim()).filter(Boolean).length) {
        errs.servicesText = "Enter at least one service offered.";
      }
    }

    if (targetStep === 2 || targetStep === 6) {
      if (!form.clinicName.trim() || form.clinicName.trim().length < 2) {
        errs.clinicName = "Clinic or hospital name is required.";
      }
      if (!form.clinicAddress.trim() || form.clinicAddress.trim().length < 5) {
        errs.clinicAddress = "Clinic address must be at least 5 characters.";
      }
      if (!form.country.trim()) {
        errs.country = "Country is required.";
      }
      if (!form.city.trim() || form.city.trim().length < 2) {
        errs.city = "District / city is required.";
      }
      if (form.pincode.trim()) {
        if (!validatePincodeForCountry(form.country.trim(), form.pincode.trim())) {
          errs.pincode = "Enter a valid pincode for the selected country.";
        }
      }
      if (form.latitude.trim() && Number.isNaN(Number(form.latitude))) {
        errs.latitude = "Enter a valid latitude.";
      }
      if (form.longitude.trim() && Number.isNaN(Number(form.longitude))) {
        errs.longitude = "Enter a valid longitude.";
      }
    }

    if (targetStep === 3 || targetStep === 6) {
      if (!["ONLINE", "IN_PERSON", "BOTH"].includes(form.modes)) {
        errs.modes = "Select a valid consultation mode.";
      }
      const checkFee = (val: string, field: string) => {
        if (!/^\d+(\.\d{1,2})?$/.test(val.trim()) || Number(val) < 0) {
          errs[field] = "Enter a valid non-negative amount.";
        }
      };
      checkFee(form.feeInPerson || "0", "feeInPerson");
      checkFee(form.feeOnline || "0", "feeOnline");
      checkFee(form.feeChat || "0", "feeChat");
    }

    if (targetStep === 4 || targetStep === 6) {
      const enabledDays = form.schedule.filter((d) => d.enabled);
      if (enabledDays.length === 0) {
        errs.schedule = "Enable at least one available day.";
      } else {
        const bStart = form.breakStart ? toMinutes(form.breakStart) : null;
        const bEnd = form.breakEnd ? toMinutes(form.breakEnd) : null;
        if ((form.breakStart && !form.breakEnd) || (!form.breakStart && form.breakEnd)) {
          errs.breakStart = "Provide both break start and break end times.";
        } else if (bStart !== null && bEnd !== null && bEnd <= bStart) {
          errs.breakStart = "Break end time must be after break start time.";
        }
        for (const d of enabledDays) {
          const dayLabel = WEEKDAYS.find((w) => w.key === d.day)?.label || d.day;
          const seen: Array<{ s: number; e: number }> = [];
          for (const slot of d.slots) {
            const s = toMinutes(slot.startTime);
            const e = toMinutes(slot.endTime);
            if (s === null || e === null || e <= s) {
              errs.schedule = `End time must be after start time on ${dayLabel}.`;
              break;
            }
            if (bStart !== null && bEnd !== null && s < bEnd && e > bStart) {
              errs.schedule = `Slot on ${dayLabel} overlaps with break timings.`;
              break;
            }
            if (seen.some((p) => s < p.e && e > p.s)) {
              errs.schedule = `Overlapping slots detected on ${dayLabel}.`;
              break;
            }
            seen.push({ s, e });
          }
          if (errs.schedule) break;
        }
      }
    }

    if (targetStep === 5 || targetStep === 6) {
      if (form.upiId.trim() && !UPI_REGEX.test(form.upiId.trim())) {
        errs.upiId = "Enter a valid UPI ID (e.g. name@bank).";
      }
      if (!form.accountHolderName.trim()) {
        errs.accountHolderName = "Account holder name is required.";
      }
      if (!form.bankName.trim()) {
        errs.bankName = "Bank name is required.";
      }
      if (form.ifscCode.trim() && !IFSC_REGEX.test(form.ifscCode.trim().toUpperCase())) {
        errs.ifscCode = "Enter a valid 11-character IFSC code (e.g. HDFC0001234).";
      }
      if (form.accountNumber.trim() || form.confirmAccountNumber.trim()) {
        if (!/^\d{6,20}$/.test(form.accountNumber.trim())) {
          errs.accountNumber = "Account number must be 6–20 digits.";
        }
        if (form.accountNumber.trim() !== form.confirmAccountNumber.trim()) {
          errs.confirmAccountNumber = "Account number and confirm account number must match.";
        }
      }
    }

    return errs;
  }

  function goToNextStep() {
    const errs = validateStep(step);
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      push("Please fix the highlighted fields before continuing.", "err");
      return;
    }
    setFieldErrors({});
    setStep((s) => Math.min(EDIT_STEPS.length - 1, s + 1));
  }

  async function handleSave() {
    if (saving || !form || !data?.profile) return;
    const errs = validateStep(6);
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      push("Please fix the highlighted validation errors before saving.", "err");
      return;
    }

    const existingPd = data.profile.professionalData || {};
    const languages = form.languagesText.split(",").map((s) => s.trim()).filter(Boolean);
    const services = form.servicesText.split(",").map((s) => s.trim()).filter(Boolean);

    const nextPd: DoctorProfessionalData = {
      ...existingPd,
      personal: {
        ...existingPd.personal,
        doctorName: form.doctorName.trim(),
        phone: form.phone.trim().replace(/[\s()-]/g, ""),
        gender: form.gender,
        avatarFileId: form.avatarFileId,
        languages,
      },
      education: {
        ...existingPd.education,
        primaryDegree: form.qualificationsList[0]?.degreeName || form.qualifications.trim(),
        qualificationsList: form.qualificationsList,
      },
      specialization: {
        ...existingPd.specialization,
        primary: form.specialization.trim(),
        services,
        bio: form.bio.trim(),
      },
      clinic: {
        ...existingPd.clinic,
        name: form.clinicName.trim(),
        address: form.clinicAddress.trim(),
        country: form.country.trim(),
        state: form.state.trim(),
        district: form.city.trim(),
        city: form.city.trim(),
        pinCode: form.pincode.trim(),
        latitude: form.latitude ? Number(form.latitude) : existingPd.clinic?.latitude ?? null,
        longitude: form.longitude ? Number(form.longitude) : existingPd.clinic?.longitude ?? null,
      },
      consultation: {
        ...existingPd.consultation,
        modes: form.modes,
        feeInPerson: form.feeInPerson.trim() || "0",
        feeOnline: form.feeOnline.trim() || "0",
        feeChat: form.feeChat.trim() || "0",
        emergencyAvailable: form.emergencyAvailable,
        autoConfirm: form.autoConfirm,
        durationMinutes: form.durationMinutes,
        bufferMinutes: form.bufferMinutes,
        breakStart: form.breakStart,
        breakEnd: form.breakEnd,
        blockedDates: form.blockedDates,
        schedule: form.schedule,
      },
      payout: {
        ...existingPd.payout,
        upiId: form.upiId.trim(),
        accountType: form.accountType,
        accountHolderName: form.accountHolderName.trim(),
        bankName: form.bankName.trim(),
        branchName: form.branchName.trim(),
        ifscCode: form.ifscCode.trim().toUpperCase(),
        ...(form.accountNumber.trim()
          ? {
              accountNumber: form.accountNumber.trim(),
              confirmAccountNumber: form.confirmAccountNumber.trim(),
            }
          : {}),
      } as DoctorProfessionalData["payout"],
    };

    setSaving(true);
    try {
      await api("/api/doctors/provider/profile", {
        method: "PUT",
        body: JSON.stringify({
          doctorName: form.doctorName.trim(),
          phone: form.phone.trim().replace(/[\s()-]/g, ""),
          specialization: form.specialization.trim(),
          qualifications: form.qualifications.trim(),
          registrationNumber: form.registrationNumber.trim(),
          experienceYears: Number(form.experienceYears || 0),
          clinicName: form.clinicName.trim(),
          clinicAddress: form.clinicAddress.trim(),
          city: form.city.trim(),
          bio: form.bio.trim(),
          feeInPerson: form.feeInPerson.trim() || "0",
          feeOnline: form.feeOnline.trim() || "0",
          modes: form.modes,
          professionalData: nextPd,
        }),
      });
      await loadProfile();
      setEditing(false);
      setStep(0);
      setSuccessModal(true);
      push("Profile updated successfully.", "ok");
      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not save profile changes.";
      setFieldErrors({ form: msg });
      push(msg, "err");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !data || !form) {
    return (
      <div className="flex min-h-[200px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--primary-button)]" />
      </div>
    );
  }

  const p = data.profile;
  const pd = p?.professionalData;
  const u = data.user;
  const photoUrl = pd?.personal?.avatarFileId ? `/api/files/${pd.personal.avatarFileId}` : null;
  const schedule = pd?.consultation?.schedule || [];

  return (
    <>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--navy)]">
              {editing ? `Edit Profile — Step ${step + 1} of ${EDIT_STEPS.length}: ${EDIT_STEPS[step]}` : "Saved Doctor Profile"}
            </h2>
            <p className="text-xs text-[var(--text-gray)]">
              Changes sync automatically with your Doctor Portal, Schedule, and public patient listing.
            </p>
          </div>
          {!editing ? (
            <button
              type="button"
              onClick={() => {
                setStep(0);
                setFieldErrors({});
                setEditing(true);
              }}
              className="bg-brand inline-flex items-center gap-2 text-xs font-bold"
            >
              <Edit3 className="h-4 w-4" />
              <span>Edit Profile</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setForm(buildFormState(data));
                setEditing(false);
                setStep(0);
                setFieldErrors({});
              }}
              className="btn-secondary text-xs font-semibold"
            >
              Cancel
            </button>
          )}
        </div>

        {fieldErrors.form ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {fieldErrors.form}
          </div>
        ) : null}

        {editing ? (
          <div className="space-y-5">
            {/* Compact 7-step progress bar */}
            <nav className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7" aria-label="Edit profile steps">
              {EDIT_STEPS.map((label, idx) => {
                const active = idx === step;
                const done = idx < step;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setStep(idx)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                      active
                        ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                        : done
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-line bg-white text-[var(--text-gray)] hover:bg-[var(--bg-page)]"
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5 shrink-0" /> : <span>{idx + 1}.</span>}
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Step 1: Personal Information */}
            {step === 0 ? (
              <div className="rounded-2xl border border-line bg-[#f8fafc]/60 p-5 space-y-4">
                <h3 className="text-sm font-bold text-[var(--navy)] uppercase tracking-wider">Step 1: Personal Information</h3>
                <div className="flex flex-wrap items-center gap-4">
                  {form.avatarFileId ? (
                    <img
                      src={`/api/files/${form.avatarFileId}`}
                      alt="Doctor profile photo"
                      className="h-20 w-20 rounded-2xl border border-line object-cover"
                    />
                  ) : (
                    <div className="grid h-20 w-20 place-items-center rounded-2xl border border-dashed border-line bg-white text-xs text-muted">
                      No photo
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <label className="btn-secondary inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{avatarUploading ? "Uploading…" : "Upload Photo (JPG/PNG, max 5 MB)"}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png"
                        className="sr-only"
                        disabled={avatarUploading}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleAvatarUpload(f);
                        }}
                      />
                    </label>
                    {fieldErrors.avatarFileId ? <p className="text-xs text-red-600">{fieldErrors.avatarFileId}</p> : null}
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Doctor Name *
                      <input
                        value={form.doctorName}
                        onChange={(e) => setField("doctorName", e.target.value)}
                        className={fieldErrors.doctorName ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.doctorName ? <p className="mt-1 text-xs text-red-600">{fieldErrors.doctorName}</p> : null}
                  </div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Registered Email
                    <input value={u?.email || ""} disabled className="bg-slate-100 text-muted" />
                  </label>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Mobile Number *
                      <input
                        value={form.phone}
                        onChange={(e) => setField("phone", e.target.value)}
                        className={fieldErrors.phone ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.phone ? <p className="mt-1 text-xs text-red-600">{fieldErrors.phone}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Gender *
                      <select
                        value={form.gender}
                        onChange={(e) => setField("gender", e.target.value)}
                        className={fieldErrors.gender ? "border-red-400" : ""}
                      >
                        <option value="FEMALE">Female</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </label>
                    {fieldErrors.gender ? <p className="mt-1 text-xs text-red-600">{fieldErrors.gender}</p> : null}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Step 2: Professional Information */}
            {step === 1 ? (
              <div className="rounded-2xl border border-line bg-[#f8fafc]/60 p-5 space-y-4">
                <h3 className="text-sm font-bold text-[var(--navy)] uppercase tracking-wider">Step 2: Professional Information</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Specialization *
                      <input
                        value={form.specialization}
                        onChange={(e) => setField("specialization", e.target.value)}
                        className={fieldErrors.specialization ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.specialization ? <p className="mt-1 text-xs text-red-600">{fieldErrors.specialization}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Primary Qualifications *
                      <input
                        value={form.qualifications}
                        onChange={(e) => setField("qualifications", e.target.value)}
                        className={fieldErrors.qualifications ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.qualifications ? <p className="mt-1 text-xs text-red-600">{fieldErrors.qualifications}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Medical Registration Number *
                      <input
                        value={form.registrationNumber}
                        onChange={(e) => setField("registrationNumber", e.target.value)}
                        className={fieldErrors.registrationNumber ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.registrationNumber ? <p className="mt-1 text-xs text-red-600">{fieldErrors.registrationNumber}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Years of Experience *
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={form.experienceYears}
                        onChange={(e) => setField("experienceYears", e.target.value)}
                        className={fieldErrors.experienceYears ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.experienceYears ? <p className="mt-1 text-xs text-red-600">{fieldErrors.experienceYears}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Languages (comma-separated) *
                      <input
                        value={form.languagesText}
                        onChange={(e) => setField("languagesText", e.target.value)}
                        className={fieldErrors.languagesText ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.languagesText ? <p className="mt-1 text-xs text-red-600">{fieldErrors.languagesText}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Services Offered (comma-separated) *
                      <input
                        value={form.servicesText}
                        onChange={(e) => setField("servicesText", e.target.value)}
                        className={fieldErrors.servicesText ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.servicesText ? <p className="mt-1 text-xs text-red-600">{fieldErrors.servicesText}</p> : null}
                  </div>
                </div>

                {/* Multiple degrees */}
                <div className="space-y-2 border-t border-line pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--navy)]">Degrees &amp; Qualifications</span>
                    <button
                      type="button"
                      className="btn-secondary inline-flex items-center gap-1 text-xs font-semibold"
                      onClick={() =>
                        setField("qualificationsList", [
                          ...form.qualificationsList,
                          { id: `q-${Date.now()}`, degreeName: "", stream: "", university: "", completionYear: 2020 },
                        ])
                      }
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Degree</span>
                    </button>
                  </div>
                  {form.qualificationsList.map((q, idx) => (
                    <div key={q.id} className="grid gap-2 rounded-xl border border-line bg-white p-3 sm:grid-cols-4">
                      <input
                        placeholder="Degree (e.g. MD)"
                        value={q.degreeName}
                        onChange={(e) => {
                          const next = [...form.qualificationsList];
                          next[idx] = { ...next[idx], degreeName: e.target.value };
                          setField("qualificationsList", next);
                        }}
                      />
                      <input
                        placeholder="Stream"
                        value={q.stream}
                        onChange={(e) => {
                          const next = [...form.qualificationsList];
                          next[idx] = { ...next[idx], stream: e.target.value };
                          setField("qualificationsList", next);
                        }}
                      />
                      <input
                        placeholder="University"
                        value={q.university}
                        onChange={(e) => {
                          const next = [...form.qualificationsList];
                          next[idx] = { ...next[idx], university: e.target.value };
                          setField("qualificationsList", next);
                        }}
                      />
                      <button
                        type="button"
                        disabled={form.qualificationsList.length === 1}
                        onClick={() =>
                          setField(
                            "qualificationsList",
                            form.qualificationsList.filter((_, i) => i !== idx),
                          )
                        }
                        className="btn-secondary text-xs text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Professional Bio (50–2000 characters) *
                    <textarea
                      rows={3}
                      value={form.bio}
                      onChange={(e) => setField("bio", e.target.value)}
                      className={fieldErrors.bio ? "border-red-400" : ""}
                    />
                  </label>
                  {fieldErrors.bio ? <p className="mt-1 text-xs text-red-600">{fieldErrors.bio}</p> : null}
                </div>
              </div>
            ) : null}

            {/* Step 3: Clinic & Location */}
            {step === 2 ? (
              <div className="rounded-2xl border border-line bg-[#f8fafc]/60 p-5 space-y-4">
                <h3 className="text-sm font-bold text-[var(--navy)] uppercase tracking-wider">Step 3: Clinic &amp; Location</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Clinic / Hospital Name *
                      <input
                        value={form.clinicName}
                        onChange={(e) => setField("clinicName", e.target.value)}
                        className={fieldErrors.clinicName ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.clinicName ? <p className="mt-1 text-xs text-red-600">{fieldErrors.clinicName}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      District / City *
                      <input
                        value={form.city}
                        onChange={(e) => setField("city", e.target.value)}
                        className={fieldErrors.city ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.city ? <p className="mt-1 text-xs text-red-600">{fieldErrors.city}</p> : null}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Clinic Address *
                      <input
                        value={form.clinicAddress}
                        onChange={(e) => setField("clinicAddress", e.target.value)}
                        className={fieldErrors.clinicAddress ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.clinicAddress ? <p className="mt-1 text-xs text-red-600">{fieldErrors.clinicAddress}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Country *
                      <input
                        value={form.country}
                        onChange={(e) => setField("country", e.target.value)}
                        className={fieldErrors.country ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.country ? <p className="mt-1 text-xs text-red-600">{fieldErrors.country}</p> : null}
                  </div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    State
                    <input value={form.state} onChange={(e) => setField("state", e.target.value)} />
                  </label>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Pincode
                      <input
                        value={form.pincode}
                        onChange={(e) => setField("pincode", e.target.value)}
                        className={fieldErrors.pincode ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.pincode ? <p className="mt-1 text-xs text-red-600">{fieldErrors.pincode}</p> : null}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Latitude
                      <input value={form.latitude} onChange={(e) => setField("latitude", e.target.value)} />
                    </label>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Longitude
                      <input value={form.longitude} onChange={(e) => setField("longitude", e.target.value)} />
                    </label>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Step 4: Consultation & Fees */}
            {step === 3 ? (
              <div className="rounded-2xl border border-line bg-[#f8fafc]/60 p-5 space-y-4">
                <h3 className="text-sm font-bold text-[var(--navy)] uppercase tracking-wider">Step 4: Consultation &amp; Fees</h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Consultation Modes *
                    <select
                      value={form.modes}
                      onChange={(e) => setField("modes", e.target.value as FormState["modes"])}
                    >
                      <option value="BOTH">Online &amp; In-Person</option>
                      <option value="ONLINE">Online Only</option>
                      <option value="IN_PERSON">In-Person Only</option>
                    </select>
                  </label>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      In-Person Fee (₹) *
                      <input
                        type="number"
                        min={0}
                        value={form.feeInPerson}
                        onChange={(e) => setField("feeInPerson", e.target.value)}
                        className={fieldErrors.feeInPerson ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.feeInPerson ? <p className="mt-1 text-xs text-red-600">{fieldErrors.feeInPerson}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Video / Online Fee (₹) *
                      <input
                        type="number"
                        min={0}
                        value={form.feeOnline}
                        onChange={(e) => setField("feeOnline", e.target.value)}
                        className={fieldErrors.feeOnline ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.feeOnline ? <p className="mt-1 text-xs text-red-600">{fieldErrors.feeOnline}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Chat Fee (₹) *
                      <input
                        type="number"
                        min={0}
                        value={form.feeChat}
                        onChange={(e) => setField("feeChat", e.target.value)}
                        className={fieldErrors.feeChat ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.feeChat ? <p className="mt-1 text-xs text-red-600">{fieldErrors.feeChat}</p> : null}
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--navy)] cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[var(--primary-button)]"
                    checked={form.emergencyAvailable}
                    onChange={(e) => setField("emergencyAvailable", e.target.checked)}
                  />
                  Emergency consultation available
                </label>
              </div>
            ) : null}

            {/* Step 5: Schedule & Availability */}
            {step === 4 ? (
              <div className="rounded-2xl border border-line bg-[#f8fafc]/60 p-5 space-y-4">
                <h3 className="text-sm font-bold text-[var(--navy)] uppercase tracking-wider">Step 5: Schedule &amp; Availability</h3>
                {fieldErrors.schedule ? <p className="text-xs font-semibold text-red-600">{fieldErrors.schedule}</p> : null}
                {fieldErrors.breakStart ? <p className="text-xs font-semibold text-red-600">{fieldErrors.breakStart}</p> : null}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Duration
                    <select
                      value={form.durationMinutes}
                      onChange={(e) => setField("durationMinutes", Number(e.target.value))}
                    >
                      {[15, 20, 30, 45, 60].map((m) => (
                        <option key={m} value={m}>{m} min</option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Buffer Time
                    <select
                      value={form.bufferMinutes}
                      onChange={(e) => setField("bufferMinutes", Number(e.target.value))}
                    >
                      {[0, 5, 10, 15, 20, 30].map((m) => (
                        <option key={m} value={m}>{m} min</option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Break Start
                    <input type="time" value={form.breakStart} onChange={(e) => setField("breakStart", e.target.value)} />
                  </label>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Break End
                    <input type="time" value={form.breakEnd} onChange={(e) => setField("breakEnd", e.target.value)} />
                  </label>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--navy)] cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[var(--primary-button)]"
                    checked={form.autoConfirm}
                    onChange={(e) => setField("autoConfirm", e.target.checked)}
                  />
                  Auto-confirm paid bookings
                </label>

                <div className="space-y-2.5">
                  {form.schedule.map((dayItem, dayIdx) => {
                    const label = WEEKDAYS.find((w) => w.key === dayItem.day)?.label || dayItem.day;
                    return (
                      <div key={dayItem.day} className="rounded-xl border border-line bg-white p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[var(--navy)]">{label}</span>
                          <label className="flex items-center gap-2 text-xs font-semibold">
                            <input
                              type="checkbox"
                              className="h-4 w-4 accent-[var(--primary-button)]"
                              checked={dayItem.enabled}
                              onChange={(e) => {
                                const next = [...form.schedule];
                                next[dayIdx] = { ...next[dayIdx], enabled: e.target.checked };
                                setField("schedule", next);
                              }}
                            />
                            Available
                          </label>
                        </div>
                        {dayItem.enabled ? (
                          <div className="space-y-2">
                            {dayItem.slots.map((slot, slotIdx) => (
                              <div key={slotIdx} className="grid items-center gap-2 sm:grid-cols-[1fr_1fr_auto]">
                                <input
                                  type="time"
                                  value={slot.startTime}
                                  onChange={(e) => {
                                    const next = [...form.schedule];
                                    const slots = [...next[dayIdx].slots];
                                    slots[slotIdx] = { ...slots[slotIdx], startTime: e.target.value };
                                    next[dayIdx] = { ...next[dayIdx], slots };
                                    setField("schedule", next);
                                  }}
                                />
                                <input
                                  type="time"
                                  value={slot.endTime}
                                  onChange={(e) => {
                                    const next = [...form.schedule];
                                    const slots = [...next[dayIdx].slots];
                                    slots[slotIdx] = { ...slots[slotIdx], endTime: e.target.value };
                                    next[dayIdx] = { ...next[dayIdx], slots };
                                    setField("schedule", next);
                                  }}
                                />
                                <button
                                  type="button"
                                  disabled={dayItem.slots.length === 1}
                                  onClick={() => {
                                    const next = [...form.schedule];
                                    next[dayIdx] = {
                                      ...next[dayIdx],
                                      slots: next[dayIdx].slots.filter((_, i) => i !== slotIdx),
                                    };
                                    setField("schedule", next);
                                  }}
                                  className="btn-secondary text-xs text-red-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...form.schedule];
                                next[dayIdx] = {
                                  ...next[dayIdx],
                                  slots: [...next[dayIdx].slots, { startTime: "14:00", endTime: "17:00" }],
                                };
                                setField("schedule", next);
                              }}
                              className="btn-secondary text-xs font-semibold"
                            >
                              + Add Slot
                            </button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                {/* Blocked dates */}
                <div className="flex flex-wrap items-end gap-2 border-t border-line pt-3">
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Block Date
                    <input type="date" value={newBlockedDate} onChange={(e) => setNewBlockedDate(e.target.value)} />
                  </label>
                  <button
                    type="button"
                    className="btn-secondary text-xs font-semibold"
                    onClick={() => {
                      if (newBlockedDate && !form.blockedDates.includes(newBlockedDate)) {
                        setField("blockedDates", [...form.blockedDates, newBlockedDate].sort());
                      }
                      setNewBlockedDate("");
                    }}
                  >
                    Add Blocked Date
                  </button>
                </div>
                {form.blockedDates.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {form.blockedDates.map((d) => (
                      <span key={d} className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs text-red-700">
                        {d}
                        <button
                          type="button"
                          onClick={() => setField("blockedDates", form.blockedDates.filter((x) => x !== d))}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Step 6: Payout Information */}
            {step === 5 ? (
              <div className="rounded-2xl border border-line bg-[#f8fafc]/60 p-5 space-y-4">
                <h3 className="text-sm font-bold text-[var(--navy)] uppercase tracking-wider">Step 6: Payout Information (Private)</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      UPI ID
                      <input
                        value={form.upiId}
                        onChange={(e) => setField("upiId", e.target.value)}
                        className={fieldErrors.upiId ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.upiId ? <p className="mt-1 text-xs text-red-600">{fieldErrors.upiId}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Account Holder Name *
                      <input
                        value={form.accountHolderName}
                        onChange={(e) => setField("accountHolderName", e.target.value)}
                        className={fieldErrors.accountHolderName ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.accountHolderName ? <p className="mt-1 text-xs text-red-600">{fieldErrors.accountHolderName}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Bank Name *
                      <input
                        value={form.bankName}
                        onChange={(e) => setField("bankName", e.target.value)}
                        className={fieldErrors.bankName ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.bankName ? <p className="mt-1 text-xs text-red-600">{fieldErrors.bankName}</p> : null}
                  </div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Account Type
                    <select
                      value={form.accountType}
                      onChange={(e) => setField("accountType", e.target.value as "SAVINGS" | "CURRENT")}
                    >
                      <option value="SAVINGS">Savings</option>
                      <option value="CURRENT">Current</option>
                    </select>
                  </label>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Branch Name
                    <input value={form.branchName} onChange={(e) => setField("branchName", e.target.value)} />
                  </label>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      IFSC Code
                      <input
                        value={form.ifscCode}
                        onChange={(e) => setField("ifscCode", e.target.value)}
                        className={fieldErrors.ifscCode ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.ifscCode ? <p className="mt-1 text-xs text-red-600">{fieldErrors.ifscCode}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      New Account Number (optional; current: {pd?.payout?.accountNumberMasked || "saved"})
                      <input
                        value={form.accountNumber}
                        onChange={(e) => setField("accountNumber", e.target.value)}
                        className={fieldErrors.accountNumber ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.accountNumber ? <p className="mt-1 text-xs text-red-600">{fieldErrors.accountNumber}</p> : null}
                  </div>
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Confirm Account Number
                      <input
                        value={form.confirmAccountNumber}
                        onChange={(e) => setField("confirmAccountNumber", e.target.value)}
                        className={fieldErrors.confirmAccountNumber ? "border-red-400" : ""}
                      />
                    </label>
                    {fieldErrors.confirmAccountNumber ? <p className="mt-1 text-xs text-red-600">{fieldErrors.confirmAccountNumber}</p> : null}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Step 7: Review & Save */}
            {step === 6 ? (
              <div className="rounded-2xl border border-line bg-[#f8fafc]/60 p-5 space-y-4 text-xs">
                <h3 className="text-sm font-bold text-[var(--navy)] uppercase tracking-wider">Step 7: Review &amp; Save</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-line bg-white p-3.5 space-y-1">
                    <div className="flex justify-between">
                      <span className="font-bold text-[var(--navy)]">Personal</span>
                      <button type="button" onClick={() => setStep(0)} className="font-semibold text-[var(--primary-button)] hover:underline">Edit</button>
                    </div>
                    <p>{form.doctorName} · {form.phone} · {form.gender}</p>
                  </div>
                  <div className="rounded-xl border border-line bg-white p-3.5 space-y-1">
                    <div className="flex justify-between">
                      <span className="font-bold text-[var(--navy)]">Professional</span>
                      <button type="button" onClick={() => setStep(1)} className="font-semibold text-[var(--primary-button)] hover:underline">Edit</button>
                    </div>
                    <p>{form.specialization} · {form.qualifications} · {form.experienceYears} yrs</p>
                  </div>
                  <div className="rounded-xl border border-line bg-white p-3.5 space-y-1">
                    <div className="flex justify-between">
                      <span className="font-bold text-[var(--navy)]">Clinic</span>
                      <button type="button" onClick={() => setStep(2)} className="font-semibold text-[var(--primary-button)] hover:underline">Edit</button>
                    </div>
                    <p>{form.clinicName}, {form.city}</p>
                  </div>
                  <div className="rounded-xl border border-line bg-white p-3.5 space-y-1">
                    <div className="flex justify-between">
                      <span className="font-bold text-[var(--navy)]">Consultation &amp; Fees</span>
                      <button type="button" onClick={() => setStep(3)} className="font-semibold text-[var(--primary-button)] hover:underline">Edit</button>
                    </div>
                    <p>{form.modes} · Clinic ₹{form.feeInPerson} · Online ₹{form.feeOnline}</p>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Step Navigation Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <button
                type="button"
                disabled={step === 0 || saving}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Previous</span>
              </button>

              {step < EDIT_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={goToNextStep}
                  className="bg-brand inline-flex items-center gap-1.5 text-xs font-bold"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="bg-brand inline-flex items-center gap-2 text-xs font-bold"
                >
                  <Save className="h-4 w-4" />
                  <span>{saving ? "Saving…" : "Save Changes"}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {/* 1. Personal Information */}
            <article className="rounded-2xl border border-line bg-white p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-line pb-2.5">
                <UserIcon className="h-4 w-4 text-[var(--primary-button)]" />
                <h3 className="font-bold text-[var(--navy)]">Personal Information</h3>
              </div>
              <div className="flex items-center gap-4">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={u?.name || "Doctor"}
                    className="h-16 w-16 rounded-2xl object-cover border border-line"
                  />
                ) : (
                  <div className="grid h-16 w-16 place-items-center rounded-2xl bg-[var(--rose-soft)] text-lg font-bold text-[var(--primary-button)]">
                    {(u?.name || "D").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="text-sm">
                  <p className="font-bold text-[var(--navy)]">{u?.name}</p>
                  <p className="text-xs text-[var(--text-gray)]">{u?.email}</p>
                  <p className="text-xs text-[var(--text-gray)]">{u?.phone || "No phone"}</p>
                  <p className="text-xs text-muted">Gender: {pd?.personal?.gender || "FEMALE"}</p>
                </div>
              </div>
            </article>

            {/* 2. Professional Information */}
            <article className="rounded-2xl border border-line bg-white p-5 space-y-2 text-sm">
              <div className="flex items-center gap-2 border-b border-line pb-2.5">
                <Stethoscope className="h-4 w-4 text-[var(--primary-button)]" />
                <h3 className="font-bold text-[var(--navy)]">Professional Information</h3>
              </div>
              <p><span className="font-semibold">Specialization:</span> {p?.specialization}</p>
              <p><span className="font-semibold">Qualifications:</span> {p?.qualifications}</p>
              {pd?.education?.qualificationsList?.length ? (
                <p className="text-xs text-[var(--text-gray)]">
                  Degrees: {pd.education.qualificationsList.map((q) => `${q.degreeName}${q.university ? ` (${q.university})` : ""}`).join(", ")}
                </p>
              ) : null}
              <p><span className="font-semibold">Registration No:</span> {p?.registrationNumber}</p>
              <p><span className="font-semibold">Experience:</span> {p?.experienceYears} years</p>
              <p><span className="font-semibold">Languages:</span> {(pd?.personal?.languages || []).join(", ") || "—"}</p>
              <p><span className="font-semibold">Services:</span> {(pd?.specialization?.services || []).join(", ") || "—"}</p>
              <p className="text-xs text-[var(--text-gray)] pt-1">{p?.bio}</p>
            </article>

            {/* 3. Clinic & Location */}
            <article className="rounded-2xl border border-line bg-white p-5 space-y-2 text-sm">
              <div className="flex items-center gap-2 border-b border-line pb-2.5">
                <MapPin className="h-4 w-4 text-[var(--primary-button)]" />
                <h3 className="font-bold text-[var(--navy)]">Clinic &amp; Location</h3>
              </div>
              <p><span className="font-semibold">Clinic:</span> {p?.clinicName}</p>
              <p><span className="font-semibold">Address:</span> {p?.clinicAddress}</p>
              <p>
                <span className="font-semibold">Location:</span> {p?.city}
                {pd?.clinic?.state ? `, ${pd.clinic.state}` : ""}
                {pd?.clinic?.country ? `, ${pd.clinic.country}` : ""}
                {pd?.clinic?.pinCode ? ` - ${pd.clinic.pinCode}` : ""}
              </p>
              {pd?.clinic?.latitude && pd?.clinic?.longitude ? (
                <p className="text-xs text-muted">
                  Coordinates: {pd.clinic.latitude.toFixed(4)}, {pd.clinic.longitude.toFixed(4)}
                </p>
              ) : null}
            </article>

            {/* 4. Consultation & Fees */}
            <article className="rounded-2xl border border-line bg-white p-5 space-y-2 text-sm">
              <div className="flex items-center gap-2 border-b border-line pb-2.5">
                <CreditCard className="h-4 w-4 text-[var(--primary-button)]" />
                <h3 className="font-bold text-[var(--navy)]">Consultation &amp; Fees</h3>
              </div>
              <p><span className="font-semibold">Modes:</span> {p?.modes}</p>
              <p><span className="font-semibold">In-Person Fee:</span> ₹{((p?.feeInPersonMinor ?? 0) / 100).toFixed(0)}</p>
              <p><span className="font-semibold">Video / Online Fee:</span> ₹{((p?.feeOnlineMinor ?? 0) / 100).toFixed(0)}</p>
              <p><span className="font-semibold">Chat Fee:</span> ₹{pd?.consultation?.feeChat ?? 0}</p>
              <p>
                <span className="font-semibold">Emergency Consultation:</span>{" "}
                {pd?.consultation?.emergencyAvailable ? "Available" : "Not enabled"}
              </p>
              <p>
                <span className="font-semibold">Auto-Confirm:</span>{" "}
                {pd?.consultation?.autoConfirm ? "Enabled" : "Manual"}
              </p>
            </article>

            {/* 5. Schedule & Availability */}
            <article className="rounded-2xl border border-line bg-white p-5 space-y-2 text-sm">
              <div className="flex items-center justify-between border-b border-line pb-2.5">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[var(--primary-button)]" />
                  <h3 className="font-bold text-[var(--navy)]">Schedule &amp; Availability</h3>
                </div>
                <Link href="/doctors/dashboard/availability" className="text-xs font-semibold text-[var(--primary-button)] hover:underline">
                  Edit Slots →
                </Link>
              </div>
              <p>
                <span className="font-semibold">Duration / Buffer:</span>{" "}
                {pd?.consultation?.durationMinutes || 30} min / {pd?.consultation?.bufferMinutes || 0} min
              </p>
              {pd?.consultation?.breakStart && pd?.consultation?.breakEnd ? (
                <p><span className="font-semibold">Break:</span> {pd.consultation.breakStart} – {pd.consultation.breakEnd}</p>
              ) : null}
              <div className="space-y-1 pt-1 text-xs">
                {WEEKDAYS.map((w) => {
                  const dayItem = schedule.find((s) => s.day === w.key);
                  return (
                    <div key={w.key} className="flex justify-between gap-2">
                      <span className="font-semibold text-[var(--navy)]">{w.label}</span>
                      <span className="text-[var(--text-gray)]">
                        {dayItem?.enabled && dayItem.slots?.length
                          ? dayItem.slots.map((s) => `${s.startTime}–${s.endTime}`).join(", ")
                          : "Unavailable"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </article>

            {/* 6. Payout Information */}
            <article className="rounded-2xl border border-line bg-white p-5 space-y-2 text-sm">
              <div className="flex items-center gap-2 border-b border-line pb-2.5">
                <CreditCard className="h-4 w-4 text-[var(--primary-button)]" />
                <h3 className="font-bold text-[var(--navy)]">Payout Information (Private)</h3>
              </div>
              <p><span className="font-semibold">UPI ID:</span> {pd?.payout?.upiId || "—"}</p>
              <p><span className="font-semibold">Account Holder:</span> {pd?.payout?.accountHolderName || "—"}</p>
              <p><span className="font-semibold">Bank:</span> {pd?.payout?.bankName || "—"}</p>
              <p><span className="font-semibold">IFSC:</span> {pd?.payout?.ifscCode || "—"}</p>
              <p><span className="font-semibold">Account Number:</span> {pd?.payout?.accountNumberMasked || "—"}</p>
            </article>
          </div>
        )}
      </div>

      {successModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-updated-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="surface relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setSuccessModal(false)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-[var(--bg-page)]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 id="profile-updated-title" className="mt-4 text-center text-lg font-bold text-[var(--navy)]">
              Profile Updated
            </h2>
            <p className="mt-2 text-center text-sm text-[var(--text-gray)]">
              Your doctor profile changes have been saved and synchronized across the portal.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setSuccessModal(false)}
                className="bg-brand w-full justify-center text-sm font-bold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
