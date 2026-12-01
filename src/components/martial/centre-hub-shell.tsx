"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Award,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleUser,
  ClipboardList,
  Dumbbell,
  LayoutDashboard,
  Lock,
  Menu,
  PanelLeft,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/common/brand-logo";
import { LogoutButton } from "@/components/forms/logout-button";
import { NotificationBell } from "@/components/navigation/notification-bell";

export type CentreNavItem = {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
};

export type CentreNavGroup = {
  label: string;
  items: CentreNavItem[];
};

const ICONS = {
  overview: LayoutDashboard,
  classes: Dumbbell,
  students: Users,
  attendance: ClipboardList,
  grading: Award,
  instructors: Users,
  sessions: CalendarDays,
  earnings: Wallet,
  profile: Settings,
  verification: ShieldCheck,
} satisfies Record<string, LucideIcon>;

const NAV_GROUPS: CentreNavGroup[] = [
  {
    label: "WORKSPACE",
    items: [{ href: "/centres/dashboard", label: "Overview", icon: "overview" }],
  },
  {
    label: "ACADEMY",
    items: [
      { href: "/centres/batches", label: "Programs & Batches", icon: "classes" },
      { href: "/centres/students", label: "Students / Trainees", icon: "students" },
      { href: "/centres/attendance", label: "Attendance Tracking", icon: "attendance" },
      { href: "/centres/grading", label: "Belt Grading & Skills", icon: "grading" },
      { href: "/centres/instructors", label: "Instructor Staff", icon: "instructors" },
      { href: "/centres/past-sessions", label: "Past Sessions", icon: "sessions" },
    ],
  },
  {
    label: "BUSINESS",
    items: [
      { href: "/centres/finance", label: "Finance & Payouts", icon: "earnings" },
      { href: "/centres/settings", label: "Centre Settings", icon: "profile" },
    ],
  },
];

const EXTRA_TITLES: Record<string, string> = {
  "/centres/profile-completion": "Profile Completion",
  "/centres/verification-status": "Verification Status",
};

