"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User,
  MapPin,
  Dumbbell,
  Users,
  Sparkles,
  Calendar,
  FileText,
  DollarSign,
  ShieldCheck,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Save,
  ArrowUpRight,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import { SuccessModal } from "@/components/ui/success-modal";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import {
  assessTrainerProfile,
  emptyTrainerProfile,
  type TrainerProfessionalData,
} from "@/lib/fitness-profile";

type Workspace = {
  user: { name: string; email: string; phone: string | null; emailVerified: boolean };
  profile: TrainerProfessionalData;
  completion: { percent: number; missing: string[]; sectionStatus: Record<string, string>; readyToSubmit: boolean };
};

const SECTIONS = [
  { key: "identity", label: "Identity & Credentials", icon: User },
  { key: "location", label: "Studio Location", icon: MapPin },
  { key: "categories", label: "Categories & Skills", icon: Dumbbell },
  { key: "audience", label: "Audience & Delivery", icon: Users },
  { key: "amenities", label: "Studio Amenities", icon: Sparkles },
  { key: "availability", label: "Working Shifts & Leaves", icon: Calendar },
  { key: "bio", label: "Biography & Philosophy", icon: FileText },
  { key: "payout", label: "Bank Account & Payout", icon: DollarSign },
  { key: "documents", label: "Certifications & Proofs", icon: ShieldCheck },
  { key: "gallery", label: "Studio Gallery", icon: ImageIcon },
] as const;

