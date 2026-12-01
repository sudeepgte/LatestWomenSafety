"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Award,
  Dumbbell,
  Activity,
  Bell,
  CalendarDays,
  CircleUser,
  ClipboardList,
  Clock3,
  FileEdit,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  Menu,
  MessageSquare,
  PanelLeft,
  PlusSquare,
  Receipt,
  Shield,
  ShieldCheck,
  Star,
  Stethoscope,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { LogoutButton } from "@/components/forms/logout-button";
import { NotificationBell } from "@/components/navigation/notification-bell";
import { BrandLogo } from "@/components/common/brand-logo";

export type NavItem = { href: string; label: string; icon?: string; badge?: number };
export type NavGroup = { label: string; items: NavItem[] };

const ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  profile: CircleUser,
  verification: ShieldCheck,
  appointments: ClipboardList,
  calendar: CalendarDays,
  availability: Clock3,
  patients: Users,
  consultations: Stethoscope,
  prescriptions: ClipboardList,
  messages: MessageSquare,
  earnings: Wallet,
  transactions: Receipt,
  reviews: Star,
  notifications: Bell,
  support: LifeBuoy,
  createEvent: PlusSquare,
  drafts: FileEdit,
  sessions: CalendarDays,
  classes: Dumbbell,
  packages: Wallet,
  attendance: ClipboardList,
  progress: Activity,
  shield: Shield,
  students: Users,
  grading: Award,
};

function isActive(pathname: string, href: string) {
  if (
    href === "/doctors/dashboard" ||
    href === "/admin/dashboard" ||
    href === "/dashboard" ||
    href === "/partner" ||
    href === "/women-events/organizer/dashboard" ||
    href === "/fitness/trainer/dashboard" ||
    href === "/centres/dashboard"
  ) {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DashboardShell({
  homeHref,
  name,
  roleLabel,
  brandSubtitle,
  avatarUrl,
  links,
  groups,
  lockedHrefs,
  headerExtra,
  sidebarExtra,
  logoutRedirect,
  children,
}: {
  homeHref: string;
  name: string;
  roleLabel: string;
  brandSubtitle?: string;
  avatarUrl?: string | null;
  links: NavItem[];
  groups?: NavGroup[];
  lockedHrefs?: string[];
  headerExtra?: React.ReactNode;
  sidebarExtra?: React.ReactNode;
  logoutRedirect?: string;
  children: React.ReactNode;
}) {
  const lockedSet = new Set(lockedHrefs || []);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lockNotice, setLockNotice] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const sections = groups?.length ? groups : [{ label: "", items: links }];
  const current = sections.flatMap((section) => section.items).find((item) => isActive(pathname, item.href));
  const mark = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="min-h-screen bg-[var(--bg-page)] lg:flex">
      {open ? <button className="fixed inset-0 z-30 bg-[#0f172a]/40 lg:hidden" type="button" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}
      <aside
        className={`${open ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-40 flex w-[232px] flex-col border-r border-line bg-white transition-transform duration-200 lg:sticky lg:top-0 lg:shrink-0 lg:translate-x-0 ${collapsed ? "lg:w-[72px]" : "lg:w-[232px]"}`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line px-3">
          <BrandLogo
            variant={collapsed ? "icon" : "sidebar"}
            iconSize={24}
            href={homeHref}
            subtitle={brandSubtitle || (homeHref === "/doctors/dashboard" ? "Doctor Portal" : undefined)}
          />
          <button className="hidden h-8 w-8 place-items-center rounded-lg text-[var(--text-gray)] hover:bg-[var(--bg-page)] lg:grid" type="button" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed((value) => !value)}>
            <PanelLeft className="h-4 w-4" />
          </button>
        </div>
        <nav className="overflow-y-auto px-2.5 py-2" aria-label="Workspace">
          {sections.map((section) => (
            <div key={section.label || "menu"} className="mb-2">
              {section.label && !collapsed ? <p className="px-2.5 pb-0.5 text-[10px] font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">{section.label}</p> : null}
              <div className="grid gap-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon ? ICONS[item.icon] : null;
                  const active = isActive(pathname, item.href);
                  const isLocked = lockedSet.has(item.href);
                  if (isLocked) {
                    return (
                      <button
                        key={item.href + item.label}
                        type="button"
                        title="Available after administrator approval"
                        onClick={() => setLockNotice(true)}
                        className="flex min-h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 text-left text-sm font-medium text-[var(--text-muted)] opacity-70"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          {Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
                          <span className={collapsed ? "lg:sr-only" : "truncate"}>{item.label}</span>
                        </span>
                        {!collapsed ? <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
                      </button>
                    );
                  }
                  return (
                    <Link
                      key={item.href + item.label}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      title={item.label}
                      className={`flex min-h-9 items-center gap-2.5 rounded-xl px-3 text-sm font-medium ${active ? "bg-[var(--rose-soft)] text-[var(--primary-button)]" : "text-[var(--text-dark)] hover:bg-[var(--bg-page)]"}`}
                      onClick={() => setOpen(false)}
                    >
                      {Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
                      <span className={collapsed ? "lg:sr-only" : ""}>{item.label}</span>
                      {!collapsed && item.badge ? <span className="ml-auto rounded-full bg-[var(--rose-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--primary-button)]">{item.badge}</span> : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        {sidebarExtra && !collapsed && (
          <div className="shrink-0 px-2.5 py-1.5 border-t border-line/60">
            {sidebarExtra}
          </div>
        )}
        <div className="shrink-0 border-t border-line p-2.5">
          <div className={`mb-2.5 flex items-center gap-3 rounded-xl px-2 py-1.5 ${collapsed ? "lg:justify-center" : ""}`}>
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={name}
                className="h-9 w-9 shrink-0 rounded-full border border-line object-cover"
              />
            ) : (
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--navy)] text-xs font-bold text-white">{mark || "F"}</span>
            )}
            <span className={collapsed ? "min-w-0 lg:sr-only" : "min-w-0"}>
              <span className="block truncate text-sm font-semibold text-[var(--navy)]">{name}</span>
              <span className="block truncate text-xs text-muted">{roleLabel}</span>
            </span>
          </div>
          <LogoutButton
            className="w-full"
            redirectTo={logoutRedirect || (homeHref === "/doctors/dashboard" ? "/doctors/login?signedOut=1" : "/")}
          />
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-white/95 px-4 backdrop-blur lg:px-8">
          <button className="grid h-11 w-11 place-items-center rounded-xl border border-line lg:hidden" type="button" aria-expanded={open} aria-label="Open menu" onClick={() => setOpen((value) => !value)}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[var(--navy)]">{current?.label || roleLabel}</p>
            <p className="truncate text-xs text-muted">{roleLabel}</p>
          </div>
          {headerExtra}
          <div className="ml-auto"><NotificationBell /></div>
        </header>
        <div className="px-4 py-6 lg:px-8 lg:py-8">{children}</div>
      </div>
      {lockNotice ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/45 p-4" role="dialog" aria-modal="true" aria-labelledby="lock-title">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 id="lock-title" className="text-lg font-bold text-[#0f172a]">Verification required</h2>
            <p className="mt-2 text-sm leading-6 text-[#334155]">This workspace stays locked until an administrator approves the profile. You can still complete your profile and review the submitted application.</p>
            <button type="button" className="mt-5 rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white" onClick={() => setLockNotice(false)}>Close</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
