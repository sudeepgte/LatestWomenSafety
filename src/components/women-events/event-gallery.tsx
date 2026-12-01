"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, ImageOff, X } from "lucide-react";

export function EventGallery({
  fileIds,
  eventTitle,
}: {
  fileIds: string[];
  eventTitle: string;
}) {
  const uniqueIds = Array.from(new Set(fileIds.filter(Boolean)));
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setActiveIndex(null);
      if (e.key === "ArrowRight") {
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % uniqueIds.length));
      }
      if (e.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + uniqueIds.length) % uniqueIds.length,
        );
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, uniqueIds.length]);

  if (uniqueIds.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line bg-[var(--bg-page)] p-8 text-center">
        <ImageOff className="mx-auto h-8 w-8 text-slate-300" />
        <p className="mt-2 text-xs font-semibold text-slate-600">
          No gallery photos uploaded yet by the organizer.
        </p>
      </div>
    );
  }

  return (
    <>
      <div
        className={`grid gap-3 ${
          uniqueIds.length === 1
            ? "grid-cols-1"
            : uniqueIds.length === 2
              ? "grid-cols-1 sm:grid-cols-2"
              : "grid-cols-2 sm:grid-cols-3"
        }`}
      >
        {uniqueIds.map((fid, idx) => (
          <button
            key={fid}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className="group relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-line bg-slate-100 text-left focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--primary-button)]"
          >
            <img
              src={`/api/files/${fid}`}
              alt={`${eventTitle} gallery photo ${idx + 1}`}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              loading="lazy"
            />
            <span className="absolute inset-0 flex items-end justify-end bg-gradient-to-t from-black/35 via-transparent to-transparent p-2.5 opacity-0 transition group-hover:opacity-100">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-[var(--navy)] shadow-xs">
                <Expand className="h-3 w-3" /> View
              </span>
            </span>
          </button>
        ))}
      </div>

      {activeIndex !== null && uniqueIds[activeIndex] ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setActiveIndex(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Event photo viewer"
        >
          <div
            className="relative flex max-h-[90vh] max-w-4xl flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveIndex(null)}
              aria-label="Close photo viewer"
              className="absolute -right-2 -top-11 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-[var(--navy)] shadow-md hover:bg-white transition"
            >
              <X className="h-4 w-4" />
            </button>

            <img
              src={`/api/files/${uniqueIds[activeIndex]}`}
              alt={`${eventTitle} gallery photo ${activeIndex + 1}`}
              className="max-h-[80vh] w-auto max-w-full rounded-2xl border border-white/20 object-contain shadow-2xl"
            />

            {uniqueIds.length > 1 ? (
              <div className="mt-4 flex items-center gap-4 text-xs font-semibold text-white">
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex((activeIndex - 1 + uniqueIds.length) % uniqueIds.length)
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3.5 py-1.5 hover:bg-white/25 transition"
                >
                  <ChevronLeft className="h-4 w-4" /> Prev
                </button>
                <span>
                  {activeIndex + 1} / {uniqueIds.length}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveIndex((activeIndex + 1) % uniqueIds.length)}
                  className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3.5 py-1.5 hover:bg-white/25 transition"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
