"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Bell,
  Briefcase,
  CalendarCheck2,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CircleUser,
  Clock3,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Star,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/common/brand-logo";
import { LogoutButton } from "@/components/forms/logout-button";
import { NotificationBell } from "@/components/navigation/notification-bell";
import type { NavGroup, NavItem } from "@/components/layout/dashboard-shell";

export type LawyerStatusSummary = {
  isApproved: boolean;
  verificationStatus: string;
  completionPct: number;
  online: boolean;
};

type LawyerPortalShellProps = {
  homeHref: string;
  name: string;
  roleLabel: string;
  sidebarRoleLabel?: string;
  brandSubtitle?: string;
  avatarUrl?: string | null;
  links: NavItem[];
  groups?: NavGroup[];
  lockedHrefs?: string[];
  breadcrumbs?: { label: string; href?: string }[];
  autoBreadcrumb?: boolean;
  headerTitle?: string;
  profileHref?: string;
  logoutRedirect?: string;
  headerExtra?: ReactNode;
  sidebarExtra?: ReactNode;
  statusSummary?: LawyerStatusSummary;
  children: ReactNode;
};

const SIDEBAR_STORAGE_KEY = "fdf-lawyer-sidebar-collapsed";

const LAWYER_ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  dashboard: LayoutDashboard,
  calendar: CalendarDays,
  appointments: CalendarCheck2,
  consultations: Briefcase,
  matters: Scale,
  clock: Clock3,
  availability: Clock3,
  patients: Users,
  prescriptions: FileText,
  message: MessageSquare,
  messages: MessageSquare,
  wallet: Wallet,
  earnings: Wallet,
  settings: Settings,
  profile: CircleUser,
  shield: ShieldCheck,
  verification: ShieldCheck,
  bell: Bell,
  notifications: Bell,
  star: Star,
  reviews: Star,
  help: LifeBuoy,
  support: LifeBuoy,
  briefcase: Briefcase,
};

