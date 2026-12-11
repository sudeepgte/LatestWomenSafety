"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Clapperboard,
  ImagePlus,
  Loader2,
  Send,
  UploadCloud,
  Video,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CREATOR_HUB_CATEGORIES } from "@/validations/creator-hub";
import { CreatorAvatar } from "./avatar";
import { EmojiPicker, insertAtCursor } from "./emoji-picker";
import type { CreatorPost } from "./types";

type UploadedAttachment = {
  fileId: string;
  url: string;
  fileName: string;
  mediaType: "IMAGE" | "VIDEO";
};

function uploadWithProgress(
  file: File,
  purpose: string,
  onProgress: (pct: number) => void,
): Promise<{ id: string; url: string; fileName: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/creator-hub/upload");
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(json.data ?? json);
        } else {
          reject(new Error(json.error?.message || "Upload failed."));
        }
      } catch {
        reject(new Error("Upload failed."));
      }
    };
    xhr.onerror = () => reject(new Error("Network error during upload."));
    const form = new FormData();
    form.append("file", file);
    form.append("purpose", purpose);
    xhr.send(form);
  });
}

export function PostComposer({
  groupId,
  defaultMode = "POST",
  hideInlineBar = false,
  myAvatarUrl,
  myDisplayName,
  myUsername,
  onCreated,
  onAddStoryClick,
  externalOpenMode,
  onExternalOpenHandled,
  editingPost,
  onEditingHandled,
}: {
  groupId?: string | null;
  defaultMode?: "POST" | "REEL";
  hideInlineBar?: boolean;
  myAvatarUrl?: string | null;
  myDisplayName?: string | null;
  myUsername?: string | null;
  onCreated?: (post: CreatorPost) => void;
  onAddStoryClick?: () => void;
  externalOpenMode?: "POST" | "REEL" | null;
  onExternalOpenHandled?: () => void;
  editingPost?: CreatorPost | null;
  onEditingHandled?: () => void;
}) {
  const push = useToasts((s) => s.push);
  const [modalOpen, setModalOpen] = useState(false);
  const [mode, setMode] = useState<"POST" | "REEL">(defaultMode);
  const [caption, setCaption] = useState("");
  const [category, setCategory] = useState<string>(CREATOR_HUB_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState("");
  const [hashtagsRaw, setHashtagsRaw] = useState("");
  const [audience, setAudience] = useState<"FOLLOWERS" | "COMMUNITY" | "ONLY_ME" | "GROUP">(
    groupId ? "GROUP" : "FOLLOWERS",
  );
  const [commentsDisabled, setCommentsDisabled] = useState(false);
  const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [thumbnailFileId, setThumbnailFileId] = useState<string | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingStatus, setEditingStatus] = useState<string | null>(null);
  const captionRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!editingPost) return;
    const known = (CREATOR_HUB_CATEGORIES as readonly string[]).includes(editingPost.category);
    setEditingId(editingPost.id);
    setEditingStatus(editingPost.status);
    setMode(editingPost.kind === "REEL" ? "REEL" : "POST");
    setCaption(editingPost.caption || "");
    setCategory(known ? editingPost.category : "__CUSTOM__");
    setCustomCategory(known ? "" : editingPost.category);
    setHashtagsRaw((editingPost.hashtags || []).map((tag) => `#${tag.replace(/^#/, "")}`).join(" "));
    if (["FOLLOWERS", "COMMUNITY", "ONLY_ME", "GROUP"].includes(editingPost.audience)) {
      setAudience(editingPost.audience as "FOLLOWERS" | "COMMUNITY" | "ONLY_ME" | "GROUP");
    }
    setCommentsDisabled(Boolean(editingPost.commentsDisabled));
    setAttachments(
      (editingPost.media || []).map((item) => ({
        fileId: item.fileId,
        url: item.url,
        fileName: "Saved media",
        mediaType: item.mediaType === "VIDEO" ? "VIDEO" : "IMAGE",
      })),
    );
    setPreviewIdx(0);
    const thumb = editingPost.media.find((item) => item.thumbnailUrl);
    setThumbnailPreview(thumb?.thumbnailUrl ?? null);
    setThumbnailFileId(null);
    setValidationError(null);
    setModalOpen(true);
    onEditingHandled?.();
  }, [editingPost, onEditingHandled]);

  useEffect(() => {
    if (externalOpenMode) {
      setEditingId(null);
      setEditingStatus(null);
      setCaption("");
      setHashtagsRaw("");
      setAttachments([]);
      setMode(externalOpenMode);
      setValidationError(null);
      setModalOpen(true);
      onExternalOpenHandled?.();
    }
  }, [externalOpenMode, onExternalOpenHandled]);

  useEffect(() => {
    if (!modalOpen || groupId || editingId) return;
    api<{
      defaultPostAudience?: "FOLLOWERS" | "COMMUNITY" | "ONLY_ME";
      defaultReelAudience?: "FOLLOWERS" | "COMMUNITY" | "ONLY_ME";
    }>("/api/creator-hub/privacy")
      .then((priv) => {
        const next = mode === "REEL" ? priv.defaultReelAudience : priv.defaultPostAudience;
        if (next && ["FOLLOWERS", "COMMUNITY", "ONLY_ME"].includes(next)) {
          setAudience(next);
        }
      })
      .catch(() => {});
  }, [modalOpen, mode, groupId, editingId]);

  useEffect(() => {
    const onGlobalOpen = () => {
      setMode(defaultMode);
      setValidationError(null);
      setModalOpen(true);
    };
    window.addEventListener("fdf:creator-hub-open-create", onGlobalOpen);
    return () => window.removeEventListener("fdf:creator-hub-open-create", onGlobalOpen);
  }, [defaultMode]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setValidationError(null);
    for (const file of Array.from(files)) {
      const isVideo = file.type.startsWith("video/");
      const isImage = file.type.startsWith("image/");
      if (!isVideo && !isImage) {
        const msg = "Only JPG, PNG, WEBP images or MP4/MOV/WEBM videos are supported.";
        setValidationError(msg);
        push(msg, "err");
        continue;
      }
      if (mode === "REEL" && !isVideo) {
        const msg = "Reels require a vertical video file (MP4, MOV, or WEBM).";
        setValidationError(msg);
        push(msg, "err");
        continue;
      }
      try {
        setUploadPct(5);
        const res = await uploadWithProgress(
          file,
          isVideo ? "creator_hub_video" : "creator_hub_image",
          (pct) => setUploadPct(pct),
        );
        setAttachments((prev) => {
          const next = [
            ...prev,
            {
              fileId: res.id,
              url: res.url,
              fileName: res.fileName,
              mediaType: (isVideo ? "VIDEO" : "IMAGE") as "IMAGE" | "VIDEO",
            },
          ];
          setPreviewIdx(next.length - 1);
          return next;
        });
      } catch (err) {
        push(err instanceof Error ? err.message : "Upload failed.", "err");
      } finally {
        setUploadPct(null);
      }
    }
  };

  const handleThumbnailUpload = async (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      push("Thumbnail must be a JPG, PNG, or WEBP image.", "err");
      return;
    }
    try {
      setUploadPct(10);
      const res = await uploadWithProgress(file, "creator_hub_image", (pct) => setUploadPct(pct));
      setThumbnailFileId(res.id);
      setThumbnailPreview(res.url);
      push("Reel thumbnail uploaded.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Thumbnail upload failed.", "err");
    } finally {
      setUploadPct(null);
    }
  };

  const submitPost = async (status: "PUBLISHED" | "DRAFT") => {
    if (submitting) return;
    setValidationError(null);

    if (!caption.trim() && attachments.length === 0) {
      const msg = "Add a caption or media before publishing.";
      setValidationError(msg);
      push(msg, "err");
      return;
    }
    if (mode === "REEL" && !attachments.some((a) => a.mediaType === "VIDEO")) {
      const msg = "Please upload a video for your reel.";
      setValidationError(msg);
      push(msg, "err");
      return;
    }

    const resolvedCategory = category === "__CUSTOM__" ? customCategory.trim() : category;
    if (category === "__CUSTOM__") {
      if (resolvedCategory.length < 2 || resolvedCategory.length > 60) {
        const msg = "Custom category must be between 2 and 60 characters.";
        setValidationError(msg);
        push(msg, "err");
        return;
      }
    }

    setSubmitting(true);
    try {
      const hashtags = hashtagsRaw
        .split(/[\s,]+/)
        .map((t) => t.replace(/^#/, "").trim())
        .filter(Boolean);

      const mentionMatches = Array.from(caption.matchAll(/@([a-z0-9_.-]{3,30})/gi)).map((m) =>
        m[1].toLowerCase(),
      );

      let kind: "TEXT" | "IMAGE" | "MULTI_IMAGE" | "VIDEO" | "REEL" | "GROUP_POST" = "TEXT";
      if (mode === "REEL") kind = "REEL";
      else if (groupId) kind = "GROUP_POST";
      else if (attachments.some((a) => a.mediaType === "VIDEO")) kind = "VIDEO";
      else if (attachments.length > 1) kind = "MULTI_IMAGE";
      else if (attachments.length === 1) kind = "IMAGE";

      const media = attachments.map((a) => ({
        fileId: a.fileId,
        mediaType: a.mediaType,
        thumbnailFileId: a.mediaType === "VIDEO" ? thumbnailFileId : null,
      }));
      const created = editingId
        ? await api<CreatorPost>(`/api/creator-hub/posts/${editingId}`, {
            method: "PATCH",
            body: JSON.stringify({
              caption: caption.trim(),
              category: resolvedCategory,
              hashtags,
              mentions: Array.from(new Set(mentionMatches)),
              audience: groupId ? "GROUP" : audience,
              status: editingStatus === "PUBLISHED" && status === "DRAFT" ? "PUBLISHED" : status,
              commentsDisabled,
              media,
            }),
          })
        : await api<CreatorPost>("/api/creator-hub/posts", {
            method: "POST",
            body: JSON.stringify({
              kind,
              caption: caption.trim(),
              category: resolvedCategory,
              hashtags,
              mentions: Array.from(new Set(mentionMatches)),
              audience: groupId ? "GROUP" : audience,
              status,
              groupId: groupId || null,
              commentsDisabled,
              media,
            }),
          });

      push(
        editingId
          ? status === "DRAFT"
            ? "Draft updated."
            : "Content updated."
          : status === "DRAFT"
            ? "Saved to your drafts."
            : mode === "REEL"
              ? "Reel published!"
              : "Post published!",
      );
      setEditingId(null);
      setEditingStatus(null);
      setCaption("");
      setCustomCategory("");
      setHashtagsRaw("");
      setAttachments([]);
      setPreviewIdx(0);
      setThumbnailFileId(null);
      setThumbnailPreview(null);
      setCommentsDisabled(false);
      setModalOpen(false);
      onCreated?.(created);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to publish content.";
      setValidationError(msg);
      push(msg, "err");
    } finally {
      setSubmitting(false);
    }
  };

  const activeAttachment = attachments[previewIdx] ?? attachments[0] ?? null;

  return (
    <>
      {/* Premium Compact Community Composer */}
      {!hideInlineBar && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3.5 shadow-2xs space-y-3">
        <div className="flex items-center gap-3">
          <CreatorAvatar src={myAvatarUrl} name={myDisplayName || "Member"} size="md" />
          <button
            type="button"
            onClick={() => {
              setMode("POST");
              setValidationError(null);
              setModalOpen(true);
            }}
            className="flex h-11 flex-1 items-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-left text-xs sm:text-sm text-[#64748B] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]/40"
          >
            What would you like to share today?
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMode("POST");
                setValidationError(null);
                setModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[#334155] transition hover:bg-[#FFF1F2] hover:text-[#E11D48]"
            >
              <ImagePlus className="h-4 w-4 shrink-0 text-[#F43F5E]" />
              <span>Photo / Post</span>
            </button>

            {!groupId && (
              <button
                type="button"
                onClick={() => {
                  setMode("REEL");
                  setValidationError(null);
                  setModalOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[#334155] transition hover:bg-[#FFF1F2] hover:text-[#BE123C]"
              >
                <Clapperboard className="h-4 w-4 shrink-0 text-[#BE123C]" />
                <span>Reel</span>
              </button>
            )}

            {onAddStoryClick ? (
              <button
                type="button"
                onClick={onAddStoryClick}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[#334155] transition hover:bg-[#FFF1F2] hover:text-[#E11D48]"
              >
                <span className="grid h-5 w-5 place-items-center rounded-full bg-gradient-to-tr from-[#F43F5E] to-[#BE123C] p-[1.5px]">
                  <span className="grid h-full w-full place-items-center rounded-full bg-white">
                    <CircleDot className="h-3 w-3 text-[#F43F5E]" />
                  </span>
                </span>
                <span>Story</span>
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => {
              setMode("POST");
              setValidationError(null);
              setModalOpen(true);
            }}
            className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white shadow-2xs hover:bg-[#E11D48] active:scale-[0.98] transition"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Create Post</span>
          </button>
        </div>
      </div>
      )}

      {/* Split-Layout Create Post / Create Reel Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 !mt-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/60 p-0 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? (mode === "REEL" ? "Edit Reel" : "Edit Content") : mode === "REEL" ? "Create Reel" : "Create Post"}
        >
          <div className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-4xl rounded-none sm:rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Top Bar */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3 shrink-0">
              <div className="flex items-center gap-1 rounded-xl bg-[#F8FAFC] p-1 border border-[#E2E8F0]">
                <button
                  type="button"
                  disabled={Boolean(editingId)}
                  onClick={() => {
                    setMode("POST");
                    setValidationError(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    mode === "POST"
                      ? "bg-white text-[#E11D48] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  Create Post
                </button>
                {!groupId && (
                  <button
                    type="button"
                    disabled={Boolean(editingId)}
                    onClick={() => {
                      setMode("REEL");
                      setValidationError(null);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      mode === "REEL"
                        ? "bg-white text-[#E11D48] shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    Create Reel
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close composer"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Split Body */}
            <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-[1.1fr_1fr] divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]">
              {/* Left Section: Drag-and-Drop Media & Preview */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  void handleFiles(e.dataTransfer.files);
                }}
                className={`flex flex-col justify-between p-4 sm:p-5 bg-[#F8FAFC] transition ${
                  dragging ? "bg-[#FFF1F2]/70" : ""
                }`}
              >
                {activeAttachment ? (
                  <div className="flex flex-1 flex-col gap-3">
                    <div
                      className={`relative flex-1 min-h-[240px] max-h-[420px] flex items-center justify-center overflow-hidden rounded-xl bg-[#0F172A] ${
                        mode === "REEL" ? "aspect-[9/16] mx-auto max-w-[240px]" : "w-full"
                      }`}
                    >
                      {activeAttachment.mediaType === "VIDEO" ? (
                        <video
                          src={activeAttachment.url}
                          poster={thumbnailPreview || undefined}
                          controls
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <img
                          src={activeAttachment.url}
                          alt={activeAttachment.fileName}
                          className="h-full w-full object-contain"
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setAttachments((prev) => {
                            const next = prev.filter((_, i) => i !== previewIdx);
                            setPreviewIdx(Math.max(0, Math.min(previewIdx, next.length - 1)));
                            return next;
                          });
                        }}
                        aria-label="Remove media"
                        className="absolute right-2.5 top-2.5 rounded-full bg-black/70 p-1.5 text-white hover:bg-black"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>

                      {attachments.length > 1 && (
                        <>
                          <button
                            type="button"
                            aria-label="Previous media"
                            onClick={() => setPreviewIdx((i) => Math.max(0, i - 1))}
                            disabled={previewIdx === 0}
                            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-1.5 text-white disabled:opacity-30"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Next media"
                            onClick={() => setPreviewIdx((i) => Math.min(attachments.length - 1, i + 1))}
                            disabled={previewIdx === attachments.length - 1}
                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-1.5 text-white disabled:opacity-30"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex gap-1.5 rounded-full bg-black/50 px-2.5 py-1">
                            {attachments.map((att, idx) => (
                              <button
                                key={att.fileId}
                                type="button"
                                onClick={() => setPreviewIdx(idx)}
                                className={`h-1.5 w-1.5 rounded-full ${
                                  idx === previewIdx ? "bg-[#F43F5E]" : "bg-white/60"
                                }`}
                              />
                            ))}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Thumbnail Strip & Add More */}
                    <div className="flex flex-wrap items-center gap-2">
                      {mode !== "REEL" && (
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#FECDD3] hover:text-[#E11D48]">
                          <ImagePlus className="h-3.5 w-3.5 text-[#F43F5E]" />
                          <span>Add More</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                            multiple
                            className="hidden"
                            onChange={(e) => void handleFiles(e.target.files)}
                          />
                        </label>
                      )}

                      {mode === "REEL" && (
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#FECDD3] hover:text-[#E11D48]">
                          <ImagePlus className="h-3.5 w-3.5 text-[#F43F5E]" />
                          <span>{thumbnailFileId ? "Cover Added ✓" : "Select Thumbnail"}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) => void handleThumbnailUpload(e.target.files?.[0] || null)}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                ) : (
                  <label className="flex flex-1 min-h-[240px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-white p-6 text-center transition hover:border-[#F43F5E] hover:bg-[#FFF1F2]/30">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF1F2] text-[#E11D48]">
                      {mode === "REEL" ? (
                        <Video className="h-6 w-6" />
                      ) : (
                        <UploadCloud className="h-6 w-6" />
                      )}
                    </div>
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {mode === "REEL" ? "Upload vertical video for your Reel" : "Drag photos or videos here"}
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      {mode === "REEL"
                        ? "MP4, MOV, or WEBM (9:16 recommended)"
                        : "Supports multiple images (JPG, PNG, WEBP) or video. Optional for text posts."}
                    </p>
                    <span className="mt-4 inline-flex h-9 items-center rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white">
                      {mode === "REEL" ? "Select Video" : "Select from device"}
                    </span>
                    <input
                      type="file"
                      accept={
                        mode === "REEL"
                          ? "video/mp4,video/webm,video/quicktime"
                          : "image/jpeg,image/png,image/webp,video/mp4,video/webm"
                      }
                      multiple={mode !== "REEL"}
                      className="hidden"
                      onChange={(e) => void handleFiles(e.target.files)}
                    />
                  </label>
                )}

                {uploadPct !== null && (
                  <div className="mt-3 space-y-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                      <div
                        className="h-full bg-[#F43F5E] transition-all"
                        style={{ width: `${uploadPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] font-medium text-[#64748B]">Uploading media... {uploadPct}%</p>
                  </div>
                )}
              </div>

              {/* Right Section: Details & Publishing */}
              <div className="flex flex-col justify-between p-4 sm:p-5 space-y-4 bg-white">
                <div className="space-y-3.5">
                  {/* Author Header */}
                  <div className="flex items-center gap-2.5">
                    <CreatorAvatar src={myAvatarUrl} name={myDisplayName || "Member"} size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0F172A] truncate">
                        {myDisplayName || "Community Member"}
                      </p>
                      {myUsername && (
                        <p className="text-[11px] text-[#64748B] truncate">@{myUsername}</p>
                      )}
                    </div>
                  </div>

                  {/* Caption */}
                  <div className="space-y-1.5">
                    <textarea
                      ref={captionRef}
                      value={caption}
                      onChange={(e) => {
                        setCaption(e.target.value);
                        if (validationError) setValidationError(null);
                      }}
                      placeholder={
                        mode === "REEL"
                          ? "Write a reel caption, @mentions or #hashtags..."
                          : "Write a caption... Use @username to mention members."
                      }
                      rows={4}
                      maxLength={3000}
                      className="text-sm resize-none"
                    />
                    <div className="flex items-center justify-between">
                      <EmojiPicker
                        placement="bottom"
                        showQuickBar
                        onSelect={(em) => insertAtCursor(captionRef.current, caption, em, setCaption)}
                      />
                      <span className="text-[11px] text-[#94A3B8]">{caption.length}/3000</span>
                    </div>
                  </div>

                  {/* Category & Audience */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-[#0F172A]">Category</label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="mt-1 min-h-[38px] py-1.5 text-xs"
                      >
                        {CREATOR_HUB_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                        <option value="__CUSTOM__">Custom Category</option>
                      </select>
                    </div>

                    {!groupId && (
                      <div>
                        <label className="text-xs font-semibold text-[#0F172A]">Audience</label>
                        <select
                          value={audience}
                          onChange={(e) =>
                            setAudience(e.target.value as "FOLLOWERS" | "COMMUNITY" | "ONLY_ME")
                          }
                          className="mt-1 min-h-[38px] py-1.5 text-xs"
                        >
                          <option value="FOLLOWERS">Approved Followers Only</option>
                          <option value="COMMUNITY">Community Members</option>
                          <option value="ONLY_ME">Only Me</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {category === "__CUSTOM__" && (
                    <div>
                      <label className="text-xs font-semibold text-[#0F172A]">
                        Enter your own category
                      </label>
                      <input
                        type="text"
                        value={customCategory}
                        onChange={(e) => setCustomCategory(e.target.value)}
                        placeholder="Enter your category"
                        aria-label="Enter your own category"
                        maxLength={60}
                        className="mt-1 min-h-[38px] py-1.5 text-xs"
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-semibold text-[#0F172A]">Hashtags</label>
                    <input
                      type="text"
                      value={hashtagsRaw}
                      onChange={(e) => setHashtagsRaw(e.target.value)}
                      placeholder="#safety #empowerment #wellness"
                      className="mt-1 min-h-[38px] py-1.5 text-xs"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={commentsDisabled}
                      onChange={(e) => setCommentsDisabled(e.target.checked)}
                    />
                    Turn off comments
                  </label>

                  {validationError && (
                    <p className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs font-medium text-[#DC2626]">
                      {validationError}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#F1F5F9] pt-3">
                  <button
                    type="button"
                    onClick={() => {
                    setModalOpen(false);
                    setEditingId(null);
                    setEditingStatus(null);
                  }}
                    className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                  >
                    Cancel
                  </button>
                  {(!editingId || editingStatus === "DRAFT") && (
                    <button
                      type="button"
                      disabled={submitting || uploadPct !== null}
                      onClick={() => void submitPost("DRAFT")}
                      className="h-11 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-50"
                    >
                      {editingId ? "Save Draft" : "Save Draft"}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={submitting || uploadPct !== null}
                    onClick={() => void submitPost("PUBLISHED")}
                    className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    {editingId && editingStatus !== "DRAFT"
                      ? "Save Changes"
                      : mode === "REEL"
                        ? "Publish Reel"
                        : "Publish"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
