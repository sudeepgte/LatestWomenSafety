"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Award,
  ChevronDown,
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
  Scale,
  Shield,
  ShieldCheck,
  Star,
  Sparkles,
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
  matters: Scale,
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
  sparkles: Sparkles,
  services: Sparkles,
};

function isActive(pathname: string, href: string) {
  if (
    href === "/doctors/dashboard" ||
    href === "/lawyer/dashboard" ||
    href === "/admin/dashboard" ||
    href === "/dashboard" ||
    href === "/partner" ||
    href === "/women-events/organizer/dashboard" ||
    href === "/fitness/trainer/dashboard" ||
    href === "/salons/dashboard" ||
    href === "/entrepreneur/dashboard" ||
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
  sidebarRoleLabel,
  brandSubtitle,
  avatarUrl,
  links,
  groups,
  lockedHrefs,
  headerExtra,
  sidebarExtra,
  logoutRedirect,
  breadcrumbs,
  autoBreadcrumb,
  headerTitle,
  profileHref,
  badgeMap,
  appearance = "default",
  children,
}: {
  homeHref: string;
  name: string;
  roleLabel: string;
  sidebarRoleLabel?: string;
  brandSubtitle?: string;
  avatarUrl?: string | null;
  links: NavItem[];
  groups?: NavGroup[];
  lockedHrefs?: string[];
  headerExtra?: React.ReactNode;
  sidebarExtra?: React.ReactNode;
  logoutRedirect?: string;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  autoBreadcrumb?: boolean;
  headerTitle?: string;
  profileHref?: string;
  badgeMap?: Record<string, number>;
  appearance?: "default" | "events";
  children: React.ReactNode;
}) {
  const lockedSet = new Set(lockedHrefs || []);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lockNotice, setLockNotice] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const eventsChrome = appearance === "events";

  useEffect(() => {
    if (!eventsChrome) return;
    setCollapsed(window.localStorage.getItem("fdf-events-sidebar-collapsed") === "1");
    const stored = window.sessionStorage.getItem("fdf-events-nav-scroll");
    if (navRef.current && stored) navRef.current.scrollTop = Number(stored) || 0;
  }, [eventsChrome]);

  function toggleCollapsed() {
    setCollapsed((value) => {
      const next = !value;
      if (eventsChrome) window.localStorage.setItem("fdf-events-sidebar-collapsed", next ? "1" : "0");
      return next;
    });
  }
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
        className={`${open ? "translate-x-0" : "-translate-x-full"} fixed top-0 left-0 z-40 flex h-screen flex-col border-r border-[#E8EAF0] bg-white shadow-lg transition-[width,transform] duration-200 lg:sticky lg:top-0 lg:self-start lg:shrink-0 lg:translate-x-0 lg:shadow-none ${
          `w-[236px] rounded-br-2xl border-b lg:rounded-none lg:border-b-0 ${collapsed ? "lg:w-[72px]" : "lg:w-[236px]"}`
        }`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between gap-1 border-b border-[#E8EAF0] px-3.5">
            <BrandLogo
              variant={collapsed ? "icon" : "sidebar"}
              iconSize={24}
              href={homeHref}
              subtitle={
                brandSubtitle ||
                (homeHref === "/doctors/dashboard"
                  ? "Doctor Portal"
                  : homeHref.startsWith("/lawyer")
                    ? "Lawyer Portal"
                    : eventsChrome
                      ? "Women Events"
                      : undefined)
              }
            />
          <button
            className="hidden h-8 w-8 place-items-center rounded-md border border-transparent text-[#64748B] transition hover:border-[#E2E8F0] hover:bg-[#F8FAFC] lg:grid"
            type="button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={toggleCollapsed}
          >
            <PanelLeft className="h-4 w-4" />
          </button>
        </div>
        <nav
          ref={navRef}
          className="min-h-0 flex-1 overflow-y-auto px-3 py-3"
          aria-label="Workspace"
          onScroll={(event) => {
            if (eventsChrome) window.sessionStorage.setItem("fdf-events-nav-scroll", String(event.currentTarget.scrollTop));
          }}
        >
          {sections.map((section) => (
            <div key={section.label || "menu"} className="mb-3 last:mb-0">
              {section.label && !collapsed ? (
                <p className="px-2.5 pb-1 text-[10px] font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                  {section.label}
                </p>
              ) : null}
              <div className="grid gap-1.5">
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
                        <span className="flex min-w-0 items-center gap-2">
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
                      className={`relative flex min-h-9 items-center gap-2.5 rounded-xl px-3 text-sm transition-colors duration-200 ${collapsed ? "lg:justify-center lg:px-0" : ""} ${
                        active
                          ? "bg-[#FFF1F5] font-semibold text-[#E91E63]"
                          : "font-medium text-[#172033] hover:bg-[#F8FAFC] hover:text-[#E91E63]"
                      }`}
                      onClick={() => setOpen(false)}
                    >
                      {Icon ? (
                        <Icon
                          className={`h-4 w-4 shrink-0 ${active ? "text-[#E91E63]" : "text-[#64748B]"}`}
                          aria-hidden="true"
                        />
                      ) : null}
                      <span className={collapsed ? "lg:sr-only" : "truncate"}>{item.label}</span>
                      {!collapsed && ((badgeMap?.[item.href] ?? item.badge) || 0) > 0 ? (
                        <span className="ml-auto rounded-full bg-[#FFF1F5] px-2 py-0.5 text-[10px] font-bold text-[#E91E63]">
                          {badgeMap?.[item.href] ?? item.badge}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        {sidebarExtra && !collapsed && (
          <div className="shrink-0 px-3 py-2 border-t border-[#E8EAF0]/70">
            {sidebarExtra}
          </div>
        )}
        <div className="shrink-0 border-t border-[#E8EAF0] p-3">
          <div className={`mb-2.5 flex items-center gap-3 rounded-xl px-2 py-1.5 ${collapsed ? "lg:justify-center" : ""}`}>
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={name}
                className="h-9 w-9 shrink-0 rounded-full border border-[#E8EAF0] object-cover"
              />
            ) : (
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#172033] text-xs font-bold text-white">{mark || "F"}</span>
            )}
            <span className={collapsed ? "min-w-0 lg:sr-only" : "min-w-0"}>
              <span className="block truncate text-sm font-semibold text-[#172033]">{name}</span>
              <span className="block truncate text-xs text-[#64748B]">{sidebarRoleLabel || roleLabel}</span>
              {eventsChrome && profileHref && !collapsed ? (
                <Link href={profileHref} className="mt-0.5 inline-block text-xs font-semibold text-[#E11D48] hover:underline">
                  View Profile
                </Link>
              ) : null}
            </span>
          </div>
          <div className={eventsChrome && collapsed ? "lg:[&_span]:hidden" : undefined}>
            <LogoutButton
              className="w-full"
              redirectTo={logoutRedirect || (homeHref === "/doctors/dashboard" ? "/doctors/login?signedOut=1" : "/")}
            />
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-white/95 px-4 backdrop-blur lg:px-8">
          <button className="grid h-11 w-11 place-items-center rounded-xl border border-line lg:hidden" type="button" aria-expanded={open} aria-label="Open menu" onClick={() => setOpen((value) => !value)}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <div className="min-w-0">
            {(() => {
              const resolvedBreadcrumbs = autoBreadcrumb && breadcrumbs?.length
                ? [...breadcrumbs, { label: current?.label || "Dashboard" }]
                : breadcrumbs;
              const resolvedTitle =
                autoBreadcrumb && current?.label && current.label !== "Dashboard"
                  ? current.label
                  : headerTitle || current?.label || roleLabel;
              return (
                <>
                  {resolvedBreadcrumbs?.length ? (
                    <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-[11px] text-muted sm:flex">
                      {resolvedBreadcrumbs.map((crumb, idx) => (
                        <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5">
                          {idx > 0 ? <span aria-hidden="true">/</span> : null}
                          {crumb.href ? (
                            <Link href={crumb.href} className="hover:text-[var(--primary-button)] hover:underline">
                              {crumb.label}
                            </Link>
                          ) : (
                            <span className="font-semibold text-[var(--navy)]">{crumb.label}</span>
                          )}
                        </span>
                      ))}
                    </nav>
                  ) : null}
                  <p className="truncate text-base font-bold text-[var(--navy)]">{resolvedTitle}</p>
                  {!resolvedBreadcrumbs?.length ? <p className="truncate text-xs text-muted">{roleLabel}</p> : null}
                </>
              );
            })()}
          </div>
          {headerExtra}
          <div className="ml-auto flex items-center gap-2.5">
            <NotificationBell
              notificationsHref={homeHref.startsWith("/lawyer") ? "/lawyer/dashboard/notifications" : undefined}
            />
            {profileHref ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-expanded={profileMenuOpen}
                  className="flex items-center gap-2 rounded-xl border border-line bg-white px-2.5 py-1.5 text-left transition hover:border-[var(--rose-border)] hover:bg-[#FFF1F5]/40"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={name}
                      className="h-7 w-7 shrink-0 rounded-full border border-line object-cover"
                    />
                  ) : (
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#172033] text-[10px] font-bold text-white">
                      {mark || "D"}
                    </span>
                  )}
                  <span className="hidden max-w-[150px] sm:block">
                    <span className="block truncate text-xs font-bold text-[var(--navy)]">{name}</span>
                    <span className="block truncate text-[10px] text-muted">
                      {sidebarRoleLabel || roleLabel}
                    </span>
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted" />
                </button>
                {profileMenuOpen ? (
                  <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-line bg-white p-2 shadow-xl z-40">
                    <div className="border-b border-line px-3 py-2 mb-1.5">
                      <p className="truncate text-xs font-bold text-[var(--navy)]">{name}</p>
                      <p className="truncate text-[11px] text-muted">{sidebarRoleLabel || roleLabel}</p>
                    </div>
                    <Link
                      href={profileHref}
                      onClick={() => setProfileMenuOpen(false)}
                      className="block rounded-xl px-3 py-2 text-xs font-semibold text-[var(--navy)] hover:bg-[#FFF1F5] hover:text-[#E11D48]"
                    >
                      My Profile
                    </Link>
                    <div className="mt-1">
                      <LogoutButton
                        className="w-full"
                        redirectTo={logoutRedirect || (homeHref === "/doctors/dashboard" ? "/doctors/login?signedOut=1" : "/")}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </header>
        <div className={appearance === "events" ? "px-3 py-4 sm:px-4 lg:px-8 lg:py-8" : "px-4 py-6 lg:px-8 lg:py-8"}>{children}</div>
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
