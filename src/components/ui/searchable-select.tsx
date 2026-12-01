"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

export type SearchableOption = {
  value: string;
  label: string;
  sublabel?: string;
};

export function SearchableSelect({
  id,
  value,
  options,
  placeholder = "Select an option",
  searchPlaceholder = "Search...",
  disabled = false,
  hasError = false,
  onChange,
  onBlur,
}: {
  id?: string;
  value: string;
  options: SearchableOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  hasError?: boolean;
  onChange: (value: string) => void;
  onBlur?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        if (open) {
          setOpen(false);
          onBlur?.();
        }
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open, onBlur]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 120);
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q)),
    );
  }, [options, query]);

  const selectedOption = options.find((o) => o.value === value);

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border bg-white px-3 py-2 text-left text-sm transition ${
          hasError
            ? "border-red-500 focus:border-red-500"
            : "border-line focus:border-[var(--primary-button)]"
        } ${disabled ? "cursor-not-allowed bg-slate-50 text-slate-400" : "text-[var(--navy)]"}`}
      >
        <span className={`truncate ${selectedOption || value ? "text-[var(--navy)]" : "text-muted"}`}>
          {selectedOption ? selectedOption.label : value || placeholder}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div className="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-line bg-white shadow-xl">
          <div className="flex items-center gap-2 border-b border-line bg-slate-50 px-3 py-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-muted" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full border-0 bg-transparent p-0 text-xs text-[var(--navy)] focus:outline-none focus:ring-0"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="text-muted hover:text-[var(--navy)]"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <ul role="listbox" className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-2.5 text-xs text-muted">No matching options found.</li>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition hover:bg-[var(--rose-soft)]/60 ${
                        isSelected ? "bg-[var(--rose-soft)] font-bold text-[var(--primary-button)]" : "text-[var(--navy)]"
                      }`}
                    >
                      <span className="truncate">
                        {opt.label}
                        {opt.sublabel ? <span className="ml-1.5 text-[11px] text-muted">{opt.sublabel}</span> : null}
                      </span>
                      {isSelected ? <Check className="h-3.5 w-3.5 shrink-0 text-[var(--primary-button)]" /> : null}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
