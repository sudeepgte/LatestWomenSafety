"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  ChevronDown,
  Stethoscope,
  Scale,
  Dumbbell,
  Sparkles,
  Shield,
  CalendarDays,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ArrowRight,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { MODULES } from "@/config/modules";
import { BrandLogo } from "@/components/common/brand-logo";
import type { PublicUser } from "@/server/auth/session";

const MODULE_NAV_ICONS: Record<string, LucideIcon> = {
  DOCTORS: Stethoscope,
  LAWYERS: Scale,
  FITNESS: Dumbbell,
  GLOW_SPACE: Sparkles,
  MARTIAL_ARTS: Shield,
  EVENTS: CalendarDays,
  ENTREPRENEURS: BriefcaseBusiness,
  INVESTORS: ChartNoAxesCombined,
};

export function PublicNavbar({ user }: { user: PublicUser | null }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  // Scroll detection for enhanced sticky glass effect
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 15);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close menus on route change
  useEffect(() => {
    setMobileOpen(false);
    setServicesOpen(false);
  }, [pathname]);

  const dashboard = user
    ? user.role === "MEMBER"
      ? "/dashboard"
      : user.role === "ADMIN" || user.role === "SUPER_ADMIN"
      ? "/admin/dashboard"
      : user.role === "DOCTOR"
      ? "/doctors/dashboard"
      : "/partner"
    : "";

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-200 border-b ${
        scrolled
          ? "border-slate-200/90 bg-white/95 backdrop-blur-md shadow-xs py-1"
          : "border-slate-200/60 bg-white/80 backdrop-blur-sm py-2"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-6 px-4 md:px-8">
        {/* Brand Logo */}
        <BrandLogo variant="horizontal" priority />

        {/* Desktop Primary Navigation */}
        <nav
          className="hidden items-center gap-7 text-xs font-bold text-slate-700 lg:flex"
          aria-label="Primary Platform Navigation"
        >
          <Link
            href="/"
            className={`transition hover:text-[var(--primary-button)] ${
              pathname === "/" ? "text-[var(--primary-button)] font-extrabold" : ""
            }`}
          >
            Home
          </Link>

          {/* Explore Services Mega Menu Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setServicesOpen(true)}
            onMouseLeave={() => setServicesOpen(false)}
          >
            <button
              type="button"
              className={`inline-flex items-center gap-1 transition hover:text-[var(--primary-button)] py-2 ${
                servicesOpen ? "text-[var(--primary-button)]" : ""
              }`}
              aria-expanded={servicesOpen}
              aria-haspopup="true"
              onClick={() => setServicesOpen((v) => !v)}
            >
              <span>Explore Services</span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${servicesOpen ? "rotate-180" : ""}`} />
            </button>

            {/* Services Mega Menu Popover */}
            {servicesOpen && (
              <div
                className="absolute left-1/2 -translate-x-1/2 top-full w-[640px] rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
                role="menu"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
                      Fight D Fear Ecosystem
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Explore all eight verified empowerment and specialized service verticals.
                    </p>
                  </div>
                  <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-[var(--primary-button)] border border-rose-100">
                    8 Verticals
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {MODULES.map((module) => {
                    const Icon = MODULE_NAV_ICONS[module.key] || ShieldCheck;
                    return (
                      <Link
                        key={module.key}
                        href={module.href}
                        role="menuitem"
                        className="group flex items-start gap-3 rounded-2xl p-2.5 transition hover:bg-rose-50/70 border border-transparent hover:border-rose-100"
                        onClick={() => setServicesOpen(false)}
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700 transition group-hover:bg-[var(--primary-button)] group-hover:text-white shadow-2xs">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div>
                          <span className="block text-xs font-bold text-slate-900 group-hover:text-[var(--primary-button)] transition">
                            {module.title}
                          </span>
                          <span className="block text-[11px] text-slate-500 line-clamp-1 leading-snug">
                            {module.short}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <Link
            href="/about"
            className={`transition hover:text-[var(--primary-button)] ${
              pathname === "/about" ? "text-[var(--primary-button)] font-extrabold" : ""
            }`}
          >
            About Us
          </Link>

          <Link
            href="/contact"
            className={`transition hover:text-[var(--primary-button)] ${
              pathname === "/contact" ? "text-[var(--primary-button)] font-extrabold" : ""
            }`}
          >
            Contact Us
          </Link>
        </nav>

        {/* Right CTA / Auth Controls */}
        <div className="hidden items-center gap-2.5 lg:flex">
          {user ? (
            <Link
              href={dashboard}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold !text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
            >
              <span className="!text-white">Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5 !text-white" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-xl px-3 py-2 text-xs font-bold text-slate-700 hover:text-[var(--primary-button)] hover:bg-slate-50 transition"
              >
                User Login
              </Link>
              <Link
                href="/partner"
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
              >
                Join as Partner
              </Link>
              <Link
                href="/register"
                className="rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold !text-white shadow-xs hover:bg-[var(--primary-button-hover)] active:scale-95 transition"
              >
                <span className="!text-white">Register</span>
              </Link>
            </>
          )}
        </div>

        {/* Mobile Hamburger Button */}
        <button
          className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
          type="button"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-5 space-y-4 lg:hidden shadow-xl animate-in slide-in-from-top-2 duration-150">
          <nav className="grid gap-2 text-xs font-bold text-slate-800" aria-label="Mobile Navigation">
            <Link
              href="/"
              className="p-2 rounded-xl hover:bg-slate-50"
              onClick={() => setMobileOpen(false)}
            >
              Home
            </Link>

            <div className="pt-2 pb-1 border-t border-slate-100">
              <span className="text-[10px] uppercase font-bold text-slate-400 block px-2 mb-1.5">
                Explore Services
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {MODULES.map((m) => {
                  const Icon = MODULE_NAV_ICONS[m.key] || ShieldCheck;
                  return (
                    <Link
                      key={m.key}
                      href={m.href}
                      className="flex items-center gap-2 p-2 rounded-xl hover:bg-rose-50 text-slate-700"
                      onClick={() => setMobileOpen(false)}
                    >
                      <Icon className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                      <span className="text-[11px] font-semibold">{m.short}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            <Link
              href="/about"
              className="p-2 rounded-xl hover:bg-slate-50 border-t border-slate-100"
              onClick={() => setMobileOpen(false)}
            >
              About Us
            </Link>

            <Link
              href="/contact"
              className="p-2 rounded-xl hover:bg-slate-50"
              onClick={() => setMobileOpen(false)}
            >
              Contact Us
            </Link>
          </nav>

          <div className="pt-4 border-t border-slate-100 grid gap-2">
            {user ? (
              <Link
                href={dashboard}
                className="w-full text-center rounded-xl bg-[var(--primary-button)] py-2.5 text-xs font-bold text-white shadow-xs"
                onClick={() => setMobileOpen(false)}
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="w-full text-center rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700"
                  onClick={() => setMobileOpen(false)}
                >
                  User Login
                </Link>
                <Link
                  href="/partner"
                  className="w-full text-center rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700"
                  onClick={() => setMobileOpen(false)}
                >
                  Join as Partner
                </Link>
                <Link
                  href="/users/register"
                  className="w-full text-center rounded-xl bg-[var(--primary-button)] py-2.5 text-xs font-bold text-white shadow-xs"
                  onClick={() => setMobileOpen(false)}
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