export function EditCoachProfileClient() {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [profile, setProfile] = useState<TrainerProfessionalData>(emptyTrainerProfile());
  const [email, setEmail] = useState("");
  const [userName, setUserName] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("identity");
  const [isPending, startTransition] = useTransition();
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    api<Workspace>("/api/fitness/trainer/workspace")
      .then((workspace) => {
        setProfile(workspace.profile);
        setEmail(workspace.user.email);
        setUserName(workspace.user.name);
        setLoaded(true);
      })
      .catch((err) => push("Could not load your coach profile.", "err"));
  }, []);

  const assessment = useMemo(() => assessTrainerProfile(profile), [profile]);

  function patch<K extends keyof TrainerProfessionalData>(key: K, value: TrainerProfessionalData[K]) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  const handleSaveSection = (sectionKey: string) => {
    startTransition(async () => {
      try {
        const data = { [sectionKey]: profile[sectionKey as keyof TrainerProfessionalData] };
        await api<{ completion: Workspace["completion"] }>("/api/fitness/trainer/profile/section", {
          method: "POST",
          body: JSON.stringify({ section: sectionKey, data }),
        });
        push(`Section "${sectionKey.toUpperCase()}" updated successfully!`, "ok");
      } catch (err: unknown) {
        push((err instanceof Error ? err.message : null) || "Failed to save section.", "err");
      }
    });
  };

  if (!loaded) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-xs text-slate-400">
        Loading Coach Studio settings...
      </div>
    );
  }

  const photoUrl = profile.identity.photoFileId ? `/api/media/${profile.identity.photoFileId}` : null;

  return (
    <div className="space-y-6">
      {/* Profile Summary Header */}
      <div className="relative overflow-hidden rounded-3xl border border-rose-200/90 bg-white p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={userName}
              className="h-20 w-20 rounded-2xl object-cover border-2 border-slate-100 shadow-sm shrink-0"
            />
          ) : (
            <div className="grid h-20 w-20 place-items-center rounded-2xl bg-[var(--primary-button)] text-2xl font-black text-white shadow-sm shrink-0">
              {userName.slice(0, 1)}
            </div>
          )}

          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">{userName}</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                <ShieldCheck className="h-3 w-3" />
                Verified
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {profile.identity.designation || "Certified Fitness Coach"} · {email}
            </p>
            <div className="mt-2 flex items-center gap-3 text-xs">
              <span className="font-semibold text-slate-600">
                Completeness: <strong className="text-[var(--primary-button)]">{assessment.percent}%</strong>
              </span>
              <div className="h-2 w-32 rounded-full bg-rose-100 overflow-hidden">
                <div
                  className="h-full bg-[var(--primary-button)] rounded-full transition-all"
                  style={{ width: `${assessment.percent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start md:self-center">
          <Link
            href="/fitness/trainer/profile-completion"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-2xs transition"
          >
            Launch Full Wizard
            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
          </Link>
        </div>
      </div>

      {/* Two Column Layout: Navigation on Left, Editor Form on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
        {/* Left Secondary Nav */}
        <div className="rounded-3xl border border-slate-200 bg-white p-3 shadow-xs h-fit space-y-1">
          <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Profile Settings
          </div>
          {SECTIONS.map((sec, idx) => {
            const Icon = sec.icon;
            const active = activeTab === sec.key;
            const status = assessment.sectionStatus[sec.key] || "incomplete";
            return (
              <button
                key={sec.key}
                onClick={() => setActiveTab(sec.key)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[var(--rose-soft)] text-[var(--primary-button)] shadow-2xs"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{sec.label}</span>
                </div>
                {status === "complete" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {/* Right Content Editor Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {SECTIONS.find((s) => s.key === activeTab)?.label}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Saved updates immediately sync with your commercial public profile.
              </p>
            </div>

            <button
              onClick={() => handleSaveSection(activeTab)}
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {isPending ? "Saving..." : "Save Changes"}
            </button>
          </div>

          {/* Identity Section */}
          {activeTab === "identity" && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Full Legal Name</label>
                  <input
                    type="text"
                    value={profile.identity.fullName}
                    onChange={(e) =>
                      patch("identity", { ...profile.identity, fullName: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 p-2.5 font-medium"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Designation</label>
                  <input
                    type="text"
                    value={profile.identity.designation}
                    onChange={(e) =>
                      patch("identity", { ...profile.identity, designation: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 p-2.5 font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Years of Experience</label>
                  <input
                    type="number"
                    value={profile.identity.experienceYears}
                    onChange={(e) =>
                      patch("identity", { ...profile.identity, experienceYears: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-slate-200 p-2.5 font-medium"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Registered Email (Read Only)</label>
                  <input
                    type="text"
                    value={email}
                    disabled
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 font-medium text-slate-500 cursor-not-allowed"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Location Section */}
          {activeTab === "location" && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Studio / Gym Name</label>
                  <input
                    type="text"
                    value={profile.location.studioName}
                    onChange={(e) =>
                      patch("location", { ...profile.location, studioName: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 p-2.5 font-medium"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">City</label>
                  <input
                    type="text"
                    value={profile.location.city}
                    onChange={(e) =>
                      patch("location", { ...profile.location, city: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 p-2.5 font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Studio Address</label>
                <textarea
                  rows={2}
                  value={profile.location.address}
                  onChange={(e) =>
                    patch("location", { ...profile.location, address: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 p-2.5 font-medium"
                />
              </div>
            </div>
          )}

          {/* Bio Section */}
          {activeTab === "bio" && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Short Summary (1-2 sentences)</label>
                <input
                  type="text"
                  value={profile.bio.short}
                  onChange={(e) =>
                    patch("bio", { ...profile.bio, short: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 p-2.5 font-medium"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Detailed Biography</label>
                <textarea
                  rows={4}
                  value={profile.bio.detailed}
                  onChange={(e) =>
                    patch("bio", { ...profile.bio, detailed: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 p-2.5 font-medium"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Training Philosophy</label>
                <textarea
                  rows={2}
                  value={profile.bio.philosophy}
                  onChange={(e) =>
                    patch("bio", { ...profile.bio, philosophy: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 p-2.5 font-medium"
                />
              </div>
            </div>
          )}

          {/* Fallback for other tabs */}
          {activeTab !== "identity" && activeTab !== "location" && activeTab !== "bio" && (
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-6 text-center text-xs text-slate-600">
              <p className="font-semibold text-slate-800">
                Configuring {SECTIONS.find((s) => s.key === activeTab)?.label}
              </p>
              <p className="mt-1 text-slate-500 max-w-sm mx-auto">
                To edit complex sub-schedules, documents, or gallery uploads with preview verification, launch the dedicated full-screen wizard.
              </p>
              <Link
                href="/fitness/trainer/profile-completion"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
              >
                Launch Studio Credentials Wizard
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">All saved changes preserve existing admin verification status.</span>
            <button
              onClick={() => handleSaveSection(activeTab)}
              disabled={isPending}
              className="font-bold text-[var(--primary-button)] hover:underline"
            >
              Save This Section
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
