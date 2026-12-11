"use client";

import React from "react";
import Link from "next/link";
import type { StorySticker, StoryStyleMetadata } from "./types";

export type StoryBgKey =
  | "rose"
  | "rose-soft"
  | "blush-gold"
  | "crimson"
  | "coral-sunset"
  | "navy"
  | "indigo-slate"
  | "midnight"
  | "emerald"
  | "teal-breeze"
  | "amber"
  | "charcoal"
  | "cream";

export interface StoryBgPreset {
  key: StoryBgKey;
  label: string;
  className: string;
  defaultTextColor: "#FFFFFF" | "#0F172A";
}

export const STORY_BG_PRESETS: StoryBgPreset[] = [
  {
    key: "rose",
    label: "Signature Rose",
    className: "bg-gradient-to-br from-[#F43F5E] via-[#E11D48] to-[#9F1239]",
    defaultTextColor: "#FFFFFF",
  },
  {
    key: "rose-soft",
    label: "Blush Rose",
    className: "bg-gradient-to-br from-[#FFF1F2] via-[#FFE4E6] to-[#FECDD3]",
    defaultTextColor: "#0F172A",
  },
  {
    key: "blush-gold",
    label: "Rose Dawn",
    className: "bg-gradient-to-br from-[#FB7185] via-[#F43F5E] to-[#FB923C]",
    defaultTextColor: "#FFFFFF",
  },
  {
    key: "crimson",
    label: "Deep Crimson",
    className: "bg-gradient-to-br from-[#BE123C] via-[#9F1239] to-[#4C0519]",
    defaultTextColor: "#FFFFFF",
  },
  {
    key: "coral-sunset",
    label: "Coral Glow",
    className: "bg-gradient-to-br from-[#F43F5E] via-[#F97316] to-[#F59E0B]",
    defaultTextColor: "#FFFFFF",
  },
  {
    key: "navy",
    label: "Midnight Navy",
    className: "bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#334155]",
    defaultTextColor: "#FFFFFF",
  },
  {
    key: "indigo-slate",
    label: "Ocean Slate",
    className: "bg-gradient-to-br from-[#1E293B] via-[#0F172A] to-[#0E7490]",
    defaultTextColor: "#FFFFFF",
  },
  {
    key: "midnight",
    label: "Velvet Night",
    className: "bg-gradient-to-br from-[#020617] via-[#0F172A] to-[#881337]",
    defaultTextColor: "#FFFFFF",
  },
  {
    key: "emerald",
    label: "Forest Emerald",
    className: "bg-gradient-to-br from-[#059669] via-[#047857] to-[#064E3B]",
    defaultTextColor: "#FFFFFF",
  },
  {
    key: "teal-breeze",
    label: "Teal Breeze",
    className: "bg-gradient-to-br from-[#0D9488] via-[#0F766E] to-[#115E59]",
    defaultTextColor: "#FFFFFF",
  },
  {
    key: "amber",
    label: "Warm Amber",
    className: "bg-gradient-to-br from-[#F59E0B] via-[#D97706] to-[#B45309]",
    defaultTextColor: "#FFFFFF",
  },
  {
    key: "charcoal",
    label: "Studio Charcoal",
    className: "bg-[#1E293B]",
    defaultTextColor: "#FFFFFF",
  },
  {
    key: "cream",
    label: "Warm Cream",
    className: "bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A]",
    defaultTextColor: "#0F172A",
  },
];

export const STORY_BG_MAP: Record<string, StoryBgPreset> = Object.fromEntries(
  STORY_BG_PRESETS.map((p) => [p.key, p]),
);

export const STORY_REACTION_EMOJIS = ["❤️", "🔥", "👏", "😍", "😂", "😮", "🫶"] as const;

export const STORY_FONT_CLASSES: Record<NonNullable<StoryStyleMetadata["fontStyle"]>, string> = {
  classic: "font-serif font-semibold tracking-normal",
  modern: "font-sans font-bold tracking-tight",
  bold: "font-sans font-extrabold tracking-tight uppercase",
  elegant: "font-serif italic font-medium tracking-wide",
};

export function formatRemainingTime(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return "Expired";
  const hours = Math.floor(diffMs / 3_600_000);
  if (hours >= 1) return `${hours}h left`;
  const mins = Math.max(1, Math.floor(diffMs / 60_000));
  return `${mins}m left`;
}

