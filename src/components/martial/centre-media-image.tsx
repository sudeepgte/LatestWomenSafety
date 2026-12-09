"use client";

import { useEffect, useRef, useState } from "react";

function initialsFor(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (name.trim().slice(0, 2) || "MA").toUpperCase();
}

export function CentreCoverBanner({ fileId, name }: { fileId: string | null; name: string }) {
  const [broken, setBroken] = useState(!fileId);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setBroken(!fileId);
  }, [fileId]);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth === 0) {
      setBroken(true);
    }
  }, [fileId]);

  return (
    <div className="relative h-56 w-full overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#0f172a,#881337,#e11d48)] sm:h-64">
      {!broken && fileId ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={imgRef}
          alt={name}
          src={`/api/media/${fileId}`}
          onError={() => setBroken(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-end bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.16),transparent_55%)] p-6">
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-white/90 backdrop-blur-xs">
            Verified Martial Arts Academy
          </span>
        </div>
      )}
    </div>
  );
}

export function CentreProfileLogo({ fileId, name }: { fileId: string | null; name: string }) {
  const [broken, setBroken] = useState(!fileId);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setBroken(!fileId);
  }, [fileId]);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth === 0) {
      setBroken(true);
    }
  }, [fileId]);

  return (
    <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-[#fecdd3] bg-gradient-to-br from-[#ffe4e6] to-[#fff1f2] text-2xl font-black text-[#e11d48] shadow-xs">
      {!broken && fileId ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={imgRef}
          alt={name}
          src={`/api/media/${fileId}`}
          onError={() => setBroken(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{initialsFor(name)}</span>
      )}
    </div>
  );
}

export function CentreGalleryImage({ fileId, alt }: { fileId: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth === 0) {
      setBroken(true);
    }
  }, [fileId]);

  if (broken) return null;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      alt={alt}
      src={`/api/media/${fileId}`}
      onError={() => setBroken(true)}
      className="h-36 w-full rounded-2xl border border-[#e2e8f0] object-cover shadow-xs"
    />
  );
}
