"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeftRight,
  Bell,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  HelpCircle,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PanelLeft,
  PlusSquare,
  ShieldCheck,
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
  shield: ShieldCheck,
  support: HelpCircle,
};

const PAGE_TITLES: Record<string, string> = {
  "/entrepreneur/dashboard": "Dashboard",
  "/entrepreneur/proposal/create": "Create Proposal",
  "/entrepreneur/proposals": "My Proposals",
  "/entrepreneur/interests": "Investor Interests",
  "/entrepreneur/funding": "Funding Progress",
  "/entrepreneur/transactions": "Transactions",
  "/entrepreneur/notifications": "Notifications",
  "/entrepreneur/profile": "My Profile",
  "/entrepreneur/profile-completion": "Verification & Profile",
  "/entrepreneur/explore-investors": "Explore Investors",
};

export function EntrepreneurPortalShell({
  homeHref,
  name,
  businessName,
  avatarUrl,
  verificationStatus = "INCOMPLETE",
  userStatus = "PENDING_VERIFICATION",
  completionPercentage = 0,
  groups,
  lockedHrefs = [],
  logoutRedirect = "/entrepreneur/login?signedOut=1",
  children,
}: {
  homeHref: string;
  name: string;
  businessName: string;
  avatarUrl?: string | null;
  verificationStatus?: string;
  userStatus?: string;
  completionPercentage?: number;
  groups: NavGroup[];
  lockedHrefs?: string[];
  logoutRedirect?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const lockedSet = new Set(lockedHrefs);
  const initialLetter = name.trim().charAt(0).toUpperCase() || "E";
  const headerTitle = PAGE_TITLES[pathname] || "Entrepreneur Portal";

  const effectiveStatus = userStatus === "SUSPENDED" ? "SUSPENDED" : verificationStatus;
  const isApproved = effectiveStatus === "APPROVED" && userStatus === "ACTIVE";

  const statusMeta =
    effectiveStatus === "APPROVED"
      ? { label: "Verified Entrepreneur", tone: "border-emerald-200 bg-emerald-50 text-emerald-700", action: "View Profile", href: "/entrepreneur/profile" }
      : effectiveStatus === "PENDING_REVIEW"
        ? { label: "Pending Verification", tone: "border-amber-200 bg-amber-50 text-amber-800", action: "View Application Status", href: "/entrepreneur/profile-completion" }
        : effectiveStatus === "CHANGES_REQUESTED"
          ? { label: "Changes Requested", tone: "border-amber-200 bg-amber-50 text-amber-800", action: "Update Profile", href: "/entrepreneur/profile-completion" }
          : effectiveStatus === "REJECTED"
            ? { label: "Application Rejected", tone: "border-rose-200 bg-rose-50 text-rose-700", action: "Review Feedback", href: "/entrepreneur/profile-completion" }
            : effectiveStatus === "SUSPENDED"
              ? { label: "Account Suspended", tone: "border-rose-200 bg-rose-50 text-rose-700", action: "Contact Support", href: "/support" }
              : { label: "Profile Incomplete", tone: "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]", action: "Complete Profile", href: "/entrepreneur/profile-completion" };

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
    const isMini = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col bg-white">
        {/* Top Brand */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E2E8F0] px-4">
          <Link href={homeHref} className="flex min-w-0 items-center gap-2.5">
            <BrandLogo variant="icon" iconSize={26} href="" />
            {!isMini ? (
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[15px] font-black tracking-tight text-[#0F172A]">
                  Fight D Fear
                </p>
                <p className="truncate text-[10px] font-extrabold tracking-[0.14em] text-[#E11D48] uppercase">
                  ENTREPRENEUR PORTAL
                </p>
              </div>
            ) : null}
          </Link>
          {!isMobile ? (
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className="hidden h-8 w-8 place-items-center rounded-xl text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition lg:grid"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="grid h-8 w-8 place-items-center rounded-xl border border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Scrollable Navigation Groups */}
        <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-4 space-y-4" aria-label="Entrepreneur Navigation">
          {groups.map((group) => (
            <div key={group.label}>
              {!isMini ? (
                <p className="px-3 pb-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#94A3B8]">
                  {group.label}
                </p>
              ) : null}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const isLocked = lockedSet.has(item.href);
                  const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const Icon = ENTREPRENEUR_ICONS[item.icon || "overview"] || LayoutDashboard;

                  if (isLocked) {
                    return (
                      <span
                        key={item.href}
                        title="Locked until Admin approval"
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium text-[#94A3B8] opacity-75 ${
                          isMini ? "justify-center" : ""
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" />
                          {!isMini ? <span className="truncate">{item.label}</span> : null}
                        </span>
                        {!isMini ? <Lock className="h-3.5 w-3.5 shrink-0" /> : null}
                      </span>
                    );
                  }

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={isMini ? item.label : undefined}
                      onClick={() => isMobile && setMobileOpen(false)}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] transition ${
                        isMini ? "justify-center" : ""
                      } ${
                        isActive
                          ? "border border-[#FECDD3] bg-[#FFF1F2] font-bold text-[#E11D48] shadow-2xs"
                          : "font-medium text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? "text-[#E11D48]" : "text-[#64748B]"
                        }`}
                      />
                      {!isMini ? <span className="truncate">{item.label}</span> : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Readiness Card + Profile Footer */}
        <div className="shrink-0 border-t border-[#E2E8F0] p-3 space-y-2.5 bg-white">
          {!isMini ? (
            <div className="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2]/70 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#E11D48]">
                  {statusMeta.label}
                </span>
                <span className="text-xs font-black text-[#0F172A]">{completionPercentage}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#FFE4E6]">
                <div
                  className="h-full rounded-full bg-[#F43F5E]"
                  style={{ width: `${completionPercentage}%` }}
                />
              </div>
              <Link
                href={statusMeta.href}
                onClick={() => isMobile && setMobileOpen(false)}
                className="inline-flex w-full items-center justify-center rounded-xl border border-[#FECDD3] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#E11D48] hover:bg-[#FFF1F2] transition"
              >
                {statusMeta.action} →
              </Link>
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-2">
            <Link
              href={isApproved ? "/entrepreneur/profile" : "/entrepreneur/profile-completion"}
              onClick={() => isMobile && setMobileOpen(false)}
              className="flex min-w-0 items-center gap-2.5"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={name}
                  className="h-8 w-8 shrink-0 rounded-full border border-[#E2E8F0] object-cover"
                />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F43F5E] text-xs font-bold text-white">
                  {initialLetter}
                </span>
              )}
              {!isMini ? (
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#0F172A]">{name}</p>
                  <p className="truncate text-[10px] font-medium text-[#64748B]">{businessName}</p>
                </div>
              ) : null}
            </Link>
            {!isMini ? (
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                title="Logout"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#FECDD3] hover:bg-[#FFF1F2] hover:text-[#E11D48] transition"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:shrink-0 lg:border-r lg:border-[#E2E8F0] lg:bg-white transition-all duration-200 ${
          collapsed ? "lg:w-[76px]" : "lg:w-[256px]"
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile/Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-[264px] border-r border-[#E2E8F0] bg-white shadow-xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Right-Side Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E2E8F0] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid h-9 w-9 place-items-center rounded-xl border border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Entrepreneur Portal / {headerTitle}
              </p>
              <h1 className="truncate text-base font-black tracking-tight text-[#0F172A] sm:text-lg">
                {headerTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${statusMeta.tone}`}
            >
              {isApproved ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
              {statusMeta.label}
            </span>

            <div className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-[#0F172A]">
              <NotificationBell />
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white py-1 pl-1 pr-2.5 hover:bg-[#F8FAFC] transition"
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt={name} className="h-7 w-7 rounded-full object-cover" />
                ) : (
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-[#F43F5E] text-[11px] font-bold text-white">
                    {initialLetter}
                  </span>
                )}
                <span className="hidden md:inline text-xs font-bold text-[#0F172A]">{name}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
              </button>

              {profileMenuOpen ? (
                <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg z-40">
                  <Link
                    href={isApproved ? "/entrepreneur/profile" : "/entrepreneur/profile-completion"}
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#FFF1F2] hover:text-[#E11D48]"
                  >
                    <UserRound className="h-3.5 w-3.5" />
                    {isApproved ? "My Profile" : "Verification Status"}
                  </Link>
                  <Link
                    href="/entrepreneur/notifications"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#FFF1F2] hover:text-[#E11D48]"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    Notifications
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
