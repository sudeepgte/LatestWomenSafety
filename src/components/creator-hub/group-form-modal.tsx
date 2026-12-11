"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  Globe,
  Loader2,
  Lock,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar } from "@/components/creator-hub/avatar";
import { COMMUNITY_GROUP_CATEGORIES } from "@/validations/creator-hub";

export interface GroupFormInitialData {
  id: string;
  name: string;
  description: string;
  category: string;
  privacy: "COMMUNITY" | "PRIVATE" | "INVITE_ONLY";
  guidelines?: string | null;
  avatarUrl?: string | null;
}

interface SearchMemberCandidate {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

const PRIVACY_OPTIONS: Array<{
  value: "COMMUNITY" | "PRIVATE" | "INVITE_ONLY";
  label: string;
  description: string;
  Icon: typeof Globe;
}> = [
  {
    value: "COMMUNITY",
    label: "Public Community",
    description: "Eligible members can discover and join immediately.",
    Icon: Globe,
  },
  {
    value: "PRIVATE",
    label: "Private Community",
    description: "Discoverable, but membership requires admin approval.",
    Icon: Lock,
  },
  {
    value: "INVITE_ONLY",
    label: "Invite-Only",
    description: "Hidden from discovery. Accessible only by invitation.",
    Icon: UserCheck,
  },
];

export function GroupFormModal({
  open,
  mode,
  initialData,
  onClose,
  onSaved,
}: {
  open: boolean;
  mode: "create" | "edit";
  initialData?: GroupFormInitialData | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const push = useToasts((s) => s.push);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(COMMUNITY_GROUP_CATEGORIES[0]);
  const [privacy, setPrivacy] = useState<"COMMUNITY" | "PRIVATE" | "INVITE_ONLY">("COMMUNITY");
  const [guidelines, setGuidelines] = useState("");

  // Circular group image
  const [avatarFileId, setAvatarFileId] = useState<string | null | undefined>(undefined);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);

  // Invite members (Create mode)
  const [inviteQuery, setInviteQuery] = useState("");
  const [inviteCandidates, setInviteCandidates] = useState<SearchMemberCandidate[]>([]);
  const [selectedInvitees, setSelectedInvitees] = useState<SearchMemberCandidate[]>([]);
  const [searchingInvitees, setSearchingInvitees] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (mode === "edit" && initialData) {
      setName(initialData.name);
      setDescription(initialData.description);
      setCategory(initialData.category);
      setPrivacy(initialData.privacy);
      setGuidelines(initialData.guidelines || "");
      setAvatarPreview(initialData.avatarUrl || null);
      setAvatarFileId(undefined);
      setSelectedInvitees([]);
      setInviteQuery("");
    } else {
      setName("");
      setDescription("");
      setCategory(COMMUNITY_GROUP_CATEGORIES[0]);
      setPrivacy("COMMUNITY");
      setGuidelines("");
      setAvatarPreview(null);
      setAvatarFileId(null);
      setSelectedInvitees([]);
      setInviteQuery("");
    }
  }, [open, mode, initialData]);

  useEffect(() => {
    if (!open || mode !== "create" || inviteQuery.trim().length < 2) {
      setInviteCandidates([]);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      setSearchingInvitees(true);
      try {
        const res = await api<{ members: SearchMemberCandidate[] }>(
          `/api/creator-hub/explore?q=${encodeURIComponent(inviteQuery.trim())}`,
        );
        if (active) {
          const picked = new Set(selectedInvitees.map((s) => s.userId));
          setInviteCandidates((res.members ?? []).filter((m) => !picked.has(m.userId)));
        }
      } catch {
        if (active) setInviteCandidates([]);
      } finally {
        if (active) setSearchingInvitees(false);
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, mode, inviteQuery, selectedInvitees]);

  if (!open) return null;

  async function handleImageUpload(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Please select a JPG, PNG, or WEBP image.");
      return;
    }
    setFormError(null);
    setUploadingImage(true);
    setUploadPct(15);
    try {
      const uploaded = await new Promise<{ id: string }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/creator-hub/upload");
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setUploadPct(Math.round((ev.loaded / ev.total) * 100));
          }
        };
        xhr.onload = () => {
          try {
            const json = JSON.parse(xhr.responseText) as {
              data?: { id?: string };
              id?: string;
              error?: { message?: string };
            };
            if (xhr.status >= 200 && xhr.status < 300) {
              const id = json.data?.id ?? json.id;
              if (!id) reject(new Error("Upload response missing file ID."));
              else resolve({ id });
            } else {
              reject(new Error(json.error?.message || "Image upload failed."));
            }
          } catch {
            reject(new Error("Image upload failed."));
          }
        };
        xhr.onerror = () => reject(new Error("Network error while uploading image."));
        const form = new FormData();
        form.append("file", file);
        form.append("purpose", "creator_hub_group_media");
        xhr.send(form);
      });
      setUploadPct(100);
      setAvatarFileId(uploaded.id);
      setAvatarPreview(URL.createObjectURL(file));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (name.trim().length < 3) {
      setFormError("Group name must be at least 3 characters.");
      return;
    }
    if (description.trim().length < 10) {
      setFormError("Description must be at least 10 characters.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "edit" && initialData) {
        await api(`/api/creator-hub/groups/${initialData.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim(),
            category,
            privacy,
            guidelines: guidelines.trim() || null,
            ...(avatarFileId !== undefined ? { avatarFileId } : {}),
          }),
        });
        push("Group details updated.", "ok");
      } else {
        await api("/api/creator-hub/groups", {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim(),
            category,
            privacy,
            guidelines: guidelines.trim() || null,
            avatarFileId: avatarFileId ?? null,
            inviteUserIds:
              selectedInvitees.length > 0 ? selectedInvitees.map((m) => m.userId) : undefined,
          }),
        });
        push("Community group created!", "ok");
      }
      onSaved();
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save community group.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-[#0F172A]/60 p-0 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={mode === "edit" ? "Edit Community Group" : "Create Community Group"}
    >
      <div className="flex h-dvh w-full flex-col overflow-hidden bg-white sm:h-auto sm:max-h-[90vh] sm:max-w-[580px] sm:rounded-2xl sm:border sm:border-[#E2E8F0] shadow-2xl">
        {/* Sticky Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4 shrink-0 bg-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#F43F5E] border border-[#FECDD3]">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                {mode === "edit" ? "Edit Group Details" : "Create Community Group"}
              </h2>
              <p className="text-[11px] text-[#64748B]">
                {mode === "edit"
                  ? "Update your community identity, guidelines, and privacy."
                  : "Start a safe, supportive space for members to connect."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close group modal"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 min-h-0 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {formError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-xs font-medium text-[#BE123C]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-[#E11D48]" />
                <span>{formError}</span>
              </div>
            )}

            {/* Group Identity + Circular Image */}
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-[#FECDD3] bg-[#FFF1F2] flex items-center justify-center">
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="Group avatar preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Users className="h-7 w-7 text-[#F43F5E]" />
                  )}
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#0F172A]">Group Profile Image (Optional)</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => imageInputRef.current?.click()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
                    >
                      <Camera className="h-3.5 w-3.5 text-[#F43F5E]" />
                      {uploadingImage
                        ? `Uploading ${uploadPct}%`
                        : avatarPreview
                          ? "Replace Image"
                          : "Upload Image"}
                    </button>
                    {avatarPreview && (
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarPreview(null);
                          setAvatarFileId(null);
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2.5 text-xs font-semibold text-[#E11D48] hover:bg-[#FFE4E6] transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => void handleImageUpload(e.target.files?.[0] || null)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label htmlFor="group-name-input" className="text-xs font-semibold text-[#0F172A]">
                    Group Name *
                  </label>
                  <input
                    id="group-name-input"
                    type="text"
                    required
                    minLength={3}
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Bangalore Women Safety Network"
                    className="mt-1 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="group-desc-input" className="text-xs font-semibold text-[#0F172A]">
                    Description *
                  </label>
                  <textarea
                    id="group-desc-input"
                    required
                    minLength={10}
                    maxLength={1000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the purpose and topics of this community..."
                    rows={3}
                    className="mt-1 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="group-cat-select" className="text-xs font-semibold text-[#0F172A]">
                    Category *
                  </label>
                  <select
                    id="group-cat-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1 text-xs font-medium"
                  >
                    {COMMUNITY_GROUP_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Privacy Selection */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-[#0F172A]">Privacy &amp; Access</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {PRIVACY_OPTIONS.map((opt) => {
                  const Icon = opt.Icon;
                  const active = privacy === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPrivacy(opt.value)}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition ${
                        active
                          ? "border-[#F43F5E] bg-[#FFF1F2]/70 ring-1 ring-[#F43F5E]"
                          : "border-[#E2E8F0] bg-white hover:border-[#FECDD3]"
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <Icon className={`h-3.5 w-3.5 ${active ? "text-[#E11D48]" : "text-[#64748B]"}`} />
                        <span className={`text-xs font-bold ${active ? "text-[#E11D48]" : "text-[#0F172A]"}`}>
                          {opt.label}
                        </span>
                      </div>
                      <p className="text-[11px] leading-snug text-[#64748B]">{opt.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Guidelines */}
            <div>
              <label htmlFor="group-guidelines-input" className="text-xs font-semibold text-[#0F172A]">
                Community Guidelines (Optional)
              </label>
              <textarea
                id="group-guidelines-input"
                value={guidelines}
                onChange={(e) => setGuidelines(e.target.value)}
                placeholder="Respectful dialogue, no spam, protect member privacy..."
                rows={2}
                maxLength={1500}
                className="mt-1 text-xs"
              />
            </div>

            {/* Invite Members (Create Mode) */}
            {mode === "create" && (
              <div className="space-y-2">
                <label htmlFor="group-invite-search" className="text-xs font-semibold text-[#0F172A]">
                  Invite Members (Optional)
                </label>
                {selectedInvitees.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedInvitees.map((m) => (
                      <span
                        key={m.userId}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#FECDD3] bg-[#FFF1F2] py-1 pl-1.5 pr-2 text-xs font-semibold text-[#E11D48]"
                      >
                        <CreatorAvatar src={m.avatarUrl} name={m.displayName} size="xs" />
                        <span>{m.displayName}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${m.displayName}`}
                          onClick={() =>
                            setSelectedInvitees((prev) => prev.filter((x) => x.userId !== m.userId))
                          }
                          className="rounded-full p-0.5 hover:bg-[#FFE4E6]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    id="group-invite-search"
                    type="search"
                    value={inviteQuery}
                    onChange={(e) => setInviteQuery(e.target.value)}
                    placeholder="Search members by name or @username..."
                    className="has-left-icon text-xs"
                  />
                </div>
                {inviteQuery.trim().length >= 2 && (
                  <div className="max-h-36 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1.5 space-y-1">
                    {searchingInvitees ? (
                      <p className="px-2 py-1.5 text-[11px] text-[#64748B]">Searching members...</p>
                    ) : inviteCandidates.length === 0 ? (
                      <p className="px-2 py-1.5 text-[11px] text-[#64748B]">No eligible members found.</p>
                    ) : (
                      inviteCandidates.slice(0, 6).map((m) => (
                        <button
                          key={m.userId}
                          type="button"
                          onClick={() => {
                            setSelectedInvitees((prev) => [...prev, m]);
                            setInviteQuery("");
                            setInviteCandidates([]);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg bg-white px-2.5 py-1.5 text-left hover:bg-[#FFF1F2] transition"
                        >
                          <CreatorAvatar src={m.avatarUrl} name={m.displayName} size="xs" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-[#0F172A]">
                              {m.displayName}
                            </p>
                            <p className="truncate text-[10px] text-[#64748B]">@{m.username}</p>
                          </div>
                          <span className="text-[11px] font-semibold text-[#E11D48]">+ Invite</span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sticky Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9] transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingImage}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50 transition shadow-xs"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {mode === "edit" ? "Save Changes" : "Create Group"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
