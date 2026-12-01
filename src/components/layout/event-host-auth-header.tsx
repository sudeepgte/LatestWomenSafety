"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandLogo } from "@/components/common/brand-logo";

export function EventHostAuthHeader() {
  const pathname = usePathname();
  const isRegister = pathname === "/women-events/host/register";

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-color)] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
        <BrandLogo variant="horizontal" href="/" iconSize={30} priority />
        <nav className="flex items-center gap-2 sm:gap-3" aria-label="Event host authentication navigation">
          <Link
            href="/"
            className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-[var(--border-color)] bg-white px-3.5 text-xs sm:text-sm font-semibold text-[var(--navy)] transition hover:bg-[var(--bg-page)]"
          >
            Home
          </Link>
          {isRegister ? (
            <Link
              href="/women-events/host/login"
              className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[var(--rose-light)] border border-[var(--rose-border)] px-3.5 text-xs sm:text-sm font-semibold text-[var(--primary-button)] transition hover:bg-[#fecdd3]/70"
            >
              Event Host Login
            </Link>
          ) : (
            <Link
              href="/women-events/host/register"
              className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[var(--rose-light)] border border-[var(--rose-border)] px-3.5 text-xs sm:text-sm font-semibold text-[var(--primary-button)] transition hover:bg-[#fecdd3]/70"
            >
              Create an account
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