export function StoryRichText({
  text,
  className = "",
  lightSurface = false,
  onNavigate,
}: {
  text: string;
  className?: string;
  lightSurface?: boolean;
  onNavigate?: () => void;
}) {
  const parts = text.split(/(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_.]+)/g);
  const linkClass = lightSurface
    ? "font-semibold text-[#E11D48] underline decoration-[#F43F5E]/50 underline-offset-2 hover:text-[#BE123C]"
    : "font-semibold text-[#FFE4E6] underline decoration-[#FECDD3]/60 underline-offset-2 hover:text-white";
  return (
    <span className={className}>
      {parts.map((part, idx) => {
        if (part.startsWith("#") && part.length > 1) {
          const tag = part.slice(1);
          return (
            <Link
              key={idx}
              href={`/dashboard/creator-hub/explore?q=${encodeURIComponent(`#${tag}`)}`}
              onClick={(e) => {
                e.stopPropagation();
                onNavigate?.();
              }}
              className={linkClass}
            >
              {part}
            </Link>
          );
        }
        if (part.startsWith("@") && part.length > 1) {
          const username = part.slice(1).toLowerCase();
          return (
            <Link
              key={idx}
              href={`/dashboard/creator-hub/profile/${encodeURIComponent(username)}`}
              onClick={(e) => {
                e.stopPropagation();
                onNavigate?.();
              }}
              className={linkClass}
            >
              {part}
            </Link>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
}

export function StoryStickersLayer({
  stickers,
  interactive = true,
  onNavigate,
}: {
  stickers?: StorySticker[];
  interactive?: boolean;
  onNavigate?: () => void;
}) {
  if (!stickers || stickers.length === 0) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {stickers.map((st) => {
        const pill = (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold shadow-md backdrop-blur-sm ${
              st.type === "MENTION"
                ? "bg-white/95 text-[#E11D48] border border-[#FECDD3]"
                : st.type === "HASHTAG"
                  ? "bg-[#0F172A]/85 text-white border border-white/25"
                  : "bg-transparent text-3xl shadow-none px-1 py-0"
            }`}
          >
            {st.type === "MENTION" ? `@${st.value}` : st.type === "HASHTAG" ? `#${st.value}` : st.label}
          </span>
        );

        const posStyle: React.CSSProperties = {
          left: `${st.x}%`,
          top: `${st.y}%`,
          transform: "translate(-50%, -50%)",
        };

        if (!interactive || st.type === "EMOJI") {
          return (
            <div key={st.id} style={posStyle} className="absolute select-none">
              {pill}
            </div>
          );
        }

        const href =
          st.type === "MENTION"
            ? `/dashboard/creator-hub/profile/${encodeURIComponent(st.value)}`
            : `/dashboard/creator-hub/explore?q=${encodeURIComponent(`#${st.value}`)}`;

        return (
          <Link
            key={st.id}
            href={href}
            style={posStyle}
            onClick={(e) => {
              e.stopPropagation();
              onNavigate?.();
            }}
            className="pointer-events-auto absolute transition-transform hover:scale-105"
          >
            {pill}
          </Link>
        );
      })}
    </div>
  );
}

export function StoryTextDisplay({
  text,
  bgTheme,
  styleMetadata,
  compact = false,
  onNavigate,
}: {
  text: string | null;
  bgTheme: string;
  styleMetadata?: StoryStyleMetadata | null;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const preset = STORY_BG_MAP[bgTheme] ?? STORY_BG_MAP.rose;
  const fontClass = STORY_FONT_CLASSES[styleMetadata?.fontStyle ?? "modern"];
  const align = styleMetadata?.textAlign ?? "center";
  const textColor = styleMetadata?.textColor ?? preset.defaultTextColor;
  const highlight = styleMetadata?.highlight ?? "none";
  const fontSize = styleMetadata?.fontSize ?? 24;
  const scaledFontSize = compact ? Math.max(12, Math.round(fontSize * 0.56)) : fontSize;

  const alignClass =
    align === "left" ? "text-left" : align === "right" ? "text-right" : "text-center";

  const highlightClass =
    highlight === "translucent"
      ? "rounded-2xl bg-black/30 px-4 py-3 backdrop-blur-xs"
      : highlight === "solid-rose"
        ? "rounded-2xl bg-[#F43F5E]/90 px-4 py-3 shadow-lg text-white"
        : "";

  return (
    <div
      className={`flex h-full w-full items-center justify-center ${
        compact ? "p-3.5" : "p-7"
      } ${preset.className}`}
    >
      <p
        style={{
          color: highlight === "solid-rose" ? "#FFFFFF" : textColor,
          fontSize: `${scaledFontSize}px`,
          lineHeight: 1.35,
        }}
        className={`w-full break-words whitespace-pre-wrap ${fontClass} ${alignClass} ${highlightClass}`}
      >
        <StoryRichText
          text={text || ""}
          lightSurface={highlight !== "solid-rose" && textColor === "#0F172A"}
          onNavigate={onNavigate}
        />
      </p>
    </div>
  );
}
