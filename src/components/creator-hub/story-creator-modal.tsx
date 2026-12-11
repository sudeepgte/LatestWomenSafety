"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlertCircle,
  AtSign,
  Check,
  Clock,
  Globe,
  Hash,
  ImagePlus,
  Loader2,
  Lock,
  RefreshCw,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar } from "@/components/creator-hub/avatar";
import { EmojiPicker, insertAtCursor } from "@/components/creator-hub/emoji-picker";
import {
  STORY_BG_MAP,
  STORY_FONT_CLASSES,
  StoryRichText,
  type StoryBgKey,
} from "@/components/creator-hub/story-themes";
import type { StoryStyleMetadata } from "@/components/creator-hub/types";

interface ExploreSearchMember {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

interface ExploreSearchResponse {
  members: ExploreSearchMember[];
  trendingHashtags: Array<{ tag: string; count: number }>;
}

const COMPACT_BG_KEYS: StoryBgKey[] = [
  "rose",
  "rose-soft",
  "crimson",
  "navy",
  "emerald",
  "coral-sunset",
  "amber",
  "cream",
];

const COMPACT_PRESETS = COMPACT_BG_KEYS.map((k) => STORY_BG_MAP[k]).filter(Boolean);

const TEXT_COLORS: Array<{ hex: "#FFFFFF" | "#0F172A" | "#FFE4E6" | "#FEF3C7"; label: string }> = [
  { hex: "#FFFFFF", label: "White" },
  { hex: "#0F172A", label: "Navy" },
  { hex: "#FFE4E6", label: "Soft Rose" },
  { hex: "#FEF3C7", label: "Warm Cream" },
];

const FONT_SIZE_PRESETS: Array<{ label: string; size: number }> = [
  { label: "S", size: 18 },
  { label: "M", size: 24 },
  { label: "L", size: 30 },
];

const AUDIENCE_HINTS: Record<"FOLLOWERS" | "COMMUNITY" | "ONLY_ME", string> = {
  FOLLOWERS: "Visible only to your approved followers for 24 hours.",
  COMMUNITY: "Visible to Creator Hub community members for 24 hours.",
  ONLY_ME: "Private to you only for 24 hours.",
};

export function StoryCreatorModal({
  open,
  onClose,
  onPublished,
  myDisplayName,
  myAvatarUrl,
}: {
  open: boolean;
  onClose: () => void;
  onPublished: () => void;
  myDisplayName?: string;
  myAvatarUrl?: string | null;
}) {
  const push = useToasts((s) => s.push);

  const [mediaType, setMediaType] = useState<"TEXT" | "IMAGE" | "VIDEO">("TEXT");
  const [textContent, setTextContent] = useState("");
  const [caption, setCaption] = useState("");
  const [bgTheme, setBgTheme] = useState<StoryBgKey>("rose");
  const [audience, setAudience] = useState<"FOLLOWERS" | "COMMUNITY" | "ONLY_ME">("FOLLOWERS");

  // Simplified text styling
  const [fontStyle, setFontStyle] = useState<"classic" | "modern" | "bold">("modern");
  const [textAlign, setTextAlign] = useState<"left" | "center" | "right">("center");
  const [fontSize, setFontSize] = useState(24);
  const [textColor, setTextColor] = useState<"#FFFFFF" | "#0F172A" | "#FFE4E6" | "#FEF3C7">("#FFFFFF");

  // Media upload
  const [mediaFileId, setMediaFileId] = useState<string | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [creating, setCreating] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  // Autocomplete for @mention & #hashtag (tracks either "story" or "caption" field)
  const [memberResults, setMemberResults] = useState<ExploreSearchMember[]>([]);
  const [trendingTags, setTrendingTags] = useState<Array<{ tag: string; count: number }>>([]);
  const [trigger, setTrigger] = useState<{
    field: "story" | "caption";
    type: "@" | "#";
    query: string;
    startIdx: number;
  } | null>(null);
  const [searchingMembers, setSearchingMembers] = useState(false);

  const textStoryRef = useRef<HTMLTextAreaElement | null>(null);
  const storyCaptionRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setInlineError(null);
    api<ExploreSearchResponse>("/api/creator-hub/explore")
      .then((res) => setTrendingTags(res.trendingHashtags ?? []))
      .catch(() => {});
    api<{ defaultStoryAudience?: "FOLLOWERS" | "COMMUNITY" | "ONLY_ME" }>("/api/creator-hub/privacy")
      .then((priv) => {
        if (priv.defaultStoryAudience && ["FOLLOWERS", "COMMUNITY", "ONLY_ME"].includes(priv.defaultStoryAudience)) {
          setAudience(priv.defaultStoryAudience);
        }
      })
      .catch(() => {});
  }, [open]);

  const activeMemberQuery = trigger?.type === "@" ? trigger.query : null;
  useEffect(() => {
    if (activeMemberQuery === null) return;
    let active = true;
    const timer = setTimeout(async () => {
      setSearchingMembers(true);
      try {
        const res = await api<ExploreSearchResponse>(
          `/api/creator-hub/explore?q=${encodeURIComponent(activeMemberQuery)}`,
        );
        if (active) setMemberResults(res.members ?? []);
      } catch {
        if (active) setMemberResults([]);
      } finally {
        if (active) setSearchingMembers(false);
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activeMemberQuery]);

  if (!open) return null;

  const activePreset = STORY_BG_MAP[bgTheme] ?? STORY_BG_MAP.rose;
  const fontClass = STORY_FONT_CLASSES[fontStyle];
  const isLightTextSurface = textColor === "#0F172A";

  function handleSelectBg(key: StoryBgKey) {
    setBgTheme(key);
    const preset = STORY_BG_MAP[key];
    if (preset) setTextColor(preset.defaultTextColor);
  }

  async function handleFileChange(file: File | null) {
    if (!file) return;
    setInlineError(null);
    const isVideo = file.type.startsWith("video/");
    setUploading(true);
    setUploadProgress(15);
    try {
      const uploaded = await new Promise<{ fileId: string }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/creator-hub/upload");
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
          }
        };
        xhr.onload = () => {
          try {
            const json = JSON.parse(xhr.responseText) as {
              data?: { id?: string; fileId?: string };
              id?: string;
              fileId?: string;
              error?: { message?: string };
            };
            if (xhr.status >= 200 && xhr.status < 300) {
              const fileId = json.data?.id ?? json.data?.fileId ?? json.id ?? json.fileId;
              if (!fileId) reject(new Error("Missing fileId from upload."));
              else resolve({ fileId });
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
        form.append("purpose", isVideo ? "creator_hub_video" : "creator_hub_image");
        xhr.send(form);
      });
      setUploadProgress(100);
      setMediaFileId(uploaded.fileId);
      setMediaType(isVideo ? "VIDEO" : "IMAGE");
      setMediaPreview(URL.createObjectURL(file));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Media upload failed.";
      setInlineError(msg);
      push(msg, "err");
    } finally {
      setUploading(false);
    }
  }

  function detectTrigger(field: "story" | "caption", val: string, el: HTMLTextAreaElement | null) {
    const cursor = el?.selectionStart ?? val.length;
    const prefix = val.slice(0, cursor);
    const match = prefix.match(/(^|\s)([@#])([a-zA-Z0-9_.]*)$/);
    if (match) {
      const symbol = match[2] as "@" | "#";
      const q = match[3] || "";
      const startIdx = cursor - q.length - 1;
      setTrigger({ field, type: symbol, query: q, startIdx });
    } else {
      setTrigger(null);
    }
  }

  function applySuggestion(replacement: string) {
    if (!trigger) return;
    const isStory = trigger.field === "story";
    const current = isStory ? textContent : caption;
    const maxLen = isStory ? 500 : 300;
    const before = current.slice(0, trigger.startIdx);
    const afterStart = trigger.startIdx + 1 + trigger.query.length;
    const after = current.slice(afterStart);
    const next = `${before}${replacement} ${after}`.slice(0, maxLen);
    if (isStory) {
      setTextContent(next);
      setInlineError(null);
      requestAnimationFrame(() => textStoryRef.current?.focus());
    } else {
      setCaption(next);
      requestAnimationFrame(() => storyCaptionRef.current?.focus());
    }
    setTrigger(null);
  }

  function insertTriggerInCaption(symbol: "@" | "#") {
    const el = storyCaptionRef.current;
    const cursor = el?.selectionStart ?? caption.length;
    const needsSpace = cursor > 0 && !/\s$/.test(caption.slice(0, cursor));
    const inserted = `${needsSpace ? " " : ""}${symbol}`;
    const next = `${caption.slice(0, cursor)}${inserted}${caption.slice(cursor)}`.slice(0, 300);
    setCaption(next);
    const nextCursor = Math.min(next.length, cursor + inserted.length);
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
      setTrigger({
        field: "caption",
        type: symbol,
        query: "",
        startIdx: Math.max(0, nextCursor - 1),
      });
    });
  }

  async function publishStory(e: React.FormEvent) {
    e.preventDefault();
    setInlineError(null);

    if (mediaType === "TEXT" && !textContent.trim()) {
      setInlineError("Please enter text for your story.");
      textStoryRef.current?.focus();
      return;
    }
    if (mediaType !== "TEXT" && !mediaFileId) {
      setInlineError("Please select a photo or video to upload.");
      return;
    }

    setCreating(true);
    try {
      const styleMetadata: StoryStyleMetadata = {
        fontStyle,
        textAlign,
        fontSize,
        textColor,
        highlight: "none",
        mediaFit: "contain",
        mediaScale: 1,
        stickers: [],
      };
      await api("/api/creator-hub/stories", {
        method: "POST",
        body: JSON.stringify({
          mediaType,
          mediaFileId,
          textContent: mediaType === "TEXT" ? textContent.trim() : undefined,
          caption: caption.trim() || undefined,
          bgTheme,
          audience,
          styleMetadata,
        }),
      });
      push("Story published for 24 hours.", "ok");
      setTextContent("");
      setCaption("");
      setMediaFileId(null);
      setMediaPreview(null);
      setMediaType("TEXT");
      setInlineError(null);
      onPublished();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to publish story.";
      setInlineError(msg);
      push(msg, "err");
    } finally {
      setCreating(false);
    }
  }

  const filteredHashtags = trendingTags
    .filter((t) =>
      trigger?.type === "#" ? t.tag.toLowerCase().includes(trigger.query.toLowerCase()) : true,
    )
    .slice(0, 6);

  const AudienceIcon = audience === "ONLY_ME" ? Lock : audience === "COMMUNITY" ? Globe : Users;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-[#0F172A]/65 p-0 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Create Story"
    >
      <div className="flex h-dvh w-full flex-col overflow-hidden bg-white sm:h-auto sm:max-h-[92vh] sm:max-w-[820px] sm:rounded-2xl sm:border sm:border-[#E2E8F0] shadow-2xl">
        {/* Compact Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5 shrink-0 bg-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#F43F5E] border border-[#FECDD3]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[#0F172A]">Create Story</h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-0.5 text-[10px] font-medium text-[#64748B]">
                <Clock className="h-3 w-3 text-[#F43F5E]" /> 24h
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close story creator"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Balanced 2-Column Body */}
        <form onSubmit={publishStory} className="flex flex-1 min-h-0 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-5 items-start">
              {/* LEFT: Live 9:16 Story Preview */}
              <div className="flex flex-col items-center gap-2">
                <div
                  className={`relative aspect-[9/16] w-full max-w-[250px] sm:max-w-[276px] overflow-hidden rounded-2xl border border-[#E2E8F0] shadow-md ${
                    mediaType === "TEXT" ? activePreset.className : "bg-[#0F172A]"
                  }`}
                >
                  {/* Top Story Preview Header */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/45 to-transparent px-3 pt-2.5 pb-4">
                    <div className="mb-2 h-0.5 w-full rounded-full bg-white/80" />
                    <div className="flex items-center gap-2">
                      <CreatorAvatar src={myAvatarUrl} name={myDisplayName || "You"} size="xs" />
                      <span className="text-[11px] font-semibold text-white truncate">
                        {myDisplayName || "Your Story"}
                      </span>
                    </div>
                  </div>

                  {/* Main Canvas Content */}
                  {mediaType === "TEXT" ? (
                    <div className="flex h-full w-full items-center justify-center px-5 pt-14 pb-16">
                      <textarea
                        ref={textStoryRef}
                        value={textContent}
                        onChange={(e) => {
                          setTextContent(e.target.value);
                          if (inlineError) setInlineError(null);
                          detectTrigger("story", e.target.value, e.currentTarget);
                        }}
                        placeholder="Type something..."
                        rows={5}
                        maxLength={500}
                        aria-label="Story text"
                        style={{
                          color: textColor,
                          fontSize: `${fontSize}px`,
                          lineHeight: 1.35,
                        }}
                        className={`story-canvas-input w-full resize-none break-words whitespace-pre-wrap ${
                          isLightTextSurface
                            ? "placeholder:text-[#0F172A]/45"
                            : "placeholder:text-white/65"
                        } ${fontClass} ${
                          textAlign === "left"
                            ? "text-left"
                            : textAlign === "right"
                              ? "text-right"
                              : "text-center"
                        }`}
                      />
                    </div>
                  ) : mediaPreview ? (
                    <div className="flex h-full w-full items-center justify-center bg-[#0F172A]">
                      {mediaType === "VIDEO" ? (
                        <video
                          src={mediaPreview}
                          controls
                          playsInline
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <img
                          src={mediaPreview}
                          alt="Story preview"
                          className="h-full w-full object-contain"
                        />
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex h-full w-full flex-col items-center justify-center gap-2.5 p-6 text-center text-white/85 hover:bg-white/5 transition"
                    >
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F43F5E]/20 border border-[#F43F5E]/40 text-[#FB7185]">
                        <Upload className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-white">Select Photo or Video</p>
                        <p className="mt-0.5 text-[11px] text-white/60">JPG, PNG, WEBP, MP4, WEBM</p>
                      </div>
                    </button>
                  )}

                  {/* Readable Live Caption Overlay */}
                  {caption.trim() && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-3.5 pt-7 pb-3">
                      <p className="line-clamp-3 break-words whitespace-pre-wrap text-center text-xs leading-relaxed text-white">
                        <StoryRichText text={caption} />
                      </p>
                    </div>
                  )}
                </div>

                {inlineError && (
                  <div
                    role="alert"
                    className="flex w-full max-w-[276px] items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-medium text-[#BE123C]"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
                    <span>{inlineError}</span>
                  </div>
                )}
              </div>

              {/* RIGHT: Clean, Simple Controls */}
              <div className="space-y-4 min-w-0">
                {/* 1. Story Type Selector */}
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F8FAFC] p-1 border border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => {
                      setMediaType("TEXT");
                      setMediaFileId(null);
                      setMediaPreview(null);
                      setInlineError(null);
                    }}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition ${
                      mediaType === "TEXT"
                        ? "bg-white text-[#E11D48] shadow-xs border border-[#FECDD3]"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    <Type className="h-3.5 w-3.5" /> Text Story
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInlineError(null);
                      if (mediaType === "TEXT") {
                        setMediaType("IMAGE");
                      }
                      if (!mediaPreview) {
                        fileInputRef.current?.click();
                      }
                    }}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition ${
                      mediaType !== "TEXT"
                        ? "bg-white text-[#E11D48] shadow-xs border border-[#FECDD3]"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>{uploading ? `Uploading ${uploadProgress}%` : "Photo / Video"}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                    className="hidden"
                    onChange={(e) => void handleFileChange(e.target.files?.[0] || null)}
                  />
                </div>

                {/* 2. Mode-Specific Controls */}
                {mediaType === "TEXT" ? (
                  <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/60 p-3.5">
                    {/* Background Swatches */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#0F172A]">Background</span>
                        <span className="text-[11px] text-[#64748B]">{activePreset.label}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {COMPACT_PRESETS.map((p) => (
                          <button
                            key={p.key}
                            type="button"
                            aria-label={`${p.label} background`}
                            title={p.label}
                            onClick={() => handleSelectBg(p.key)}
                            className={`h-7 w-7 rounded-full ${p.className} transition-transform hover:scale-105 ${
                              bgTheme === p.key
                                ? "ring-2 ring-[#F43F5E] ring-offset-2"
                                : "border border-black/10"
                            }`}
                          >
                            {bgTheme === p.key && (
                              <Check
                                className={`mx-auto h-3.5 w-3.5 ${
                                  p.defaultTextColor === "#0F172A" ? "text-[#0F172A]" : "text-white"
                                }`}
                              />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Font Style & Size */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-[#0F172A]">Font Style</span>
                        <div className="grid grid-cols-3 gap-1">
                          {(["classic", "modern", "bold"] as const).map((fs) => (
                            <button
                              key={fs}
                              type="button"
                              onClick={() => setFontStyle(fs)}
                              className={`rounded-lg py-1.5 text-[11px] font-semibold capitalize border transition ${
                                fontStyle === fs
                                  ? "bg-[#FFF1F2] text-[#E11D48] border-[#FECDD3]"
                                  : "bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#0F172A]"
                              }`}
                            >
                              {fs}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-[#0F172A]">Text Size</span>
                        <div className="grid grid-cols-3 gap-1">
                          {FONT_SIZE_PRESETS.map((sz) => (
                            <button
                              key={sz.label}
                              type="button"
                              onClick={() => setFontSize(sz.size)}
                              className={`rounded-lg py-1.5 text-[11px] font-semibold border transition ${
                                fontSize === sz.size
                                  ? "bg-[#FFF1F2] text-[#E11D48] border-[#FECDD3]"
                                  : "bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#0F172A]"
                              }`}
                            >
                              {sz.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Text Colour, Alignment & Emoji */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#0F172A]">Colour:</span>
                        {TEXT_COLORS.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            aria-label={`Text colour ${c.label}`}
                            onClick={() => setTextColor(c.hex)}
                            style={{ backgroundColor: c.hex }}
                            className={`h-5 w-5 rounded-full border border-[#CBD5E1] ${
                              textColor === c.hex ? "ring-2 ring-[#F43F5E] ring-offset-1" : ""
                            }`}
                          />
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-0.5">
                          {(
                            [
                              { k: "left", Icon: AlignLeft },
                              { k: "center", Icon: AlignCenter },
                              { k: "right", Icon: AlignRight },
                            ] as const
                          ).map(({ k, Icon }) => (
                            <button
                              key={k}
                              type="button"
                              aria-label={`Align ${k}`}
                              onClick={() => setTextAlign(k)}
                              className={`rounded-md p-1.5 transition ${
                                textAlign === k
                                  ? "bg-[#FFF1F2] text-[#E11D48]"
                                  : "text-[#64748B] hover:text-[#0F172A]"
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </button>
                          ))}
                        </div>
                        <EmojiPicker
                          align="right"
                          onSelect={(em) =>
                            insertAtCursor(textStoryRef.current, textContent, em, setTextContent)
                          }
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/60 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#0F172A]">
                          {mediaPreview ? "Media Ready" : "Upload Photo or Video"}
                        </p>
                        <p className="text-[11px] text-[#64748B]">
                          Natural proportions preserved. Caption below is optional.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          {mediaPreview ? "Replace Media" : "Select Media"}
                        </button>
                        {mediaPreview && (
                          <button
                            type="button"
                            onClick={() => {
                              setMediaFileId(null);
                              setMediaPreview(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1.5 text-xs font-semibold text-[#E11D48] hover:bg-[#FFE4E6] transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Remove
                          </button>
                        )}
                      </div>
                    </div>
                    {uploading && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#FFE4E6]">
                        <div
                          className="h-full bg-[#F43F5E] transition-all duration-200"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* 3. Instagram-Inspired Caption (Optional) */}
                <div className="relative space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="story-caption-input" className="text-xs font-semibold text-[#0F172A]">
                      Caption (Optional)
                    </label>
                    <span className="text-[11px] text-[#64748B]">{caption.length}/300</span>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 focus-within:border-[#F43F5E]">
                    <textarea
                      id="story-caption-input"
                      ref={storyCaptionRef}
                      value={caption}
                      onChange={(e) => {
                        setCaption(e.target.value);
                        detectTrigger("caption", e.target.value, e.currentTarget);
                      }}
                      placeholder="Add a caption, #hashtag or @mention..."
                      rows={2}
                      maxLength={300}
                      className="caption-bare-textarea w-full resize-none break-words text-xs text-[#0F172A] placeholder:text-[#94A3B8]"
                    />
                    <div className="mt-1.5 flex items-center gap-2 border-t border-[#F1F5F9] pt-1.5">
                      <EmojiPicker
                        onSelect={(em) =>
                          insertAtCursor(storyCaptionRef.current, caption, em, setCaption)
                        }
                      />
                      <button
                        type="button"
                        onClick={() => insertTriggerInCaption("#")}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#64748B] hover:bg-[#FFF1F2] hover:text-[#E11D48] transition"
                      >
                        <Hash className="h-3 w-3" /> Hashtag
                      </button>
                      <button
                        type="button"
                        onClick={() => insertTriggerInCaption("@")}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#64748B] hover:bg-[#FFF1F2] hover:text-[#E11D48] transition"
                      >
                        <AtSign className="h-3 w-3" /> Mention
                      </button>
                    </div>
                  </div>

                  {/* @Mention & #Hashtag Autocomplete Dropdown */}
                  {trigger && (
                    <div className="absolute left-0 right-0 z-30 mt-1 max-h-44 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                      {trigger.type === "@" ? (
                        searchingMembers ? (
                          <p className="px-2.5 py-2 text-[11px] text-[#64748B]">Searching members...</p>
                        ) : memberResults.length === 0 ? (
                          <p className="px-2.5 py-2 text-[11px] text-[#64748B]">No matching members.</p>
                        ) : (
                          memberResults.slice(0, 6).map((m) => (
                            <button
                              key={m.userId}
                              type="button"
                              onClick={() => applySuggestion(`@${m.username}`)}
                              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[#FFF1F2] transition"
                            >
                              <CreatorAvatar src={m.avatarUrl} name={m.displayName} size="xs" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-[#0F172A]">
                                  {m.displayName}
                                </p>
                                <p className="truncate text-[11px] text-[#64748B]">@{m.username}</p>
                              </div>
                            </button>
                          ))
                        )
                      ) : (
                        <>
                          {trigger.query.trim() && (
                            <button
                              type="button"
                              onClick={() =>
                                applySuggestion(`#${trigger.query.replace(/[^a-zA-Z0-9_]/g, "")}`)
                              }
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-[#E11D48] hover:bg-[#FFF1F2]"
                            >
                              <Hash className="h-3.5 w-3.5" /> Use #{trigger.query}
                            </button>
                          )}
                          {filteredHashtags.map((t) => (
                            <button
                              key={t.tag}
                              type="button"
                              onClick={() => applySuggestion(`#${t.tag}`)}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-[#0F172A] hover:bg-[#FFF1F2]"
                            >
                              <span className="font-medium text-[#E11D48]">#{t.tag}</span>
                              <span className="text-[10px] text-[#64748B]">{t.count} posts</span>
                            </button>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* 4. Audience Selector */}
                <div className="space-y-1">
                  <label htmlFor="story-audience-select" className="text-xs font-semibold text-[#0F172A]">
                    Audience
                  </label>
                  <div className="relative">
                    <AudienceIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F43F5E]" />
                    <select
                      id="story-audience-select"
                      value={audience}
                      onChange={(e) =>
                        setAudience(e.target.value as "FOLLOWERS" | "COMMUNITY" | "ONLY_ME")
                      }
                      className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] bg-white !pl-10 pr-3 text-xs font-medium text-[#0F172A] focus:border-[#F43F5E]"
                    >
                      <option value="FOLLOWERS">Approved Followers Only</option>
                      <option value="COMMUNITY">Community Members</option>
                      <option value="ONLY_ME">Only Me</option>
                    </select>
                  </div>
                  <p className="text-[11px] text-[#64748B]">{AUDIENCE_HINTS[audience]}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Footer: Cancel + Publish Story */}
          <div className="flex items-center justify-end gap-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9] transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating || uploading}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50 transition shadow-xs"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Publish Story
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
