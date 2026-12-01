import Link from "next/link";
import { MODULES } from "@/config/modules";
import { PublicNavbar } from "@/components/navigation/public-navbar";
import { BrandLogo } from "@/components/common/brand-logo";
import { ShieldCheck, PhoneCall, Heart, ArrowUpRight } from "lucide-react";
import type { PublicUser } from "@/server/auth/session";

export function PublicChrome({ user, children }: { user: PublicUser | null; children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc]">
      {process.env.APP_ENV === "development" ? (
        <div className="bg-[#0f172a] px-4 py-2 text-center text-xs font-medium text-white/90 border-b border-white/10">
          Development environment. Profiles marked Demo are fictional test records.
        </div>
      ) : null}
      <PublicNavbar user={user} />
      <main className="flex-1">{children}</main>
      
      {/* PREMIUM ENTERPRISE FOOTER */}
      <footer className="border-t border-[#1e293b] bg-[#0f172a] text-white">
        <div className="mx-auto max-w-[1440px] px-4 pt-16 pb-12 md:px-8">
          <div className="grid gap-12 lg:grid-cols-12">
            {/* Brand and Mission Column */}
            <div className="lg:col-span-4">
              <BrandLogo variant="footer" />
              <p className="mt-4 text-sm leading-relaxed text-slate-400 max-w-sm">
                Fight D Fear is India’s integrated digital ecosystem empowering women through verified
                healthcare, licensed legal guidance, certified fitness, and 24/7 safety dispatch.
              </p>

              {/* Emergency Hotline Quick Access */}
              <div className="mt-6 flex flex-col gap-2 rounded-xl border border-white/10 bg-white/5 p-4 max-w-sm">
                <div className="flex items-center gap-2 text-xs font-bold text-[#fecdd3] uppercase tracking-wider">
                  <PhoneCall className="h-3.5 w-3.5 text-[#f43f5e]" />
                  <span>24/7 National Emergency</span>
                </div>
                <div className="flex items-center gap-3 mt-1 text-sm font-semibold">
                  <a href="tel:112" className="text-white hover:text-[#f43f5e] transition">
                    Police: 112
                  </a>
                  <span className="text-slate-600">·</span>
                  <a href="tel:1091" className="text-white hover:text-[#f43f5e] transition">
                    Women Helpline: 1091
                  </a>
                </div>
              </div>
            </div>

            {/* Eight Modules Column */}
            <div className="lg:col-span-3 sm:col-span-6">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Integrated Modules
              </p>
              <ul className="mt-4 space-y-2.5 text-sm">
                {MODULES.map((module) => (
                  <li key={module.key}>
                    <Link
                      href={module.href}
                      className="text-slate-300 hover:text-white transition flex items-center gap-1 group"
                    >
                      <span className="group-hover:translate-x-0.5 transition-transform">
                        {module.title}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Partners & Professionals Column */}
            <div className="lg:col-span-3 sm:col-span-6">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                For Verified Partners
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
                <li>
                  <Link href="/partner" className="hover:text-white transition flex items-center gap-1">
                    <span>Partner Program Overview</span>
                    <ArrowUpRight className="h-3 w-3 text-slate-500" />
                  </Link>
                </li>
                <li>
                  <Link href="/doctors/login" className="hover:text-white transition">
                    Doctor Portal Sign In
                  </Link>
                </li>
                <li>
                  <Link href="/lawyer/login" className="hover:text-white transition">
                    Advocate Portal Sign In
                  </Link>
                </li>
                <li>
                  <Link href="/fitness/trainer/dashboard" className="hover:text-white transition">
                    Coach Studio Sign In
                  </Link>
                </li>
                <li>
                  <Link href="/salons/login" className="hover:text-white transition">
                    Wellness Salon Login
                  </Link>
                </li>
                <li>
                  <Link href="/admin/login" className="hover:text-white transition text-slate-400">
                    Administrator Access
                  </Link>
                </li>
              </ul>
            </div>

            {/* Trust, Legal & Security Column */}
            <div className="lg:col-span-2 sm:col-span-6">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Trust & Legal
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
                <li>
                  <Link href="/about" className="hover:text-white transition">
                    About Fight D Fear
                  </Link>
                </li>
                <li>
                  <Link href="/faq" className="hover:text-white transition">
                    Platform FAQ
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-white transition">
                    Terms & Conditions
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="hover:text-white transition">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href="/support" className="hover:text-white transition">
                    Help & Support
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="mt-14 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <p>© {new Date().getFullYear()} Fight D Fear. All rights reserved. Made for women empowerment.</p>
            <div className="flex items-center gap-6">
              <span className="flex items-center gap-1.5 text-slate-400">
                <ShieldCheck className="h-4 w-4 text-[#f43f5e]" /> End-to-End Encrypted Data
              </span>
              <span className="flex items-center gap-1.5 text-slate-400">
                <Heart className="h-3.5 w-3.5 text-[#f43f5e]" /> India First Initiative
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
