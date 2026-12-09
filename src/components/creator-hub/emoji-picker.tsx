"use client";

import { useEffect, useRef, useState } from "react";
import { Search, Smile } from "lucide-react";

export const QUICK_REACTIONS = ["❤️", "😂", "😍", "🔥", "👏", "😢", "🙌", "😊"] as const;

const EMOJI_CATEGORIES: Array<{ id: string; label: string; emojis: Array<{ char: string; keywords: string }> }> = [
  {
    id: "smileys",
    label: "Smileys",
    emojis: [
      { char: "😊", keywords: "smile happy warm" },
      { char: "😂", keywords: "laugh joy funny" },
      { char: "😍", keywords: "love heart eyes" },
      { char: "🥰", keywords: "love hearts adore" },
      { char: "🤗", keywords: "hug warm support" },
      { char: "😌", keywords: "calm relieved peace" },
      { char: "🤩", keywords: "star amazed excited" },
      { char: "😢", keywords: "sad cry tear" },
      { char: "🥺", keywords: "plead emotional" },
      { char: "😎", keywords: "cool confident" },
      { char: "🤔", keywords: "think hmm" },
      { char: "🙏", keywords: "thank pray grateful" },
    ],
  },
  {
    id: "gestures",
    label: "Support & Gestures",
    emojis: [
      { char: "👏", keywords: "clap applause bravo" },
      { char: "🙌", keywords: "celebrate hands praise" },
      { char: "💪", keywords: "strong strength power" },
      { char: "👍", keywords: "thumbs up ok" },
      { char: "🤝", keywords: "support unity handshake" },
      { char: "🫶", keywords: "heart hands care" },
      { char: "✊", keywords: "empowerment solidarity" },
      { char: "👋", keywords: "wave hello hi" },
    ],
  },
  {
    id: "hearts",
    label: "Hearts & Stars",
    emojis: [
      { char: "❤️", keywords: "red heart love" },
      { char: "🩷", keywords: "pink heart rose" },
      { char: "💖", keywords: "sparkle heart" },
      { char: "🔥", keywords: "fire lit amazing" },
      { char: "✨", keywords: "sparkles shine magic" },
      { char: "🌟", keywords: "star bright" },
      { char: "🌸", keywords: "flower blossom" },
      { char: "🦋", keywords: "butterfly growth" },
      { char: "🎉", keywords: "party celebrate" },
      { char: "🏆", keywords: "trophy win achieve" },
    ],
  },
];

export function insertAtCursor(
  el: HTMLInputElement | HTMLTextAreaElement | null,
  currentValue: string,
  emoji: string,
  onChange: (next: string) => void,
) {
  if (!el) {
    onChange(`${currentValue}${emoji}`);
    return;
  }
  const start = el.selectionStart ?? currentValue.length;
  const end = el.selectionEnd ?? currentValue.length;
  const next = currentValue.slice(0, start) + emoji + currentValue.slice(end);
  onChange(next);
  window.requestAnimationFrame(() => {
    el.focus();
    const pos = start + emoji.length;
    try {
      el.setSelectionRange(pos, pos);
    } catch {
      // ignore on unsupported inputs
    }
  });
}

export function EmojiPicker({
  onSelect,
  align = "left",
  placement = "top",
  showQuickBar = false,
  buttonLabel = "Add emoji",
}: {
  onSelect: (emoji: string) => void;
  align?: "left" | "right";
  placement?: "top" | "bottom";
  showQuickBar?: boolean;
  buttonLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeCat, setActiveCat] = useState("smileys");
  const [recent, setRecent] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("fdf_recent_emojis");
      if (saved) setRecent(JSON.parse(saved) as string[]);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [open]);

  const pick = (emoji: string) => {
    onSelect(emoji);
    setRecent((prev) => {
      const next = [emoji, ...prev.filter((x) => x !== emoji)].slice(0, 8);
      try {
        localStorage.setItem("fdf_recent_emojis", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const q = search.trim().toLowerCase();
  const visibleEmojis = q
    ? EMOJI_CATEGORIES.flatMap((c) => c.emojis).filter((e) => e.keywords.includes(q))
    : EMOJI_CATEGORIES.find((c) => c.id === activeCat)?.emojis ?? [];

  return (
    <div ref={containerRef} className="relative inline-flex items-center gap-1">
      {showQuickBar && (
        <div className="hidden sm:flex items-center gap-0.5">
          {QUICK_REACTIONS.slice(0, 5).map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => pick(em)}
              className="rounded-lg px-1.5 py-1 text-sm hover:bg-[#FFF1F2] transition"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={buttonLabel}
        aria-expanded={open}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#FFF1F2] hover:text-[#E11D48] transition"
      >
        <Smile className="h-4 w-4" />
      </button>

      {open && (
        <div
          className={`absolute z-[70] w-72 rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xl space-y-2.5 ${
            placement === "bottom" ? "top-full mt-2" : "bottom-full mb-2"
          } ${align === "right" ? "right-0" : "left-0"}`}
          role="dialog"
          aria-label="Emoji picker"
        >
          {/* Quick Reactions */}
          <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2">
            {QUICK_REACTIONS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  pick(em);
                  setOpen(false);
                }}
                className="rounded-lg p-1 text-base hover:bg-[#FFF1F2] transition"
              >
                {em}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search emojis..."
              className="has-left-icon min-h-[34px] py-1 text-xs"
            />
          </div>

          {/* Recent */}
          {!q && recent.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                Recently Used
              </p>
              <div className="flex flex-wrap gap-1">
                {recent.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      pick(em);
                      setOpen(false);
                    }}
                    className="rounded-lg p-1.5 text-base hover:bg-[#FFF1F2]"
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Category Tabs */}
          {!q && (
            <div className="flex gap-1 border-b border-[#F1F5F9] pb-1.5">
              {EMOJI_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveCat(c.id)}
                  className={`rounded-lg px-2 py-1 text-[10px] font-semibold ${
                    activeCat === c.id
                      ? "bg-[#FFF1F2] text-[#E11D48]"
                      : "text-[#64748B] hover:bg-[#F8FAFC]"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}

          {/* Grid */}
          <div className="grid grid-cols-6 gap-1 max-h-36 overflow-y-auto">
            {visibleEmojis.length === 0 ? (
              <p className="col-span-6 py-4 text-center text-xs text-[#94A3B8]">
                No matching emojis.
              </p>
            ) : (
              visibleEmojis.map((em) => (
                <button
                  key={em.char}
                  type="button"
                  onClick={() => {
                    pick(em.char);
                    setOpen(false);
                  }}
                  className="rounded-lg p-1.5 text-lg hover:bg-[#FFF1F2] transition"
                >
                  {em.char}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
