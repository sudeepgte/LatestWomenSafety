"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeftRight,
  Bell,
  ChevronDown,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PlusSquare,
  TrendingUp,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/common/brand-logo";
import { NotificationBell } from "@/components/navigation/notification-bell";
import type { NavGroup } from "@/components/layout/dashboard-shell";
import { api } from "@/lib/api-client";

const ENTREPRENEUR_ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  createEvent: PlusSquare,
  appointments: FileText,
  patients: Users,
  earnings: TrendingUp,
  transactions: ArrowLeftRight,
  notifications: Bell,
  profile: UserRound,
};

const PAGE_TITLES: Record<string, string> = {
  "/entrepreneur/dashboard": "Dashboard",
  "/entrepreneur/proposal/create": "Create Proposal",
  "/entrepreneur/proposals": "My Proposals",
  "/entrepreneur/interests": "Investor Interests",
  "/entrepreneur/funding": "Funding Progress",
  "/entrepreneur/transactions": "Transactions",
  "/entrepreneur/notifications": "Notifications",
  "/entrepreneur/profile": "Profile",
  "/entrepreneur/profile-completion": "Profile Completion",
};

export function EntrepreneurPortalShell({
  homeHref,
  name,
  businessName,
  avatarUrl,
  groups,
  lockedHrefs = [],
  logoutRedirect = "/entrepreneur/login?signedOut=1",
  children,
}: {
  homeHref: string;
  name: string;
  businessName: string;
  avatarUrl?: string | null;
  groups: NavGroup[];
  lockedHrefs?: string[];
  logoutRedirect?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const lockedSet = new Set(lockedHrefs);
  const initialLetter = name.trim().charAt(0).toUpperCase() || "E";
  const headerTitle = PAGE_TITLES[pathname] || "Entrepreneur Portal";

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await api("/api/auth/logout", { method: "POST" });
      router.push(logoutRedirect);
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function renderSidebarContent(isMobile: boolean) {
    return (
      <div className="relative flex h-full flex-col justify-between overflow-hidden bg-white p-4">
        {/* Subtle bottom blush wave decoration */}
        <svg
          aria-hidden="true"
          viewBox="0 0 260 72"
          className="pointer-events-none absolute bottom-0 left-0 w-full opacity-55"
        >
          <path
            d="M0,40 C65,16 140,64 260,28 L260,72 L0,72 Z"
            fill="#FFF1F5"
          />
          <path
            d="M0,56 C85,36 165,70 260,48 L260,72 L0,72 Z"
            fill="#FCE4EC"
            opacity="0.7"
          />
        </svg>

        <div className="relative z-10 flex flex-col gap-5">
          {/* Top Brand */}
          <div className="flex items-center justify-between px-1 pt-1">
            <Link href={homeHref} className="flex items-center gap-2.5">
              <BrandLogo variant="icon" iconSize={28} href="" />
              <div className="leading-tight">
                <p className="text-[15px] font-extrabold tracking-tight text-[#5C1634]">
                  Fight D Fear
                </p>
                <p className="text-[11px] font-medium text-[#B76E8A]">Entrepreneur</p>
              </div>
            </Link>
            {isMobile && (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F5DCE6] bg-white text-[#E91E63]"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Navigation Groups */}
          <nav className="space-y-4">
            {groups.map((group) => (
              <div key={group.label}>
                <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#B76E8A]">
                  {group.label}
                </p>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const isLocked = lockedSet.has(item.href);
                    const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    const Icon = ENTREPRENEUR_ICONS[item.icon || "overview"] || LayoutDashboard;

                    if (isLocked) {
                      return (
                        <span
                          key={item.href}
                          title="Available after Admin approval"
                          className="flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium text-[#C99BB0] opacity-75"
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0 text-[#D4A5BA]" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          <Lock className="h-3.5 w-3.5 shrink-0" />
                        </span>
                      );
                    }

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => isMobile && setMobileOpen(false)}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] transition ${
                          isActive
                            ? "border border-[#F5DCE6] bg-gradient-to-r from-[#FCE4EC] to-[#FFF1F5] font-semibold text-[#E91E63] shadow-[0_2px_10px_rgba(233,30,99,0.08)]"
                            : "font-medium text-[#6D2E49] hover:bg-[#FFF1F5] hover:text-[#E91E63]"
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? "text-[#E91E63]" : "text-[#B76E8A]"
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom User Profile & Logout */}
        <div className="relative z-10 mt-6 space-y-2.5 pt-3">
          <Link
            href="/entrepreneur/profile"
            onClick={() => isMobile && setMobileOpen(false)}
            className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#F5DCE6] bg-[#FFF1F5]/95 p-2.5 shadow-2xs transition hover:border-[#F43F85]/40"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={name}
                  className="h-9 w-9 shrink-0 rounded-full border border-[#F5DCE6] object-cover"
                />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F43F85] to-[#E91E63] text-xs font-bold text-white shadow-xs">
                  {initialLetter}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#5C1634]">{name}</p>
                <p className="truncate text-[11px] font-medium text-[#B76E8A]">{businessName}</p>
              </div>
            </div>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#B76E8A]" />
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-[#F5DCE6] bg-white px-4 py-2 text-xs font-semibold text-[#E91E63] shadow-2xs transition hover:bg-[#FFF1F5] disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{loggingOut ? "Signing out..." : "Logout"}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#1F2937] lg:flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:w-64 lg:shrink-0 lg:border-r lg:border-[#EAEAEA] lg:bg-white lg:shadow-[2px_0_16px_rgba(15,23,42,0.03)]">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile/Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-[#EAEAEA] bg-white shadow-xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Right-Side Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#EAEAEA] bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#F5DCE6] bg-[#FFF1F5] text-[#E91E63] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-[#5C1634] sm:text-xl">
                {headerTitle}
              </h1>
              <p className="truncate text-xs font-medium text-[#B76E8A]">Welcome, {name}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="rounded-full border border-[#F5DCE6] bg-[#FFF9FB] p-0.5 text-[#E91E63]">
              <NotificationBell />
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
