"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";

const EMOJI_CATEGORIES: Array<{
  key: string;
  label: string;
  items: Array<{ char: string; name: string }>;
}> = [
  {
    key: "smileys",
    label: "Smileys",
    items: [
      { char: "😊", name: "smiling face" },
      { char: "🙂", name: "slightly smiling" },
      { char: "😄", name: "grinning" },
      { char: "😌", name: "relieved" },
      { char: "😇", name: "halo" },
      { char: "🤗", name: "hugging" },
      { char: "🙏", name: "thank you" },
      { char: "👍", name: "thumbs up" },
    ],
  },
  {
    key: "expressions",
    label: "Expressions",
    items: [
      { char: "😟", name: "worried" },
      { char: "😔", name: "pensive" },
      { char: "😣", name: "persevering" },
      { char: "🤒", name: "thermometer sick" },
      { char: "🤕", name: "head bandage" },
      { char: "😴", name: "sleeping" },
      { char: "😮‍💨", name: "exhaling" },
      { char: "🤔", name: "thinking" },
    ],
  },
  {
    key: "gestures",
    label: "Gestures",
    items: [
      { char: "👋", name: "wave" },
      { char: "👌", name: "ok hand" },
      { char: "👏", name: "clap" },
      { char: "🤝", name: "handshake" },
      { char: "💪", name: "strong" },
      { char: "🫶", name: "heart hands" },
    ],
  },
  {
    key: "hearts",
    label: "Hearts",
    items: [
      { char: "❤️", name: "red heart" },
      { char: "🩷", name: "pink heart" },
      { char: "💖", name: "sparkling heart" },
      { char: "💗", name: "growing heart" },
      { char: "🤍", name: "white heart" },
    ],
  },
  {
    key: "symbols",
    label: "Medical & Symbols",
    items: [
      { char: "🩺", name: "stethoscope" },
      { char: "💊", name: "pill medicine" },
      { char: "🩹", name: "bandage" },
      { char: "📋", name: "clipboard" },
      { char: "📅", name: "calendar" },
      { char: "⏰", name: "alarm clock" },
      { char: "✅", name: "check mark" },
      { char: "✨", name: "sparkles" },
    ],
  },
];

const RECENT_KEY = "fdf_recent_emojis";

export function EmojiPicker({
  onSelect,
  onClose,
}: {
  onSelect: (emoji: string) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [recent, setRecent] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onPointerDown(e: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return EMOJI_CATEGORIES;
    return EMOJI_CATEGORIES.map((cat) => ({
      ...cat,
      items: cat.items.filter((i) => i.name.includes(q) || i.char.includes(q)),
    })).filter((cat) => cat.items.length > 0);
  }, [search]);

  function pick(char: string) {
    const next = [char, ...recent.filter((c) => c !== char)].slice(0, 8);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    onSelect(char);
  }

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-label="Emoji picker"
      className="absolute bottom-full left-0 z-30 mb-2 w-72 rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xl animate-in fade-in zoom-in-95 duration-150"
    >
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#64748B]" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search emoji…"
          aria-label="Search emoji"
          className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pl-8 pr-2.5 text-xs focus:border-[#F43F5E] focus:bg-white focus:outline-none"
        />
      </div>

      <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
        {!search && recent.length > 0 ? (
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Recently Used
            </p>
            <div className="flex flex-wrap gap-1">
              {recent.map((char) => (
                <button
                  key={char}
                  type="button"
                  onClick={() => pick(char)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-base hover:bg-[#FFF1F2]"
                >
                  {char}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {filteredCategories.length === 0 ? (
          <p className="py-4 text-center text-xs text-[#64748B]">No matching emojis.</p>
        ) : (
          filteredCategories.map((cat) => (
            <div key={cat.key}>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                {cat.label}
              </p>
              <div className="flex flex-wrap gap-1">
                {cat.items.map((item) => (
                  <button
                    key={item.char}
                    type="button"
                    title={item.name}
                    onClick={() => pick(item.char)}
                    className="grid h-8 w-8 place-items-center rounded-lg text-base transition hover:scale-110 hover:bg-[#FFF1F2]"
                  >
                    {item.char}
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
