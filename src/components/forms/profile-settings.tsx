"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Edit3, Save, ShieldAlert, Upload, User as UserIcon, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";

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

function isAtLeast12(dobStr: string): boolean {
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return false;
  const now = new Date();
  const cutoff = new Date(now.getFullYear() - 12, now.getMonth(), now.getDate());
  return dob <= cutoff;
}

export function ProfileSettings({ initial }: { initial: MemberProfileInitialData }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [saved, setSaved] = useState<MemberProfileInitialData>(initial);
  const [form, setForm] = useState<MemberProfileInitialData>(initial);
  const [editing, setEditing] = useState(!initial.profileCompleted);
  const [pending, setPending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [successModal, setSuccessModal] = useState(false);

  function setField<K extends keyof MemberProfileInitialData>(key: K, val: MemberProfileInitialData[K]) {
    setForm((prev) => ({ ...prev, [key]: val }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function handlePhotoUpload(file: File) {
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setErrors((p) => ({ ...p, avatarKey: "Profile photo must be JPG or PNG." }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrors((p) => ({ ...p, avatarKey: "Profile photo must be 5 MB or smaller." }));
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", "avatar");
      fd.append("visibility", "PUBLIC");
      const uploaded = await api<{ id: string }>("/api/uploads", { method: "POST", body: fd });
      setField("avatarKey", uploaded.id);
      push("Profile photo uploaded.", "ok");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not upload photo.";
      setErrors((p) => ({ ...p, avatarKey: msg }));
      push(msg, "err");
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;

    const nextErrs: Record<string, string> = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      nextErrs.name = "Full Name must be at least 2 characters.";
    }
    const cleanPhone = form.phone.trim().replace(/[\s()-]/g, "");
    if (!PHONE_10_REGEX.test(cleanPhone)) {
      nextErrs.phone = "Enter a valid 10-digit phone number.";
    }
    if (!form.city.trim() || form.city.trim().length < 2) {
      nextErrs.city = "City / Location is required.";
    }
    if (form.gender !== "Female" && form.gender !== "Other") {
      nextErrs.gender = "Please select a valid gender.";
    }
    if (form.dateOfBirth && !isAtLeast12(form.dateOfBirth)) {
      nextErrs.dateOfBirth = "User must be at least 12 years old.";
    }
    if (!form.emergencyName.trim() || form.emergencyName.trim().length < 2) {
      nextErrs.emergencyName = "Emergency Person Name is required.";
    }
    const cleanEmPhone = form.emergencyPhone.trim().replace(/[\s()-]/g, "");
    if (!PHONE_10_REGEX.test(cleanEmPhone)) {
      nextErrs.emergencyPhone = "Enter a valid 10-digit emergency contact number.";
    }
    if (!form.emergencyLocation.trim() || form.emergencyLocation.trim().length < 2) {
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
        name: form.name.trim(),
        phone: cleanPhone,
        timezone: form.timezone || "Asia/Kolkata",
        city: form.city.trim(),
        latitude: form.latitude,
        longitude: form.longitude,
        mapAddress: form.mapAddress.trim(),
        gender: form.gender as "Female" | "Other",
        dateOfBirth: form.dateOfBirth || "",
        bio: form.bio.trim(),
        avatarKey: form.avatarKey || null,
        emergencyName: form.emergencyName.trim(),
        emergencyPhone: cleanEmPhone,
        emergencyLocation: form.emergencyLocation.trim(),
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
        phone: cleanPhone,
        emergencyPhone: cleanEmPhone,
        profileCompleted: Boolean(res.memberProfile?.profileCompleted ?? true),
      };
      setSaved(nextSaved);
      setForm(nextSaved);
      setEditing(false);
      setSuccessModal(true);
      push("Profile saved successfully.", "ok");
      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not save profile.";
      setErrors({ form: msg });
      push(msg, "err");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="space-y-6">
        {/* Header Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">
              User Account
            </p>
            <h1 className="page-title mt-1">My Profile</h1>
            <p className="mt-1 text-sm text-muted">
              Manage your personal details, location, and emergency contact information.
            </p>
          </div>
          {!editing ? (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="bg-brand inline-flex items-center gap-2 text-xs font-bold"
            >
              <Edit3 className="h-4 w-4" />
              <span>Edit Profile</span>
            </button>
          ) : null}
        </div>

        {/* Profile Completion Status Banner */}
        <div
          className={`rounded-2xl border p-4 text-xs flex flex-wrap items-center justify-between gap-2 ${
            saved.profileCompleted
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          <span className="font-semibold">
            {saved.profileCompleted
              ? "Profile Status: Complete — Your emergency contact and safety profile are active."
              : "Profile Status: Incomplete — Please fill in your personal and emergency contact details."}
          </span>
        </div>

        {errors.form ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {errors.form}
          </div>
        ) : null}

        {editing ? (
          <form onSubmit={(e) => void handleSave(e)} noValidate className="space-y-6">
            {/* A. Profile Photo */}
            <div className="surface p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-line pb-2.5">
                <UserIcon className="h-4 w-4 text-[var(--primary-button)]" />
                <h2 className="text-base font-bold text-[var(--navy)]">Profile Photo</h2>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                {form.avatarKey ? (
                  <img
                    src={`/api/files/${form.avatarKey}`}
                    alt={form.name || "User"}
                    className="h-20 w-20 rounded-2xl border border-line object-cover"
                  />
                ) : (
                  <div className="grid h-20 w-20 place-items-center rounded-2xl border border-dashed border-line bg-[#f8fafc] text-xs text-muted">
                    No photo
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="btn-secondary inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploading ? "Uploading…" : "Upload Photo (JPG/PNG, max 5 MB)"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      className="sr-only"
                      disabled={uploading}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handlePhotoUpload(f);
                      }}
                    />
                  </label>
                  {errors.avatarKey ? <p className="text-xs text-red-600">{errors.avatarKey}</p> : null}
                </div>
              </div>
            </div>

            {/* B. Personal Information */}
            <div className="surface p-5 space-y-4">
              <h2 className="border-b border-line pb-2.5 text-base font-bold text-[var(--navy)]">
                Personal Information
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Full Name *
                    <input
                      value={form.name}
                      onChange={(e) => setField("name", e.target.value)}
                      className={errors.name ? "border-red-400" : ""}
                    />
                  </label>
                  {errors.name ? <p className="mt-1 text-xs text-red-600">{errors.name}</p> : null}
                </div>
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                  Email Address
                  <input value={form.email} disabled className="bg-slate-100 text-muted" />
                </label>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Phone Number (10 digits) *
                    <input
                      value={form.phone}
                      onChange={(e) => setField("phone", e.target.value)}
                      placeholder="10-digit mobile number"
                      className={errors.phone ? "border-red-400" : ""}
                    />
                  </label>
                  {errors.phone ? <p className="mt-1 text-xs text-red-600">{errors.phone}</p> : null}
                </div>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Gender *
                    <select
                      value={form.gender}
                      onChange={(e) => setField("gender", e.target.value)}
                      className={errors.gender ? "border-red-400" : ""}
                    >
                      <option value="">Select gender</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </label>
                  {errors.gender ? <p className="mt-1 text-xs text-red-600">{errors.gender}</p> : null}
                </div>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Date of Birth
                    <input
                      type="date"
                      value={form.dateOfBirth}
                      onChange={(e) => setField("dateOfBirth", e.target.value)}
                      className={errors.dateOfBirth ? "border-red-400" : ""}
                    />
                  </label>
                  {errors.dateOfBirth ? <p className="mt-1 text-xs text-red-600">{errors.dateOfBirth}</p> : null}
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    City / Location *
                    <input
                      value={form.city}
                      onChange={(e) => setField("city", e.target.value)}
                      className={errors.city ? "border-red-400" : ""}
                    />
                  </label>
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
                  {errors.city ? <p className="text-xs text-red-600">{errors.city}</p> : null}
                </div>
              </div>
            </div>

            {/* C. Emergency Contact Information */}
            <div className="surface p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-line pb-2.5">
                <ShieldAlert className="h-4 w-4 text-[var(--primary-button)]" />
                <h2 className="text-base font-bold text-[var(--navy)]">Emergency Contact Information</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Emergency Person Name *
                    <input
                      value={form.emergencyName}
                      onChange={(e) => setField("emergencyName", e.target.value)}
                      placeholder="e.g. Sunita Verma"
                      className={errors.emergencyName ? "border-red-400" : ""}
                    />
                  </label>
                  {errors.emergencyName ? <p className="mt-1 text-xs text-red-600">{errors.emergencyName}</p> : null}
                </div>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Emergency Contact Number (10 digits) *
                    <input
                      value={form.emergencyPhone}
                      onChange={(e) => setField("emergencyPhone", e.target.value)}
                      placeholder="10-digit mobile number"
                      className={errors.emergencyPhone ? "border-red-400" : ""}
                    />
                  </label>
                  {errors.emergencyPhone ? <p className="mt-1 text-xs text-red-600">{errors.emergencyPhone}</p> : null}
                </div>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Relationship *
                    <select
                      value={form.emergencyRelationship}
                      onChange={(e) => setField("emergencyRelationship", e.target.value)}
                      className={errors.emergencyRelationship ? "border-red-400" : ""}
                    >
                      <option value="">Select relationship</option>
                      {RELATIONSHIPS.map((rel) => (
                        <option key={rel} value={rel}>
                          {rel}
                        </option>
                      ))}
                    </select>
                  </label>
                  {errors.emergencyRelationship ? <p className="mt-1 text-xs text-red-600">{errors.emergencyRelationship}</p> : null}
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Emergency Contact Location *
                    <input
                      value={form.emergencyLocation}
                      onChange={(e) => setField("emergencyLocation", e.target.value)}
                      placeholder="Enter address or select from map"
                      className={errors.emergencyLocation ? "border-red-400" : ""}
                    />
                  </label>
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
                  {errors.emergencyLocation ? <p className="text-xs text-red-600">{errors.emergencyLocation}</p> : null}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" disabled={pending} className="bg-brand inline-flex items-center gap-2 text-xs font-bold">
                <Save className="h-4 w-4" />
                <span>{pending ? "Saving…" : "Save Changes"}</span>
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setForm(saved);
                  setErrors({});
                  setEditing(false);
                }}
                className="btn-secondary text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Personal Information View */}
            <article className="surface p-5 space-y-3 text-sm">
              <div className="flex items-center gap-2 border-b border-line pb-2.5">
                <UserIcon className="h-4 w-4 text-[var(--primary-button)]" />
                <h2 className="font-bold text-[var(--navy)]">Personal Information</h2>
              </div>
              <div className="flex items-center gap-4">
                {saved.avatarKey ? (
                  <img
                    src={`/api/files/${saved.avatarKey}`}
                    alt={saved.name}
                    className="h-16 w-16 rounded-2xl border border-line object-cover"
                  />
                ) : (
                  <span className="grid h-16 w-16 place-items-center rounded-2xl bg-[var(--rose-soft)] text-lg font-bold text-[var(--primary-button)]">
                    {saved.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div>
                  <p className="font-bold text-[var(--navy)]">{saved.name}</p>
                  <p className="text-xs text-muted">{saved.email}</p>
                </div>
              </div>
              <p><span className="font-semibold">Phone:</span> {saved.phone || "—"}</p>
              <p><span className="font-semibold">City / Location:</span> {saved.city || "—"}</p>
              <p><span className="font-semibold">Gender:</span> {saved.gender || "—"}</p>
              <p><span className="font-semibold">Date of Birth:</span> {saved.dateOfBirth || "—"}</p>
            </article>

            {/* Emergency Contact Information View */}
            <article className="surface p-5 space-y-3 text-sm">
              <div className="flex items-center gap-2 border-b border-line pb-2.5">
                <ShieldAlert className="h-4 w-4 text-[var(--primary-button)]" />
                <h2 className="font-bold text-[var(--navy)]">Emergency Contact Information</h2>
              </div>
              <p><span className="font-semibold">Contact Name:</span> {saved.emergencyName || "—"}</p>
              <p><span className="font-semibold">Contact Number:</span> {saved.emergencyPhone || "—"}</p>
              <p><span className="font-semibold">Relationship:</span> {saved.emergencyRelationship || "—"}</p>
              <p><span className="font-semibold">Location:</span> {saved.emergencyLocation || "—"}</p>
            </article>
          </div>
        )}
      </div>

      {successModal ? (
        <div
          role="dialog"
          aria-modal="true"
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
            <h2 className="mt-4 text-center text-lg font-bold text-[var(--navy)]">
              Profile Updated
            </h2>
            <p className="mt-2 text-center text-sm text-[var(--text-gray)]">
              Your personal and emergency contact details have been saved.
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
