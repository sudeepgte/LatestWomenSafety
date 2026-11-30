"use client";

export function HeroBackgroundArtwork() {
  return (
    <div
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* 1. Ambient Rose Glow Spheres */}
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 h-[520px] w-[860px] rounded-full bg-gradient-to-b from-rose-100/50 via-rose-50/30 to-transparent blur-3xl opacity-80" />
      <div className="absolute top-1/4 -right-24 h-96 w-96 rounded-full bg-gradient-to-br from-rose-200/30 via-rose-50/20 to-transparent blur-2xl opacity-60" />
      <div className="absolute top-1/3 -left-32 h-96 w-96 rounded-full bg-gradient-to-tr from-rose-100/40 via-white to-transparent blur-2xl opacity-70" />

      {/* 2. Micro Geometric Grid Pattern */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.35]"
        xmlns="http://www.w3.org/2000/svg"
        width="100%"
        height="100%"
      >
        <defs>
          <pattern
            id="fdfGridPattern"
            width="48"
            height="48"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="24" cy="24" r="0.75" fill="#F43F5E" opacity="0.45" />
            <path
              d="M 48 0 L 0 0 0 48"
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="0.5"
              strokeDasharray="2 6"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#fdfGridPattern)" />
      </svg>

      {/* 3. Floating Kinetic Geometric Elements (Abstract Floating CSS Rings) */}
      <div className="absolute top-16 left-[10%] h-32 w-32 rounded-full border border-rose-200/50 animate-[spin_45s_linear_infinite]" />
      <div className="absolute top-48 right-[12%] h-48 w-48 rounded-full border border-dashed border-rose-200/60 animate-[spin_60s_linear_infinite_reverse]" />
      <div className="absolute bottom-20 left-[20%] h-24 w-24 rounded-full border border-slate-200/70" />
    </div>
  );
}
