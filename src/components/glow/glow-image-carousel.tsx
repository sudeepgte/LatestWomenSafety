"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ImagePlus, X } from "lucide-react";
import { api } from "@/lib/api-client";

export function GlowImageCarousel({
  fileIds,
  alt,
  heightClass = "h-40",
  className = "",
}: {
  fileIds: string[];
  alt: string;
  heightClass?: string;
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const validIds = useMemo(() => fileIds.filter((id) => Boolean(id) && !failed[id]), [fileIds, failed]);

  if (validIds.length === 0) return null;

  const currentIndex = index % validIds.length;
  const currentId = validIds[currentIndex];

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl bg-[#f8fafc] ${heightClass} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/files/${currentId}`}
        alt={alt}
        onError={() => setFailed((prev) => ({ ...prev, [currentId]: true }))}
        className="h-full w-full object-fill transition duration-300"
      />

      {validIds.length > 1 ? (
        <>
          <button
            type="button"
            aria-label="Previous image"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIndex((prev) => (prev - 1 + validIds.length) % validIds.length);
            }}
            className="absolute top-1/2 left-2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white backdrop-blur-xs transition hover:bg-black/80"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next image"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIndex((prev) => (prev + 1) % validIds.length);
            }}
            className="absolute top-1/2 right-2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white backdrop-blur-xs transition hover:bg-black/80"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <span className="absolute top-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white">
            {currentIndex + 1} / {validIds.length}
          </span>

          <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
            {validIds.map((id, idx) => (
              <button
                key={id}
                type="button"
                aria-label={`View image ${idx + 1}`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIndex(idx);
                }}
                className={`h-1.5 rounded-full transition-all ${
                  idx === currentIndex ? "w-4 bg-white" : "w-1.5 bg-white/60 hover:bg-white/90"
                }`}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

export function GlowMultiImageUploader({
  value,
  onChange,
  label = "Photos",
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <div className="space-y-2 rounded-2xl border border-[#fecdd3] bg-[#fffbf8] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#0f172a]">{label}</span>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0f172a] px-3 py-1.5 text-xs font-bold !text-white transition hover:bg-slate-800">
          <ImagePlus className="h-3.5 w-3.5 text-white" />
          <span className="text-white">{busy ? "Uploading…" : "Upload Photos"}</span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={async (e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = "";
              if (!files.length) return;
              setBusy(true);
              setError("");
              try {
                const uploaded: string[] = [];
                for (const file of files) {
                  const form = new FormData();
                  form.set("file", file);
                  form.set("purpose", "glow_media");
                  form.set("visibility", "PUBLIC");
                  const saved = await api<{ id: string }>("/api/uploads", { method: "POST", body: form });
                  uploaded.push(saved.id);
                }
                onChange(Array.from(new Set([...value, ...uploaded])));
              } catch (err) {
                setError(err instanceof Error ? err.message : "Could not upload one or more photos.");
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
      </div>

      {error ? <p className="text-xs font-semibold text-[#dc2626]">{error}</p> : null}

      {value.length > 0 ? (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {value.map((id) => (
            <div key={id} className="relative aspect-square overflow-hidden rounded-xl border border-[#e2e8f0] bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/files/${id}`} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => onChange(value.filter((item) => item !== id))}
                className="absolute top-1 right-1 grid h-5 w-5 place-items-center rounded-full bg-black/70 text-white transition hover:bg-[#dc2626]"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-[#64748b]">Upload multiple photos (shown as a carousel to customers).</p>
      )}
    </div>
  );
}
