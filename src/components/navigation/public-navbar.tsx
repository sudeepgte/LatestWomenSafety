"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { MODULES } from "@/config/modules";
import { ModuleIcon } from "@/components/common/module-icon";
import { BrandLogo } from "@/components/common/brand-logo";
import type { PublicUser } from "@/server/auth/session";

export function PublicNavbar({ user }: { user: PublicUser | null }) {
  const [open, setOpen] = useState(false);
  const [explore, setExplore] = useState(false);
  const dashboard = user ? (user.role === "MEMBER" ? "/dashboard" : user.role === "ADMIN" || user.role === "SUPER_ADMIN" ? "/admin/dashboard" : "/partner") : "";
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-[1440px] items-center gap-6 px-4 md:px-8">
        <BrandLogo variant="horizontal" priority />
        <nav className="hidden items-center gap-6 text-sm font-medium text-[var(--text-dark)] lg:flex" aria-label="Primary">
          <Link href="/">Home</Link>
          <div className="relative" onMouseLeave={() => setExplore(false)}>
            <button type="button" className="font-medium" aria-expanded={explore} aria-haspopup="true" onClick={() => setExplore((value) => !value)}>Explore Services</button>
            {explore ? (
              <div className="absolute left-0 top-8 grid w-[420px] grid-cols-1 gap-1 rounded-2xl border border-line bg-white p-2 shadow-[var(--shadow-md)]" role="menu">
                {MODULES.map((module) => (
                  <Link key={module.key} href={module.href} className="flex gap-3 rounded-xl px-3 py-2 hover:bg-[var(--rose-soft)]" role="menuitem" onClick={() => setExplore(false)}>
                    <span className="icon-tile h-9 w-9"><ModuleIcon moduleKey={module.key} className="h-4 w-4" /></span>
                    <span>
                      <span className="block text-sm font-semibold text-[var(--navy)]">{module.title}</span>
                      <span className="block text-xs text-muted">{module.short}</span>
                    </span>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
          <Link href="/about">About Us</Link>
          <Link href="/contact">Contact Us</Link>
        </nav>
        <div className="ml-auto hidden items-center gap-3 lg:flex">
          {user ? <Link className="bg-brand" href={dashboard}>Dashboard</Link> : (
            <>
              <Link className="rounded-xl px-3 py-2 text-sm font-semibold" href="/login">User Login</Link>
              <Link className="rounded-xl border border-line px-3 py-2 text-sm font-semibold" href="/partner">Join as Partner</Link>
              <Link className="bg-brand" href="/users/register">Register</Link>
            </>
          )}
        </div>
        <button className="ml-auto grid h-11 w-11 place-items-center rounded-xl border border-line lg:hidden" type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open ? (
        <nav className="grid gap-2 border-t border-line px-4 py-4 text-sm lg:hidden" aria-label="Mobile">
          <Link href="/">Home</Link>
          {MODULES.map((module) => <Link key={module.key} href={module.href}>{module.title}</Link>)}
          <Link href="/about">About Us</Link>
          <Link href="/contact">Contact Us</Link>
          {user ? <Link href={dashboard}>Dashboard</Link> : <><Link href="/login">User Login</Link><Link href="/partner">Join as Partner</Link><Link href="/users/register">Register</Link></>}
        </nav>
      ) : null}
    </header>
  );
}
