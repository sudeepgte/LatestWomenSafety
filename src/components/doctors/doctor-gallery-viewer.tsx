"use client";

import { useState } from "react";
import { Building2, ChevronLeft, ChevronRight, Star, X } from "lucide-react";

type GalleryItem = {
  fileId: string;
  cover?: boolean;
  caption?: string;
};

export function DoctorGalleryViewer({
  images,
  clinicName,
}: {
  images: GalleryItem[];
  clinicName: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (!images || images.length === 0) return null;

  const coverIndex = Math.max(
    0,
    images.findIndex((img) => img.cover),
  );
  const coverImage = images[coverIndex];

  return (
    <article className="surface p-6 shadow-sm md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-[var(--primary-button)]" />
          <h2 className="text-lg font-bold text-[var(--navy)]">Hospital / Clinic Gallery</h2>
        </div>
        <span className="rounded-full bg-[var(--rose-soft)] px-3 py-1 text-xs font-semibold text-[var(--primary-button)]">
          {images.length} {images.length === 1 ? "photo" : "photos"}
        </span>
      </div>

      {/* Selected Cover Image */}
      <button
        type="button"
        onClick={() => setActiveIndex(coverIndex)}
        className="group relative mt-4 block w-full overflow-hidden rounded-2xl border border-line bg-slate-100 text-left"
      >
        <img
          src={`/api/files/${coverImage.fileId}`}
          alt={coverImage.caption || `${clinicName} cover photo`}
          className="h-64 w-full object-cover transition duration-300 group-hover:scale-[1.01] sm:h-72"
        />
        <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-[var(--primary-button)] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
          <Star className="h-3 w-3 fill-white" />
          Cover Photo
        </span>
      </button>

      {/* Responsive Image Grid */}
      {images.length > 1 ? (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {images.map((img, idx) => (
            <button
              key={img.fileId}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`group relative overflow-hidden rounded-xl border bg-slate-100 transition ${
                idx === coverIndex
                  ? "border-[var(--primary-button)] ring-1 ring-[var(--rose-border)]"
                  : "border-line hover:border-[var(--rose-border)]"
              }`}
            >
              <img
                src={`/api/files/${img.fileId}`}
                alt={img.caption || `${clinicName} gallery photo ${idx + 1}`}
                className="aspect-video w-full object-cover transition duration-200 group-hover:scale-[1.03]"
              />
            </button>
          ))}
        </div>
      ) : null}

      {/* Click-to-Preview Modal Viewer */}
      {activeIndex !== null && images[activeIndex] ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Clinic gallery image preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/85 p-4 backdrop-blur-xs"
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="relative w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="text-xs font-bold text-[var(--navy)]">
                {clinicName} · Photo {activeIndex + 1} of {images.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label="Close gallery preview"
                className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-[var(--navy)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative flex items-center justify-center bg-slate-950">
              <img
                src={`/api/files/${images[activeIndex].fileId}`}
                alt={images[activeIndex].caption || `${clinicName} photo ${activeIndex + 1}`}
                className="max-h-[70vh] w-full object-contain"
              />
              {images.length > 1 ? (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() =>
                      setActiveIndex((prev) =>
                        prev === null ? 0 : (prev - 1 + images.length) % images.length,
                      )
                    }
                    className="absolute left-3 rounded-full bg-white/90 p-2 text-[var(--navy)] shadow-md transition hover:bg-white"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() =>
                      setActiveIndex((prev) =>
                        prev === null ? 0 : (prev + 1) % images.length,
                      )
                    }
                    className="absolute right-3 rounded-full bg-white/90 p-2 text-[var(--navy)] shadow-md transition hover:bg-white"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </article>
  );
}
