"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandLogo } from "@/components/common/brand-logo";

export function InvestorAuthHeader() {
  const pathname = usePathname();
  const isRegister = pathname === "/investor/register";

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
        <BrandLogo variant="horizontal" href="/" iconSize={30} priority />
        <nav className="flex shrink-0 items-center gap-2 sm:gap-3" aria-label="Investor authentication navigation">
          <Link
            href="/"
            className="inline-flex min-h-[38px] shrink-0 whitespace-nowrap items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs sm:text-sm font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC]"
          >
            Home
          </Link>
          {isRegister ? (
            <Link
              href="/investor/login"
              className="inline-flex min-h-[38px] shrink-0 whitespace-nowrap items-center justify-center rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 text-xs sm:text-sm font-semibold text-[#E11D48] transition hover:bg-[#FFE4E6]"
            >
              Sign In
            </Link>
          ) : (
            <Link
              href="/investor/register"
              className="inline-flex min-h-[38px] shrink-0 whitespace-nowrap items-center justify-center rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 text-xs sm:text-sm font-semibold text-[#E11D48] transition hover:bg-[#FFE4E6]"
            >
              Register
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