function isNavActive(pathname: string, href: string, homeHref: string): boolean {
  if (href === homeHref) {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function formatSegmentLabel(segment: string): string {
  const map: Record<string, string> = {
    dashboard: "Dashboard",
    appointments: "Appointments",
    consultations: "Consultations",
    calendar: "Calendar",
    availability: "Availability",
    clients: "My Clients",
    "legal-matters": "Legal Matters",
    documents: "Documents",
    messages: "Messages",
    earnings: "Earnings",
    reviews: "Reviews",
    notifications: "Notifications",
    "profile-completion": "My Profile",
    "verification-status": "Verification",
  };
  if (map[segment]) return map[segment];
  return segment
    .split("-")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

export function LawyerPortalShell({
  homeHref,
  name,
  roleLabel,
  sidebarRoleLabel,
  brandSubtitle = "LAWYER PORTAL",
  avatarUrl,
  links,
  groups,
  lockedHrefs = [],
  breadcrumbs,
  autoBreadcrumb = true,
  headerTitle,
  profileHref = "/lawyer/profile-completion",
  logoutRedirect = "/lawyer/login?signedOut=1",
  headerExtra,
  sidebarExtra,
  statusSummary,
  children,
}: LawyerPortalShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lockNotice, setLockNotice] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "1") setCollapsed(true);
    } catch {
      // Ignore storage failures
    }
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setProfileMenuOpen(false);
  }, [pathname]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  }

  const navGroups: NavGroup[] =
    groups && groups.length > 0 ? groups : [{ label: "Navigation", items: links }];
  const allItems = navGroups.flatMap((g) => g.items);

  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const activeNavItem = allItems.find((item) => isNavActive(pathname, item.href, homeHref));
  const lastSegment = pathname.split("/").filter(Boolean).pop() || "dashboard";
  const resolvedPageTitle = headerTitle || activeNavItem?.label || formatSegmentLabel(lastSegment);

  const trail = breadcrumbs ? [...breadcrumbs] : [{ label: "Lawyer Portal", href: homeHref }];
  if (autoBreadcrumb && pathname !== homeHref) {
    const label = activeNavItem?.label || formatSegmentLabel(lastSegment);
    if (!trail.some((c) => c.label === label)) {
      trail.push({ label });
    }
  } else if (autoBreadcrumb && pathname === homeHref && !trail.some((c) => c.label === "Dashboard")) {
    trail.push({ label: "Dashboard" });
  }

  const isApproved = statusSummary?.isApproved ?? lockedHrefs.length === 0;
  const completionPct = statusSummary?.completionPct ?? (isApproved ? 100 : 60);
  const isOnline = statusSummary?.online ?? false;
  const verificationLabel = isApproved
    ? "Verified Advocate"
    : statusSummary?.verificationStatus === "PENDING_REVIEW"
      ? "Under Review"
      : statusSummary?.verificationStatus === "CHANGES_REQUESTED"
        ? "Changes Needed"
        : "Pending Verification";

  const renderNavGroups = (isCollapsed: boolean) => (
    <div className="space-y-4">
      {navGroups.map((group, groupIndex) => (
        <div key={group.label}>
          {!isCollapsed ? (
            <p className="mb-1.5 px-3 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#64748B]">
              {group.label}
            </p>
          ) : groupIndex > 0 ? (
            <div className="mx-3 my-2 h-px bg-[#E2E8F0]" />
          ) : null}

          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = (item.icon ? LAWYER_ICONS[item.icon] : undefined) || LayoutDashboard;
              const active = isNavActive(pathname, item.href, homeHref);
              const locked = lockedHrefs.includes(item.href);

              return (
                <Link
                  key={item.href}
                  href={locked ? "#" : item.href}
                  title={isCollapsed ? `${item.label}${locked ? " (Verification required)" : ""}` : undefined}
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => {
                    if (locked) {
                      e.preventDefault();
                      setLockNotice(true);
                    }
                  }}
                  className={`group relative flex h-[38px] items-center rounded-[10px] text-[13px] transition-colors ${
                    isCollapsed ? "justify-center px-2" : "gap-3 px-3"
                  } ${
                    active
                      ? "bg-[#FFF1F2] font-semibold text-[#E11D48]"
                      : locked
                        ? "cursor-not-allowed text-slate-400 hover:bg-slate-50"
                        : "font-medium text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                  }`}
                >
                  {active && !isCollapsed ? (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#F43F5E]"
                    />
                  ) : null}

                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                      active
                        ? "text-[#F43F5E]"
                        : locked
                          ? "text-slate-300"
                          : "text-[#64748B] group-hover:text-[#0F172A]"
                    }`}
                  />

                  {!isCollapsed ? <span className="truncate">{item.label}</span> : null}

                  {!isCollapsed && locked ? (
                    <Lock className="ml-auto h-3.5 w-3.5 shrink-0 text-slate-300" />
                  ) : null}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  const renderStatusCard = (isCollapsed: boolean) => {
    if (sidebarExtra && isCollapsed === false) {
      return <div className="mb-2.5">{sidebarExtra}</div>;
    }

    if (isCollapsed) {
      return (
        <div className="mb-2 flex justify-center">
          <Link
            href={profileHref}
            title={`${verificationLabel} · Profile ${completionPct}%${isApproved ? ` · ${isOnline ? "Online" : "Offline"}` : ""}`}
            className={`grid h-9 w-9 place-items-center rounded-xl border transition ${
              isApproved
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
            }`}
          >
            {isApproved ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
          </Link>
        </div>
      );
    }

    return (
      <div className="mb-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${
              isApproved ? "text-emerald-700" : "text-amber-700"
            }`}
          >
            {isApproved ? (
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            )}
            <span className="truncate">{verificationLabel}</span>
          </span>
          {isApproved ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                isOnline ? "bg-emerald-100 text-emerald-700" : "bg-slate-200/80 text-slate-600"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${isOnline ? "bg-emerald-500" : "bg-slate-400"}`} />
              {isOnline ? "Online" : "Offline"}
            </span>
          ) : null}
        </div>

        <div className="mt-2">
          <div className="flex items-center justify-between text-[10.5px]">
            <span className="font-medium text-[#64748B]">Profile Completion</span>
            <span className="font-bold text-[#0F172A]">{completionPct}%</span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
            <div
              className={`h-full rounded-full transition-all ${
                completionPct >= 100 ? "bg-emerald-500" : "bg-[#F43F5E]"
              }`}
              style={{ width: `${Math.min(100, Math.max(8, completionPct))}%` }}
            />
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-[#E2E8F0] pt-1.5">
          <Link
            href={profileHref}
            className="text-[11px] font-semibold text-[#E11D48] transition hover:text-[#F43F5E]"
          >
            View Profile →
          </Link>
          {!isApproved ? (
            <Link
              href="/lawyer/verification-status"
              className="text-[10.5px] font-medium text-[#64748B] hover:text-[#0F172A]"
            >
              Status
            </Link>
          ) : null}
        </div>
      </div>
    );
  };

  const renderFooterProfile = (isCollapsed: boolean) => (
    <div className="shrink-0 border-t border-[#E2E8F0] bg-white p-3">
      {renderStatusCard(isCollapsed)}

      <div
        className={`flex items-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] ${
          isCollapsed ? "justify-center p-1.5" : "gap-2.5 px-2.5 py-2"
        }`}
      >
        <Link
          href={profileHref}
          title={isCollapsed ? `${name} · ${sidebarRoleLabel || roleLabel}` : undefined}
          className="shrink-0"
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={name}
              className="h-9 w-9 rounded-full border border-[#FECDD3] object-cover"
            />
          ) : (
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#0F172A] text-xs font-bold text-white">
              {initials || "LW"}
            </span>
          )}
        </Link>

        {!isCollapsed ? (
          <div className="min-w-0 flex-1">
            <Link
              href={profileHref}
              title={name}
              className="block truncate text-xs font-bold text-[#0F172A] hover:text-[#E11D48]"
            >
              {name}
            </Link>
            <p title={sidebarRoleLabel || roleLabel} className="truncate text-[11px] text-[#64748B]">
              {sidebarRoleLabel || roleLabel}
            </p>
          </div>
        ) : null}
      </div>

      {!isCollapsed ? (
        <div className="mt-2">
          <LogoutButton className="w-full justify-center" redirectTo={logoutRedirect} />
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="min-h-dvh bg-[#F8FAFC] text-[#0F172A] lg:flex">
      {/* Desktop Fixed-Height 3-Zone Sidebar */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-[#E2E8F0] bg-white transition-[width] duration-200 lg:sticky lg:top-0 lg:flex lg:h-dvh ${
          collapsed ? "lg:w-[76px]" : "lg:w-[252px]"
        }`}
      >
        {/* Zone 1: Fixed Branding Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-[#E2E8F0] ${
            collapsed ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          {!collapsed ? (
            <BrandLogo variant="sidebar" subtitle={brandSubtitle} href={homeHref} />
          ) : (
            <div title="Fight D Fear — Lawyer Portal">
              <BrandLogo variant="icon" iconSize={24} href={homeHref} />
            </div>
          )}

          {!collapsed ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2] hover:text-[#E11D48]"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {collapsed ? (
          <div className="flex shrink-0 justify-center border-b border-[#E2E8F0] py-2">
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="grid h-8 w-8 place-items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2] hover:text-[#E11D48]"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {/* Zone 2: Scrollable Navigation Section */}
        <nav
          aria-label="Lawyer Portal Navigation"
          className="flex-1 overflow-y-auto px-2.5 py-3.5 [scrollbar-width:thin] [scrollbar-color:#CBD5E1_transparent]"
        >
          {renderNavGroups(collapsed)}
        </nav>

        {/* Zone 3: Fixed Bottom Status Card & Profile */}
        {renderFooterProfile(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-dvh w-[268px] flex-col border-r border-[#E2E8F0] bg-white shadow-2xl">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E2E8F0] px-4">
              <BrandLogo variant="sidebar" subtitle={brandSubtitle} href={homeHref} />
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav
              aria-label="Lawyer Portal Mobile Navigation"
              className="flex-1 overflow-y-auto px-2.5 py-3.5 [scrollbar-width:thin]"
            >
              {renderNavGroups(false)}
            </nav>
            {renderFooterProfile(false)}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white/95 px-4 backdrop-blur-md lg:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              <nav aria-label="Breadcrumb" className="hidden items-center gap-1 text-[11px] text-[#64748B] sm:flex">
                {trail.map((crumb, idx) => (
                  <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1">
                    {idx > 0 ? <ChevronRight className="h-3 w-3 text-slate-300" /> : null}
                    {crumb.href ? (
                      <Link href={crumb.href} className="font-medium transition hover:text-[#E11D48]">
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className="font-semibold text-[#334155]">{crumb.label}</span>
                    )}
                  </span>
                ))}
              </nav>
              <h2 className="truncate text-sm font-bold tracking-tight text-[#0F172A] sm:text-base">
                {resolvedPageTitle}
              </h2>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {headerExtra}

            <NotificationBell notificationsHref="/lawyer/dashboard/notifications" />

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((open) => !open)}
                className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1.5 text-left transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={name}
                    className="h-7 w-7 shrink-0 rounded-full border border-[#FECDD3] object-cover"
                  />
                ) : (
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#0F172A] text-[10px] font-bold text-white">
                    {initials || "LW"}
                  </span>
                )}
                <span className="hidden max-w-[140px] sm:block">
                  <span className="block truncate text-xs font-bold text-[#0F172A]">{name}</span>
                  <span className="block truncate text-[10px] text-[#64748B]">
                    {sidebarRoleLabel || roleLabel}
                  </span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
              </button>

              {profileMenuOpen ? (
                <div className="absolute right-0 z-40 mt-2 w-56 rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-xl">
                  <div className="mb-1.5 border-b border-[#E2E8F0] px-3 py-2">
                    <p className="truncate text-xs font-bold text-[#0F172A]">{name}</p>
                    <p className="truncate text-[11px] text-[#64748B]">
                      {sidebarRoleLabel || roleLabel}
                    </p>
                  </div>
                  <Link
                    href={profileHref}
                    onClick={() => setProfileMenuOpen(false)}
                    className="block rounded-xl px-3 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-[#FFF1F2] hover:text-[#E11D48]"
                  >
                    My Profile
                  </Link>
                  <Link
                    href="/lawyer/dashboard/notifications"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block rounded-xl px-3 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-[#FFF1F2] hover:text-[#E11D48]"
                  >
                    Notifications
                  </Link>
                  <div className="mt-1 border-t border-[#E2E8F0] pt-1.5">
                    <LogoutButton className="w-full justify-center" redirectTo={logoutRedirect} />
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">{children}</main>
      </div>

      {lockNotice ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#0F172A]/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lawyer-lock-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <h2 id="lawyer-lock-title" className="text-lg font-bold text-[#0F172A]">
              Verification required
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#334155]">
              This workspace stays locked until an administrator approves your Bar Council credentials. You can still complete your profile and track your verification status.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <Link
                href="/lawyer/verification-status"
                onClick={() => setLockNotice(false)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                View Status
              </Link>
              <button
                type="button"
                className="rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D48]"
                onClick={() => setLockNotice(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
