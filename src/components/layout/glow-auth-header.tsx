"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandLogo } from "@/components/common/brand-logo";

export function GlowAuthHeader() {
  const pathname = usePathname();
  const register = pathname.startsWith("/salons/register");
  return (
    <header className="sticky top-0 z-40 border-b border-[#e2e8f0] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        <BrandLogo variant="horizontal" href="/" iconSize={30} priority />
        <Link href={register ? "/salons/login" : "/salons/register"} className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2 text-sm font-semibold text-[#e11d48]">
          {register ? "Sign In" : "Register Account"}
        </Link>
      </div>
    </header>
  );
}
