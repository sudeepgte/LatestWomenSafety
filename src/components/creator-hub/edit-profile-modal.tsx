"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, Loader2, Search, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { inferPortalFromPathname } from "@/lib/portal-auth";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar } from "./avatar";
import { ConfirmDialog } from "./confirm-dialog";
import { EmojiPicker, insertAtCursor } from "./emoji-picker";

const BIO_LIMIT = 400;
const AVATAR_MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const CROP_VIEW = 260;

const INTEREST_PRESETS = [
  "Women Empowerment",
  "Community Support",
  "Health & Wellness",
  "Fitness",
  "Entrepreneurship",
  "Career Growth",
  "Self-Defense",
  "Personal Development",
  "Safety Awareness",
  "Motivation",
  "Education",
  "Lifestyle",
];

type ProfileFields = {
  username: string;
  displayName: string;
  bio: string | null;
  interests: string[];
  avatarUrl: string | null;
};

function sameInterests(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  return a.every((item, index) => item.toLowerCase() === b[index]?.toLowerCase());
}

function uploadAvatar(file: File, onProgress: (value: number) => void) {
  return new Promise<{ id: string; url: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/creator-hub/upload");
    xhr.setRequestHeader("x-fdf-requested-with", "fdf");
    const portal = inferPortalFromPathname(window.location.pathname);
    if (portal) xhr.setRequestHeader("x-fdf-portal", portal);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.max(8, Math.round((event.loaded / event.total) * 100)));
    };
    xhr.onerror = () => reject(new Error("Profile photo upload failed."));
    xhr.onload = () => {
      let body: { success?: boolean; error?: string; data?: { id: string; url: string } } | null = null;
      try {
        body = JSON.parse(xhr.responseText) as { success?: boolean; error?: string; data?: { id: string; url: string } };
      } catch {
        body = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && body?.success && body.data?.id) {
        onProgress(100);
        resolve(body.data);
        return;
      }
      reject(new Error(body?.error || "Profile photo upload failed."));
    };
    const form = new FormData();
    form.append("file", file, file.name || "profile-photo.jpg");
    form.append("purpose", "creator_hub_avatar");
    xhr.send(form);
  });
}

function SquareCropper({
  file,
  onCancel,
  onUse,
}: {
  file: File;
  onCancel: () => void;
  onUse: (blob: Blob) => void;
}) {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const fit = natural.w > 0 && natural.h > 0 ? Math.max(CROP_VIEW / natural.w, CROP_VIEW / natural.h) : 1;
  const drawW = natural.w * fit * zoom;
  const drawH = natural.h * fit * zoom;

  const clamp = (next: { x: number; y: number }, width = drawW, height = drawH) => ({
    x: Math.min(0, Math.max(CROP_VIEW - width, next.x)),
    y: Math.min(0, Math.max(CROP_VIEW - height, next.y)),
  });

  useEffect(() => {
    if (!natural.w) return;
    setOffset((prev) => clamp(prev));
    // Re-clamp when the zoomed image size changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, natural.w, natural.h]);

  const apply = async () => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 512, 512);
    const scale = drawW / img.naturalWidth;
    ctx.drawImage(img, -offset.x / scale, -offset.y / scale, CROP_VIEW / scale, CROP_VIEW / scale, 0, 0, 512, 512);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) return;
    onUse(blob);
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
      <p className="text-sm font-semibold text-[#0F172A]">Adjust photo</p>
      <p className="text-xs text-[#64748B]">Drag to reposition. The circle shows how it will appear on your profile.</p>
      <div className="flex justify-center">
        <div
          className="relative h-[260px] w-[260px] touch-none overflow-hidden rounded-full bg-white ring-2 ring-[#FECDD3]"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            setOffset(
              clamp({
                x: drag.current.ox + event.clientX - drag.current.x,
                y: drag.current.oy + event.clientY - drag.current.y,
              }),
            );
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt="Crop preview"
            draggable={false}
            onLoad={(event) => {
              const img = event.currentTarget;
              const w = img.naturalWidth;
              const h = img.naturalHeight;
              const nextFit = Math.max(CROP_VIEW / w, CROP_VIEW / h);
              setNatural({ w, h });
              setOffset({ x: (CROP_VIEW - w * nextFit) / 2, y: (CROP_VIEW - h * nextFit) / 2 });
            }}
            className="absolute left-0 top-0 max-w-none select-none"
            style={{ width: drawW || undefined, height: drawH || undefined, transform: `translate(${offset.x}px, ${offset.y}px)` }}
          />
        </div>
      </div>
      <label className="block text-xs font-semibold text-[#334155]">
        Zoom
        <input
          type="range"
          min={1}
          max={2.4}
          step={0.02}
          value={zoom}
          onChange={(event) => setZoom(Number(event.target.value))}
          className="mt-1 w-full accent-[#F43F5E]"
        />
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="h-11 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#334155]">
          Cancel
        </button>
        <button type="button" onClick={() => void apply()} className="h-11 rounded-xl bg-[#F43F5E] px-4 text-sm font-semibold text-white hover:bg-[#E11D48]">
          Use Photo
        </button>
      </div>
    </div>
  );
}

