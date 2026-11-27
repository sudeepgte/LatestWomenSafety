import Link from "next/link";
import { BrandLogo } from "@/components/common/brand-logo";
import { ShieldCheck, Lock, CheckCircle2, Stethoscope, Sparkles } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-[#f8fafc] lg:grid-cols-12">
      {/* 1. LEFT EDITORIAL BRANDING PANEL (45% Width on Desktop) - Navy & Rose Palette (NO PURPLE) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#0f172a] p-12 text-white lg:col-span-5 lg:flex xl:p-16">
        {/* Subtle radial rose ambient glow (Strictly Rose & Navy, zero purple/violet) */}
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-[#f43f5e]/15 blur-3xl" />
        <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-[#e11d48]/10 blur-3xl" />

        {/* Brand Header */}
        <div className="relative z-10">
          <BrandLogo variant="auth" priority />
        </div>

        {/* Hero Value Proposition */}
        <div className="relative z-10 max-w-md my-auto py-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-[#fecdd3] backdrop-blur-xs">
            <Sparkles className="h-3.5 w-3.5 text-[#f43f5e]" />
            <span>Dedicated Women Healthcare & Safety Network</span>
          </div>

          <h2 className="mt-6 text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:leading-[1.18]">
            Empower Through Clinical Expertise.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-white/80">
            Join a verified collective of women healthcare professionals and members dedicated to accessible, confidential, and compassionate healthcare.
          </p>

          <ul className="mt-8 space-y-4 text-xs font-medium text-white/90">
            <li className="flex items-center gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[var(--primary-button)]/20 text-[#fecdd3]">
                <CheckCircle2 className="h-4 w-4" />
              </span>
              <span>100% Medical Council & Government Credential Verification</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[var(--primary-button)]/20 text-[#fecdd3]">
                <Lock className="h-4 w-4" />
              </span>
              <span>Private Encrypted Clinical Consultations & Digital Prescriptions</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[var(--primary-button)]/20 text-[#fecdd3]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <span>Direct Schedule Sync with Zero Double-Booking Conflicts</span>
            </li>
          </ul>
        </div>

        {/* Footer Note */}
        <div className="relative z-10 border-t border-white/10 pt-6 flex items-center justify-between text-xs text-white/60">
          <span>Fight D Fear Ecosystem</span>
          <span className="text-[11px]">Protected by End-to-End Encryption</span>
        </div>
      </aside>

      {/* 2. RIGHT INTERACTIVE AUTHENTICATION WORKSPACE (55% Width on Desktop) */}
      <main className="flex items-center justify-center p-4 sm:p-8 lg:col-span-7 lg:p-12">
        <div className="surface w-full max-w-[500px] p-6 sm:p-10 shadow-lg">
          {/* Mobile-Only Header */}
          <div className="mb-6 lg:hidden">
            <BrandLogo variant="horizontal" />
          </div>

          <div>{children}</div>
        </div>
      </main>
    </div>
  );
}
