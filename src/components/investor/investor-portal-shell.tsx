"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Bell,
  Bookmark,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Handshake,
  HelpCircle,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PanelLeft,
  ShieldCheck,
  TrendingUp,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/common/brand-logo";
import { NotificationBell } from "@/components/navigation/notification-bell";
import type { NavGroup } from "@/components/layout/dashboard-shell";
import { api } from "@/lib/api-client";

const INVESTOR_ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  profile: UserRound,
  shield: ShieldCheck,
  patients: Compass,
  reviews: Bookmark,
  appointments: Handshake,
  earnings: TrendingUp,
  transactions: ArrowLeftRight,
  notifications: Bell,
  support: HelpCircle,
};

const PAGE_TITLES: Record<string, string> = {
  "/investor/dashboard": "Dashboard",
  "/investor/profile": "My Profile",
  "/investor/complete-profile": "Profile Completion",
  "/investor/marketplace": "Explore Opportunities",
  "/investor/shortlisted": "Shortlisted Proposals",
  "/investor/interests": "My Interests",
  "/investor/investments": "My Investments",
  "/investor/transactions": "Transactions",
  "/investor/notifications": "Notifications",
};

export function InvestorPortalShell({
  homeHref,
  name,
  roleSubtitle,
  avatarUrl,
  verificationStatus = "INCOMPLETE",
  userStatus = "PENDING_VERIFICATION",
  completionPercentage = 0,
  groups,
  lockedHrefs = [],
  logoutRedirect = "/investor/login?signedOut=1",
  children,
}: {
  homeHref: string;
  name: string;
  roleSubtitle: string;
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
  const [liveCompletion, setLiveCompletion] = useState(completionPercentage);
  const [liveVerificationStatus, setLiveVerificationStatus] = useState(verificationStatus);
  const [liveName, setLiveName] = useState(name);
  const [liveAvatarUrl, setLiveAvatarUrl] = useState(avatarUrl);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setLiveCompletion(completionPercentage);
    setLiveVerificationStatus(verificationStatus);
    setLiveName(name);
    setLiveAvatarUrl(avatarUrl);
  }, [completionPercentage, verificationStatus, name, avatarUrl]);

  useEffect(() => {
    function onProfileUpdated(event: Event) {
      const detail = (event as CustomEvent<{
        completionPercentage?: number;
        verificationStatus?: string;
        name?: string;
        avatarUrl?: string | null;
      }>).detail;
      if (!detail) return;
      if (typeof detail.completionPercentage === "number") setLiveCompletion(detail.completionPercentage);
      if (typeof detail.verificationStatus === "string") setLiveVerificationStatus(detail.verificationStatus);
      if (typeof detail.name === "string" && detail.name.trim()) setLiveName(detail.name);
      if (detail.avatarUrl !== undefined) setLiveAvatarUrl(detail.avatarUrl);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setProfileMenuOpen(false);
        setMobileOpen(false);
      }
    }
    window.addEventListener("investor:profile-updated", onProfileUpdated);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("investor:profile-updated", onProfileUpdated);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useLayoutEffect(() => {
    const el = navRef.current;
    if (!el) return;
    try {
      const saved = sessionStorage.getItem("investor-sidebar-scroll-top");
      if (saved) el.scrollTop = Number(saved) || 0;
    } catch {
      // ignore storage errors
    }
  }, [pathname]);

  const lockedSet = new Set(lockedHrefs);
  const initialLetter = liveName.trim().charAt(0).toUpperCase() || "I";
  const headerTitle = pathname.startsWith("/investor/proposal/")
    ? "Business Proposal Details"
    : PAGE_TITLES[pathname] || "Investor Portal";

  const effectiveStatus = userStatus === "SUSPENDED" ? "SUSPENDED" : liveVerificationStatus;
  const isApproved = effectiveStatus === "APPROVED" && userStatus === "ACTIVE";

  const statusMeta =
    effectiveStatus === "APPROVED"
      ? {
          label: "Verified Investor",
          tone: "border-emerald-200 bg-emerald-50 text-emerald-700",
          action: "View Profile",
          href: "/investor/profile",
        }
      : effectiveStatus === "PENDING_REVIEW"
        ? {
            label: "Pending Verification",
            tone: "border-amber-200 bg-amber-50 text-amber-800",
            action: "View Application",
            href: "/investor/complete-profile",
          }
        : effectiveStatus === "CHANGES_REQUESTED"
          ? {
              label: "Changes Requested",
              tone: "border-amber-200 bg-amber-50 text-amber-800",
              action: "Update Profile",
              href: "/investor/complete-profile",
            }
          : effectiveStatus === "REJECTED"
            ? {
                label: "Application Rejected",
                tone: "border-red-200 bg-red-50 text-red-700",
                action: "Review Feedback",
                href: "/investor/complete-profile",
              }
            : effectiveStatus === "SUSPENDED"
              ? {
                  label: "Account Suspended",
                  tone: "border-red-200 bg-red-50 text-red-700",
                  action: "Contact Support",
                  href: "/support",
                }
              : {
                  label: "Profile Incomplete",
                  tone: "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]",
                  action: "Complete Profile",
                  href: "/investor/complete-profile",
                };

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
        {/* Anchored Top Brand */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E2E8F0] px-4">
          <Link href={homeHref} className="flex min-w-0 items-center gap-2.5">
            <BrandLogo variant="icon" iconSize={26} href="" />
            {!isMini ? (
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[15px] font-black tracking-tight text-[#0F172A]">
                  Fight D Fear
                </p>
                <p className="truncate text-[10px] font-extrabold tracking-[0.14em] text-[#E11D48] uppercase">
                  INVESTOR PORTAL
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

        {/* Independently Scrollable Navigation */}
        <nav
          ref={isMobile ? undefined : navRef}
          onScroll={
            isMobile
              ? undefined
              : (e) => {
                  try {
                    sessionStorage.setItem("investor-sidebar-scroll-top", String(e.currentTarget.scrollTop));
                  } catch {
                    // ignore storage errors
                  }
                }
          }
          className="min-h-0 flex-1 overflow-y-auto px-3 py-4 space-y-4"
          aria-label="Investor Navigation"
        >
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
                  const isActive =
                    item.href === "/investor/marketplace" && pathname.startsWith("/investor/proposal/")
                      ? true
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const Icon = INVESTOR_ICONS[item.icon || "overview"] || LayoutDashboard;

                  if (isLocked) {
                    return (
                      <span
                        key={item.href}
                        title="Locked until Admin verification"
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium text-[#64748B] bg-slate-50/60 ${
                          isMini ? "justify-center" : ""
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                          {!isMini ? <span className="truncate">{item.label}</span> : null}
                        </span>
                        {!isMini ? <Lock className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" /> : null}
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

        {/* Anchored Bottom Verification Card + Account Footer */}
        <div className="shrink-0 border-t border-[#E2E8F0] p-3 space-y-2.5 bg-white">
          {!isMini ? (
            <div className={`rounded-2xl border p-3 space-y-2 ${statusMeta.tone}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider">
                  {isApproved ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                  {statusMeta.label}
                </span>
                <span className="text-xs font-black text-[#0F172A]">{liveCompletion}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                <div
                  className={`h-full rounded-full ${isApproved ? "bg-emerald-600" : "bg-[#F43F5E]"}`}
                  style={{ width: `${liveCompletion}%` }}
                />
              </div>
              <Link
                href={statusMeta.href}
                onClick={() => isMobile && setMobileOpen(false)}
                className="inline-flex w-full items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0F172A] hover:bg-[#F8FAFC] transition"
              >
                {statusMeta.action} →
              </Link>
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-2">
            <Link
              href={isApproved ? "/investor/profile" : "/investor/complete-profile"}
              onClick={() => isMobile && setMobileOpen(false)}
              className="flex min-w-0 items-center gap-2.5"
            >
              {liveAvatarUrl ? (
                <img
                  src={liveAvatarUrl}
                  alt={liveName}
                  className="h-8 w-8 shrink-0 rounded-full border border-[#E2E8F0] object-cover"
                />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F43F5E] text-xs font-bold text-white">
                  {initialLetter}
                </span>
              )}
              {!isMini ? (
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#0F172A]">{liveName}</p>
                  <p className="truncate text-[10px] font-medium text-[#64748B]">{roleSubtitle}</p>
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
          collapsed ? "lg:w-[76px]" : "lg:w-[260px]"
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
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

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Investor Portal
              </p>
              <h2 className="truncate text-sm font-extrabold text-[#0F172A] sm:text-base">
                {headerTitle}
              </h2>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <Link
              href={statusMeta.href}
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold sm:inline-flex ${statusMeta.tone}`}
            >
              {isApproved ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
              <span>{statusMeta.label}</span>
            </Link>

            <NotificationBell notificationsHref="/investor/notifications" />

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white py-1 pl-1 pr-2.5 hover:border-[#FECDD3] transition"
              >
                {liveAvatarUrl ? (
                  <img src={liveAvatarUrl} alt={liveName} className="h-7 w-7 rounded-full object-cover" />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F43F5E] text-[11px] font-bold text-white">
                    {initialLetter}
                  </span>
                )}
                <span className="hidden max-w-[120px] truncate text-xs font-bold text-[#0F172A] md:inline">
                  {liveName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
              </button>

              {profileMenuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setProfileMenuOpen(false)} />
                  <div className="absolute right-0 z-20 mt-2 w-52 rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                    <div className="border-b border-slate-100 px-3 py-2">
                      <p className="truncate text-xs font-bold text-[#0F172A]">{liveName}</p>
                      <p className="truncate text-[11px] text-[#64748B]">{roleSubtitle}</p>
                    </div>
                    <Link
                      href={isApproved ? "/investor/profile" : "/investor/complete-profile"}
                      onClick={() => setProfileMenuOpen(false)}
                      className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                    >
                      <BriefcaseBusiness className="h-3.5 w-3.5 text-[#64748B]" />
                      {isApproved ? "My Profile" : "Profile Completion"}
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      disabled={loggingOut}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Logout
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
