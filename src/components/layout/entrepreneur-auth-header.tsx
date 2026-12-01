"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandLogo } from "@/components/common/brand-logo";

export function EntrepreneurAuthHeader() {
  const pathname = usePathname();
  const isRegister = pathname === "/entrepreneur/register";

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8EAF0] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
        <BrandLogo variant="horizontal" href="/" iconSize={30} priority />
        <nav className="flex items-center gap-2 sm:gap-3" aria-label="Entrepreneur authentication navigation">
          <Link
            href="/"
            className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-[#E8EAF0] bg-white px-3.5 text-xs sm:text-sm font-semibold text-[#172033] transition hover:bg-[#F8FAFC]"
          >
            Home
          </Link>
          {isRegister ? (
            <Link
              href="/entrepreneur/login"
              className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-[#fecdd3] bg-[#FFF1F5] px-3.5 text-xs sm:text-sm font-semibold text-[#E91E63] transition hover:bg-[#ffe4e6]"
            >
              Sign In
            </Link>
          ) : (
            <Link
              href="/entrepreneur/register"
              className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-[#fecdd3] bg-[#FFF1F5] px-3.5 text-xs sm:text-sm font-semibold text-[#E91E63] transition hover:bg-[#ffe4e6]"
            >
              Register
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