function isActive(pathname: string, href: string) {
  if (href === "/centres/dashboard") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function statusMeta(verificationStatus: string, userStatus: string) {
  if (userStatus !== "ACTIVE") {
    return {
      label: "Account Restricted",
      badgeClass: "border-red-200 bg-red-50 text-red-700",
      actionHref: "/centres/verification-status",
      actionLabel: "Account Status",
    };
  }
  switch (verificationStatus) {
    case "APPROVED":
      return {
        label: "Approved Centre",
        badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
        actionHref: "/centres/settings",
        actionLabel: "Manage Profile",
      };
    case "PENDING_REVIEW":
      return {
        label: "Under Review",
        badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
        actionHref: "/centres/verification-status",
        actionLabel: "View Status",
      };
    case "CHANGES_REQUESTED":
      return {
        label: "Updates Required",
        badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
        actionHref: "/centres/settings",
        actionLabel: "Review Changes",
      };
    case "REJECTED":
      return {
        label: "Not Approved",
        badgeClass: "border-red-200 bg-red-50 text-red-700",
        actionHref: "/centres/verification-status",
        actionLabel: "View Decision",
      };
    default:
      return {
        label: "Profile Incomplete",
        badgeClass: "border-[#fecdd3] bg-[#fff1f2] text-[#be123c]",
        actionHref: "/centres/settings",
        actionLabel: "Complete Profile",
      };
  }
}

export function CentreHubShell({
  centreName,
  ownerName,
  avatarUrl,
  approved,
  verificationStatus,
  userStatus,
  completionPercent,
  lockedHrefs,
  children,
}: {
  centreName: string;
  ownerName: string;
  avatarUrl: string | null;
  approved: boolean;
  verificationStatus: string;
  userStatus: string;
  completionPercent: number;
  lockedHrefs: string[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [lockNotice, setLockNotice] = useState<string | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  const lockedSet = new Set(lockedHrefs);
  const currentItem = NAV_GROUPS.flatMap((g) => g.items).find((item) => isActive(pathname, item.href));
  const currentTitle = currentItem?.label || EXTRA_TITLES[pathname] || "Centre Hub";
  const meta = statusMeta(verificationStatus, userStatus);

  const initials = centreName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "MC";

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onDocClick(event: MouseEvent) {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f8fafc] lg:flex">
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-[#0f172a]/40 backdrop-blur-[1px] lg:hidden"
        />
      ) : null}

      <aside
        className={`${mobileOpen ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-40 flex w-[256px] flex-col border-r border-[#e2e8f0] bg-white transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 ${collapsed ? "lg:w-[76px]" : "lg:w-[256px]"}`}
      >
        {/* Brand header */}
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-[#e2e8f0] px-3.5">
          <BrandLogo variant={collapsed ? "icon" : "sidebar"} iconSize={24} href="/centres/dashboard" subtitle="Centre Hub" />
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden h-8 w-8 place-items-center rounded-lg text-[#64748b] transition hover:bg-[#fff1f2] hover:text-[#e11d48] lg:grid"
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
            className="grid h-8 w-8 place-items-center rounded-lg text-[#64748b] hover:bg-[#f8fafc] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4" aria-label="Centre Workspace Navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!collapsed ? (
                <p className="mb-1.5 px-2.5 text-[10px] font-bold tracking-[0.14em] text-[#94a3b8] uppercase">
                  {group.label}
                </p>
              ) : (
                <div className="mx-auto my-2 h-px w-6 bg-[#e2e8f0]" />
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = ICONS[item.icon];
                  const active = isActive(pathname, item.href);
                  const locked = lockedSet.has(item.href);

                  if (locked) {
                    return (
                      <div key={item.href} className="group relative">
                        <button
                          type="button"
                          title={`${item.label} — Available after centre verification`}
                          onClick={() => setLockNotice(`${item.label} unlocks once your Centre verification is approved.`)}
                          className={`flex min-h-[40px] w-full items-center ${collapsed ? "justify-center px-2" : "justify-between px-3"} rounded-xl text-left text-[13px] font-medium text-[#94a3b8] transition hover:bg-[#f8fafc] hover:text-[#64748b]`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className={collapsed ? "lg:sr-only" : "truncate"}>{item.label}</span>
                          </span>
                          {!collapsed ? <Lock className="h-3.5 w-3.5 shrink-0 text-[#cbd5e1]" aria-hidden="true" /> : null}
                        </button>
                        {collapsed ? (
                          <span className="pointer-events-none absolute top-1/2 left-full z-50 ml-2 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-[#0f172a] px-2.5 py-1 text-xs font-medium text-white shadow-md group-hover:lg:block">
                            {item.label} (Locked)
                          </span>
                        ) : null}
                      </div>
                    );
                  }

                  return (
                    <div key={item.href} className="group relative">
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? item.label : undefined}
                        className={`flex min-h-[40px] items-center ${collapsed ? "justify-center px-2" : "gap-2.5 px-3"} rounded-xl text-[13px] font-semibold transition-all duration-150 ${
                          active
                            ? "bg-[#fff1f2] text-[#e11d48] ring-1 ring-[#fecdd3]"
                            : "text-[#334155] hover:bg-[#f8fafc] hover:text-[#0f172a]"
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${active ? "text-[#f43f5e]" : "text-[#64748b] group-hover:text-[#0f172a]"}`}
                          aria-hidden="true"
                        />
                        <span className={collapsed ? "lg:sr-only" : "truncate"}>{item.label}</span>
                      </Link>
                      {collapsed ? (
                        <span className="pointer-events-none absolute top-1/2 left-full z-50 ml-2 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-[#0f172a] px-2.5 py-1 text-xs font-medium text-white shadow-md group-hover:lg:block">
                          {item.label}
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Compact Status-Aware Readiness Card */}
        {!collapsed ? (
          <div className="px-3 pb-3">
            {approved ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <p className="text-xs font-bold text-emerald-900">Verified &amp; Active</p>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-emerald-800">
                  Academy operations are unlocked for batches, students, and attendance.
                </p>
                <div className="mt-2.5 flex items-center gap-3 text-[11px] font-semibold text-emerald-700">
                  <Link href="/centres/settings" className="hover:underline">
                    Edit Profile
                  </Link>
                  <span aria-hidden="true">·</span>
                  <Link href="/centres/verification-status" className="hover:underline">
                    Status
                  </Link>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#fecdd3] bg-[#fff1f2]/80 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}>
                    {meta.label}
                  </span>
                  <span className="text-xs font-extrabold text-[#0f172a]">{completionPercent}%</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#ffe4e6]">
                  <div
                    className="h-full rounded-full bg-[#f43f5e] transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, completionPercent))}%` }}
                  />
                </div>
                <Link
                  href={meta.actionHref}
                  className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[#e11d48] hover:text-[#be123c]"
                >
                  {meta.actionLabel}
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>
        ) : null}

        {/* Account Footer */}
        <div className="shrink-0 border-t border-[#e2e8f0] p-3">
          {!collapsed ? (
            <div className="mb-2.5 flex items-center gap-2.5 rounded-xl bg-[#f8fafc] px-2.5 py-2">
              <div className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#ffe4e6] text-xs font-black text-[#e11d48]">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={centreName} className="h-full w-full object-cover" />
                ) : (
                  initials
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#0f172a]">{centreName}</p>
                <p className="truncate text-[11px] text-[#64748b]">{ownerName}</p>
              </div>
            </div>
          ) : null}
          <LogoutButton redirectTo="/centres/login" compact={collapsed} />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#e2e8f0] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#e2e8f0] text-[#334155] hover:bg-[#f8fafc] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748b]">
                <Link href="/centres/dashboard" className="hover:text-[#e11d48]">
                  Centre Hub
                </Link>
                <ChevronRight className="h-3 w-3 text-[#94a3b8]" />
                <span className="truncate text-[#334155]">{currentTitle}</span>
              </div>
              <p className="truncate text-base font-extrabold text-[#0f172a] sm:text-lg">{currentTitle}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <span className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold sm:inline-flex ${meta.badgeClass}`}>
              {approved ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
              {meta.label}
            </span>

            <NotificationBell />

            <div className="relative" ref={accountRef}>
              <button
                type="button"
                onClick={() => setAccountOpen((v) => !v)}
                aria-expanded={accountOpen}
                className="flex items-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-left transition hover:border-[#fecdd3] hover:bg-[#fff1f2]/40"
              >
                <div className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#ffe4e6] text-xs font-black text-[#e11d48]">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={centreName} className="h-full w-full object-cover" />
                  ) : (
                    initials
                  )}
                </div>
                <div className="hidden min-w-0 text-left md:block">
                  <p className="max-w-[140px] truncate text-xs font-bold text-[#0f172a]">{centreName}</p>
                  <p className="max-w-[140px] truncate text-[11px] text-[#64748b]">{ownerName}</p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#64748b]" />
              </button>

              {accountOpen ? (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#e2e8f0] bg-white p-2 shadow-lg">
                  <div className="border-b border-[#e2e8f0] px-2.5 py-2">
                    <p className="truncate text-xs font-bold text-[#0f172a]">{centreName}</p>
                    <p className="truncate text-[11px] text-[#64748b]">Coach / Owner: {ownerName}</p>
                  </div>
                  <div className="mt-1.5 space-y-0.5">
                    <Link
                      href="/centres/settings"
                      className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#334155] hover:bg-[#fff1f2] hover:text-[#e11d48]"
                    >
                      <CircleUser className="h-3.5 w-3.5" />
                      Centre Settings
                    </Link>
                    <Link
                      href="/centres/verification-status"
                      className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#334155] hover:bg-[#fff1f2] hover:text-[#e11d48]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verification Status
                    </Link>
                  </div>
                  <div className="mt-1.5 border-t border-[#e2e8f0] pt-1.5">
                    <LogoutButton redirectTo="/centres/login" />
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        {lockNotice ? (
          <div className="border-b border-[#fecdd3] bg-[#fff1f2] px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 text-xs font-medium text-[#9f1239]">
              <span>
                {lockNotice}{" "}
                <Link href="/centres/settings" className="font-bold underline">
                  Complete Centre Profile
                </Link>
              </span>
              <button type="button" onClick={() => setLockNotice(null)} className="rounded p-1 hover:bg-[#ffe4e6]" aria-label="Dismiss notice">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-[1400px] min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