export function EditProfileModal({
  open,
  profile,
  onClose,
  onSaved,
}: {
  open: boolean;
  profile: ProfileFields;
  onClose: () => void;
  onSaved: (result: { username: string }) => void;
}) {
  const push = useToasts((s) => s.push);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const bioRef = useRef<HTMLTextAreaElement | null>(null);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio || "");
  const [interests, setInterests] = useState<string[]>(profile.interests);
  const [interestQuery, setInterestQuery] = useState("");
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [viewingPhoto, setViewingPhoto] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [formError, setFormError] = useState("");
  const [usernameNote, setUsernameNote] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setDisplayName(profile.displayName);
    setUsername(profile.username);
    setBio(profile.bio || "");
    setInterests(profile.interests);
    setInterestQuery("");
    setPhotoBlob(null);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    setRemovePhoto(false);
    setCropFile(null);
    setMenuOpen(false);
    setViewingPhoto(false);
    setFormError("");
    setUsernameNote(null);
    setProgress(0);
  }, [open, profile]);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const normalizedUsername = username.trim().toLowerCase();
  const usernameValid = /^[a-z0-9_.-]{3,30}$/.test(normalizedUsername);
  const dirty =
    displayName.trim() !== profile.displayName ||
    normalizedUsername !== profile.username ||
    (bio.trim() || "") !== (profile.bio || "") ||
    !sameInterests(interests, profile.interests) ||
    Boolean(photoBlob) ||
    removePhoto;

  useEffect(() => {
    if (!open || !usernameValid || normalizedUsername === profile.username) {
      setUsernameNote(null);
      return;
    }
    const handle = window.setTimeout(() => {
      void api<{ available: boolean; reason?: string }>(
        `/api/creator-hub/profiles/username-available?username=${encodeURIComponent(normalizedUsername)}`,
      )
        .then((res) => {
          setUsernameNote(
            res.available
              ? { ok: true, text: "Username is available." }
              : { ok: false, text: res.reason || "This username is already taken." },
          );
        })
        .catch(() => setUsernameNote(null));
    }, 350);
    return () => window.clearTimeout(handle);
  }, [normalizedUsername, open, profile.username, usernameValid]);

  if (!open) return null;

  const shownAvatar = previewUrl || (removePhoto ? null : profile.avatarUrl);
  const suggestions = Array.from(new Set([...profile.interests, ...INTEREST_PRESETS])).filter((item) => {
    const q = interestQuery.trim().toLowerCase();
    return !q || item.toLowerCase().includes(q);
  });

  const requestClose = () => {
    if (saving) return;
    if (dirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  };

  const addInterest = (value: string) => {
    const next = value.trim().slice(0, 40);
    if (!next) return;
    if (interests.some((item) => item.toLowerCase() === next.toLowerCase())) return;
    if (interests.length >= 12) {
      push("You can add up to 12 interests.", "err");
      return;
    }
    setInterests((current) => [...current, next]);
    setInterestQuery("");
  };

  const onPickFile = (file: File | undefined) => {
    setMenuOpen(false);
    if (!file) return;
    const type = file.type.toLowerCase();
    if (!ALLOWED_TYPES.has(type)) {
      push("Profile photo must be a JPG, PNG, or WEBP image.", "err");
      return;
    }
    if (file.size <= 0 || file.size > AVATAR_MAX_BYTES) {
      push("Profile photo must be 10 MB or smaller.", "err");
      return;
    }
    setCropFile(file);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || !dirty) return;
    setFormError("");
    if (displayName.trim().length < 2) {
      setFormError("Display name must be at least 2 characters.");
      return;
    }
    if (!usernameValid) {
      setFormError("Username must be 3–30 characters and use lowercase letters, numbers, dots, underscores, or hyphens.");
      return;
    }
    if (usernameNote && !usernameNote.ok) {
      setFormError(usernameNote.text);
      return;
    }
    setSaving(true);
    setProgress(photoBlob ? 8 : 30);
    try {
      let avatarFileId: string | null | undefined;
      if (photoBlob) {
        const file = new File([photoBlob], "profile-photo.jpg", { type: "image/jpeg" });
        const uploaded = await uploadAvatar(file, setProgress);
        avatarFileId = uploaded.id;
      } else if (removePhoto) {
        avatarFileId = null;
      }
      setProgress(92);
      const updated = await api<{ username: string }>("/api/creator-hub/profiles/me", {
        method: "PATCH",
        body: JSON.stringify({
          username: normalizedUsername,
          displayName: displayName.trim(),
          bio: bio.trim() || null,
          interests,
          ...(avatarFileId !== undefined ? { avatarFileId } : {}),
        }),
      });
      setProgress(100);
      push("Profile updated.");
      onSaved(updated);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-[#0F172A]/60 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Edit Profile">
      <div className="flex h-[100dvh] w-full flex-col bg-white sm:h-auto sm:max-h-[min(92vh,860px)] sm:max-w-[580px] sm:rounded-2xl sm:border sm:border-[#E2E8F0] sm:shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">Edit Profile</h2>
            <p className="text-xs text-[#64748B]">Make your profile reflect who you are.</p>
          </div>
          <button type="button" onClick={requestClose} aria-label="Close edit profile" className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#64748B] transition hover:bg-[#F8FAFC]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(event) => void save(event)} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
            <div className="flex items-center gap-4">
              <CreatorAvatar src={shownAvatar} name={displayName || profile.displayName} size="edit" className="!h-20 !w-20" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#0F172A]">{displayName || profile.displayName}</p>
                <p className="truncate text-xs text-[#64748B]">@{normalizedUsername || profile.username}</p>
                <div className="relative mt-2">
                  <button
                    type="button"
                    onClick={() => setMenuOpen((value) => !value)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-3 text-xs font-semibold text-white transition hover:bg-[#E11D48]"
                  >
                    <Camera className="h-3.5 w-3.5" /> Change Photo
                  </button>
                  {menuOpen && (
                    <div className="absolute left-0 top-full z-20 mt-1 w-52 rounded-xl border border-[#E2E8F0] bg-white p-1.5 text-sm shadow-lg">
                      <button type="button" onClick={() => fileRef.current?.click()} className="flex h-11 w-full items-center rounded-lg px-3 text-left font-medium text-[#0F172A] hover:bg-[#FFF1F2]">
                        Upload New Photo
                      </button>
                      <button
                        type="button"
                        disabled={!shownAvatar}
                        onClick={() => {
                          setMenuOpen(false);
                          setViewingPhoto(true);
                        }}
                        className="flex h-11 w-full items-center rounded-lg px-3 text-left font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-40"
                      >
                        View Current Photo
                      </button>
                      <button
                        type="button"
                        disabled={!shownAvatar}
                        onClick={() => {
                          setMenuOpen(false);
                          setConfirmRemove(true);
                        }}
                        className="flex h-11 w-full items-center rounded-lg px-3 text-left font-medium text-red-600 hover:bg-red-50 disabled:opacity-40"
                      >
                        Remove Current Photo
                      </button>
                      <button type="button" onClick={() => setMenuOpen(false)} className="flex h-11 w-full items-center rounded-lg px-3 text-left font-medium text-[#64748B] hover:bg-[#F8FAFC]">
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(event) => {
                onPickFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />

            {cropFile && (
              <SquareCropper
                file={cropFile}
                onCancel={() => setCropFile(null)}
                onUse={(blob) => {
                  const nextUrl = URL.createObjectURL(blob);
                  setPreviewUrl((current) => {
                    if (current) URL.revokeObjectURL(current);
                    return nextUrl;
                  });
                  setPhotoBlob(blob);
                  setRemovePhoto(false);
                  setCropFile(null);
                }}
              />
            )}

            {saving && photoBlob && (
              <div className="h-1.5 overflow-hidden rounded-full bg-[#FFE4E6]">
                <div className="h-full bg-[#F43F5E] transition-all duration-200 motion-reduce:transition-none" style={{ width: `${progress}%` }} />
              </div>
            )}

            <label className="block">
              <span className="text-xs font-semibold text-[#0F172A]">Display Name</span>
              <span className="mt-0.5 block text-[11px] text-[#64748B]">The name people see on your Creator Hub profile.</span>
              <input
                value={displayName}
                maxLength={80}
                onChange={(event) => setDisplayName(event.target.value)}
                className="mt-1 min-h-11 w-full text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-[#0F172A]">Username</span>
              <span className="mt-0.5 block text-[11px] text-[#64748B]">Letters, numbers, dots, underscores, and hyphens. 3–30 characters.</span>
              <div className="relative mt-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#64748B]">@</span>
                <input
                  value={username}
                  maxLength={30}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  onChange={(event) => setUsername(event.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, ""))}
                  className="min-h-11 w-full !pl-7 text-sm"
                />
              </div>
              {normalizedUsername && !usernameValid && (
                <p className="mt-1 text-xs font-medium text-[#E11D48]">Use 3–30 lowercase letters, numbers, dots, underscores, or hyphens.</p>
              )}
              {usernameNote && (
                <p className={`mt-1 text-xs font-medium ${usernameNote.ok ? "text-emerald-600" : "text-[#E11D48]"}`}>{usernameNote.text}</p>
              )}
            </label>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="creator-bio" className="text-xs font-semibold text-[#0F172A]">Bio</label>
                <span className="text-[11px] text-[#94A3B8]">{bio.length}/{BIO_LIMIT}</span>
              </div>
              <textarea
                id="creator-bio"
                ref={bioRef}
                value={bio}
                maxLength={BIO_LIMIT}
                rows={4}
                placeholder="Tell the community a little about yourself..."
                onChange={(event) => setBio(event.target.value.slice(0, BIO_LIMIT))}
                className="mt-1 max-h-36 w-full resize-none text-sm"
              />
              <EmojiPicker onSelect={(emoji) => insertAtCursor(bioRef.current, bio, emoji, (next) => setBio(next.slice(0, BIO_LIMIT)))} />
            </div>

            <div>
              <p className="text-xs font-semibold text-[#0F172A]">Interests</p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">Choose what you want the community to know about you.</p>
              {interests.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {interests.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setInterests((current) => current.filter((entry) => entry !== item))}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-[#F43F5E] px-2.5 text-xs font-semibold text-white transition duration-200 motion-reduce:transition-none"
                    >
                      {item}
                      <X className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              )}
              <div className="relative mt-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  value={interestQuery}
                  maxLength={40}
                  onChange={(event) => setInterestQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addInterest(interestQuery);
                    }
                  }}
                  placeholder="Search or add an interest"
                  className="has-left-icon min-h-11 w-full text-sm"
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {suggestions.map((item) => {
                  const selected = interests.some((entry) => entry.toLowerCase() === item.toLowerCase());
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => (selected ? setInterests((current) => current.filter((entry) => entry.toLowerCase() !== item.toLowerCase())) : addInterest(item))}
                      className={`inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition duration-200 motion-reduce:transition-none ${
                        selected
                          ? "border-[#F43F5E] bg-[#FFF1F2] text-[#E11D48]"
                          : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#FECDD3]"
                      }`}
                    >
                      {selected && <Check className="h-3 w-3" />}
                      {item}
                    </button>
                  );
                })}
                {interestQuery.trim() &&
                  !suggestions.some((item) => item.toLowerCase() === interestQuery.trim().toLowerCase()) && (
                    <button
                      type="button"
                      onClick={() => addInterest(interestQuery)}
                      className="inline-flex h-8 items-center rounded-full border border-dashed border-[#FECDD3] px-2.5 text-xs font-semibold text-[#E11D48]"
                    >
                      Add “{interestQuery.trim().slice(0, 40)}”
                    </button>
                  )}
              </div>
            </div>

            {formError && <p className="text-xs font-medium text-[#E11D48]">{formError}</p>}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:rounded-b-2xl sm:px-5">
            <button type="button" onClick={requestClose} className="h-11 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#334155] hover:bg-[#F8FAFC]">
              Cancel
            </button>
            <button
              type="submit"
              disabled={!dirty || saving}
              className="inline-flex h-11 min-w-[132px] items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-4 text-sm font-semibold text-white transition hover:bg-[#E11D48] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>

      {viewingPhoto && shownAvatar && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0F172A]/80 p-6" onClick={() => setViewingPhoto(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shownAvatar} alt={displayName} className="max-h-[70vh] max-w-full rounded-full object-cover" />
        </div>
      )}

      <ConfirmDialog
        open={confirmRemove}
        title="Remove profile photo?"
        description="Your profile will show your initials until you upload a new photo."
        confirmLabel="Remove Photo"
        destructive
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          setPhotoBlob(null);
          setPreviewUrl((current) => {
            if (current) URL.revokeObjectURL(current);
            return null;
          });
          setRemovePhoto(true);
        }}
      />
      <ConfirmDialog
        open={confirmDiscard}
        title="Discard changes?"
        description="Your unsaved profile edits will be lost."
        confirmLabel="Discard"
        destructive
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          onClose();
        }}
      />
    </div>
  );
}
