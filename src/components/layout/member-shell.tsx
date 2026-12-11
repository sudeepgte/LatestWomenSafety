"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { CreatorCallBridge } from "@/components/creator-hub/creator-call-bridge";
import {
  LayoutDashboard,
  CircleUser,
  Compass,
  CalendarDays,
  Scale,
  Briefcase,
  Dumbbell,
  Sparkles,
  Shield,
  Ticket,
  MessageSquare,
  Bell,
  CreditCard,
  Star,
  Settings,
  HelpCircle,
  PanelLeft,
  Menu,
  X,
  ChevronDown,
  ShieldAlert,
  ArrowRight,
  LogOut,
  ChevronRight,
  CheckCircle2,
  Lock,
  Sparkle,
  Search,
  Clapperboard,
  CircleDot,
  Users,
  UserPlus,
  Bookmark,
  FileText,
  UserCheck,
  ShieldCheck,
  Plus,
  type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/common/brand-logo";
import { NotificationBell } from "@/components/navigation/notification-bell";
import { LogoutButton } from "@/components/forms/logout-button";
import {
  ExploreServicesLink,
  scrollToExploreServices,
} from "@/components/navigation/explore-services-link";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  exact?: boolean;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const MEMBER_NAV_GROUPS: NavGroup[] = [
  {
    label: "MY WORKSPACE",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
      { href: "/profile", label: "My Profile", icon: CircleUser, exact: true },
      { href: "/dashboard#explore-services", label: "Explore Services", icon: Compass, exact: true },
    ],
  },
  {
    label: "MY BOOKINGS & SERVICES",
    items: [
      { href: "/doctors/myAppointments", label: "Doctor Appointments", icon: CalendarDays },
      { href: "/lawyers/consultations", label: "Legal Consultations", icon: Scale },
      { href: "/lawyers/matters", label: "My Legal Matters", icon: Briefcase },
      { href: "/fitness/my-bookings", label: "Fitness & Memberships", icon: Dumbbell },
      { href: "/user/bookings", label: "Glow Space Bookings", icon: Sparkles },
      { href: "/centres/my-enrollments", label: "Martial Arts Enrollments", icon: Shield },
      { href: "/women-events/my-registrations", label: "Event Registrations", icon: Ticket },
    ],
  },
  {
    label: "COMMUNICATION",
    items: [
      { href: "/messages", label: "Messages", icon: MessageSquare },
      { href: "/notifications", label: "Notifications", icon: Bell },
    ],
  },
  {
    label: "ACCOUNT & SUPPORT",
    items: [
      { href: "/payments", label: "Payment History", icon: CreditCard },
      { href: "/reviews", label: "My Reviews", icon: Star },
      { href: "/settings", label: "Settings", icon: Settings },
      { href: "/support", label: "Help & Support", icon: HelpCircle },
    ],
  },
];

export const CREATOR_HUB_SUBNAV: NavItem[] = [
  { href: "/dashboard/creator-hub", label: "Community Feed", icon: Sparkle, exact: true },
  { href: "/dashboard/creator-hub/explore", label: "Explore", icon: Search },
  { href: "/dashboard/creator-hub/reels", label: "Reels", icon: Clapperboard },
  { href: "/dashboard/creator-hub/stories", label: "Stories", icon: CircleDot },
  { href: "/dashboard/creator-hub/groups", label: "My Groups", icon: Users },
  { href: "/dashboard/creator-hub/messages", label: "Messages", icon: MessageSquare },
  { href: "/dashboard/creator-hub/requests", label: "Follow Requests", icon: UserPlus },
  { href: "/dashboard/creator-hub/saved", label: "Saved Content", icon: Bookmark },
  { href: "/dashboard/creator-hub/my-content", label: "My Content", icon: FileText },
  { href: "/dashboard/creator-hub/profile/me", label: "My Profile", icon: UserCheck },
  { href: "/dashboard/creator-hub/settings", label: "Privacy & Safety", icon: ShieldCheck },
];

function isRouteActive(pathname: string, href: string, exact?: boolean): boolean {
  if (exact || href === "/dashboard" || href === "/profile" || href === "/doctors") {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MemberShell({
  name,
  email,
  avatarUrl,
  profileCompletion = 100,
  unreadMessages = 0,
  unreadNotifications = 0,
  children,
}: {
  name: string;
  email: string;
  avatarUrl?: string | null;
  profileCompletion?: number;
  unreadMessages?: number;
  unreadNotifications?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isCreatorHub = pathname.startsWith("/dashboard/creator-hub");
  const navRef = useRef<HTMLElement | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [creatorHubOpen, setCreatorHubOpen] = useState(() => pathname.startsWith("/dashboard/creator-hub"));
  const [activeSection, setActiveSection] = useState<"overview" | "explore-services">("overview");

  useLayoutEffect(() => {
    const el = navRef.current;
    if (!el) return;
    try {
      const saved = sessionStorage.getItem("member-sidebar-scroll-top");
      if (saved) el.scrollTop = Number(saved) || 0;
    } catch {
      // ignore storage errors
    }
  }, [pathname]);

  // Close menus on route change
  useEffect(() => {
    setSidebarOpen(false);
    setAccountMenuOpen(false);
    if (pathname.startsWith("/dashboard/creator-hub")) {
      setCreatorHubOpen(true);
    }
  }, [pathname]);

  // Synchronize dashboard Overview vs Explore Services active state and hash scrolling
  useEffect(() => {
    if (pathname !== "/dashboard") {
      setActiveSection("overview");
      return;
    }

    if (window.location.hash === "#explore-services") {
      setActiveSection("explore-services");
      const timer = window.setTimeout(() => {
        scrollToExploreServices();
      }, 60);
      return () => window.clearTimeout(timer);
    }

    setActiveSection("overview");
  }, [pathname]);

  useEffect(() => {
    if (pathname !== "/dashboard") return;

    const target = document.getElementById("explore-services");
    if (!target) return;

    const handleExploreEvent = () => setActiveSection("explore-services");
    const handleHashChange = () => {
      setActiveSection(window.location.hash === "#explore-services" ? "explore-services" : "overview");
    };

    window.addEventListener("fdf:explore-services", handleExploreEvent);
    window.addEventListener("hashchange", handleHashChange);

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setActiveSection(entry.isIntersecting ? "explore-services" : "overview");
      },
      { rootMargin: "-80px 0px -45% 0px", threshold: 0.05 }
    );
    observer.observe(target);

    return () => {
      observer.disconnect();
      window.removeEventListener("fdf:explore-services", handleExploreEvent);
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, [pathname]);

  // Find active item
  const allItems = [...MEMBER_NAV_GROUPS.flatMap((g) => g.items), ...CREATOR_HUB_SUBNAV];
  const isItemActive = (item: NavItem) => {
    if (item.href === "/dashboard") {
      return pathname === "/dashboard" && activeSection === "overview";
    }
    if (item.href === "/dashboard#explore-services") {
      return pathname === "/dashboard" && activeSection === "explore-services";
    }
    if (item.href === "/dashboard/creator-hub/profile/me" && pathname.startsWith("/dashboard/creator-hub/profile/")) {
      return pathname === "/dashboard/creator-hub/profile/me";
    }
    return isRouteActive(pathname, item.href, item.exact);
  };
  const activeItem = allItems.find((item) => isItemActive(item));
  const currentTitle = activeItem
    ? activeItem.label
    : pathname.startsWith("/dashboard/creator-hub")
      ? "Creator Hub"
      : "Member Workspace";

  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "M";

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a] lg:flex">
      {/* Mobile Backdrop */}
      {sidebarOpen ? (
        <button
          className="fixed inset-0 z-40 bg-[#0f172a]/50 backdrop-blur-xs lg:hidden"
          type="button"
          aria-label="Close menu"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      {/* Grouped Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#e2e8f0] bg-white transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } ${collapsed ? "w-72 lg:w-[68px]" : "w-72 lg:w-[236px]"}`}
      >
        {/* Sidebar Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#e2e8f0] px-4">
          <BrandLogo
            variant={collapsed ? "icon" : "sidebar"}
            iconSize={26}
            href="/dashboard"
            subtitle="Member Portal"
          />
          <button
            className="hidden h-8 w-8 place-items-center rounded-lg text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f172a] transition lg:grid"
            type="button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((v) => !v)}
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <button
            className="grid h-8 w-8 place-items-center rounded-lg text-[#64748b] hover:bg-[#f1f5f9] lg:hidden"
            type="button"
            aria-label="Close sidebar"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Area */}
        <nav
          ref={navRef}
          onScroll={(e) => {
            try {
              sessionStorage.setItem("member-sidebar-scroll-top", String(e.currentTarget.scrollTop));
            } catch {
              // ignore storage errors
            }
          }}
          className="flex-1 overflow-y-auto px-2.5 py-3.5 space-y-5 scrollbar-thin scrollbar-thumb-slate-200"
          aria-label="Member Workspace Navigation"
        >
          {MEMBER_NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!collapsed && (
                <p className="px-3 pb-1.5 text-[10px] font-bold tracking-[0.14em] text-[#94a3b8] uppercase">
                  {group.label}
                </p>
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isItemActive(item);
                  const badgeCount =
                    item.href === "/messages"
                      ? unreadMessages
                      : item.href === "/notifications"
                      ? unreadNotifications
                      : item.badge;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      onClick={(e) => {
                        setSidebarOpen(false);
                        if (item.href === "/dashboard#explore-services" && pathname === "/dashboard") {
                          e.preventDefault();
                          setActiveSection("explore-services");
                          scrollToExploreServices();
                        } else if (item.href === "/dashboard" && pathname === "/dashboard") {
                          setActiveSection("overview");
                        }
                      }}
                      className={`group relative flex min-h-[42px] items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                        active
                          ? "bg-[#fff1f2] text-[#f43f5e] shadow-xs font-bold"
                          : "text-[#334155] hover:bg-[#f8fafc] hover:text-[#0f172a]"
                      } ${collapsed ? "justify-center px-0" : ""}`}
                    >
                      {/* Active indicator bar */}
                      {active && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-md bg-[#f43f5e]" />
                      )}

                      <Icon
                        className={`h-4 w-4 shrink-0 transition-transform group-hover:scale-105 ${
                          active ? "text-[#f43f5e]" : "text-[#64748b] group-hover:text-[#0f172a]"
                        }`}
                      />

                      {!collapsed && <span className="truncate">{item.label}</span>}

                      {!collapsed && badgeCount && badgeCount > 0 ? (
                        <span className="ml-auto rounded-full bg-[#f43f5e] px-2 py-0.5 text-[10px] font-bold text-white shadow-2xs">
                          {badgeCount}
                        </span>
                      ) : null}

                      {/* Tooltip on collapsed desktop view */}
                      {collapsed && (
                        <div className="pointer-events-none absolute left-full ml-2 hidden whitespace-nowrap rounded-lg bg-[#0f172a] px-2.5 py-1 text-[11px] font-medium text-white shadow-md group-hover:block z-50">
                          {item.label}
                          {badgeCount && badgeCount > 0 ? ` (${badgeCount})` : ""}
                        </div>
                      )}
                    </Link>
                  );
                })}
              </div>
              {group.label === "MY WORKSPACE" && (
                <div className="mt-2 pt-2 border-t border-[#f1f5f9]">
                  {collapsed ? (
                    <Link
                      href="/dashboard/creator-hub"
                      title="Creator Hub"
                      className={`group relative flex min-h-[42px] items-center justify-center rounded-xl px-0 py-2 text-xs font-semibold transition-all ${
                        pathname.startsWith("/dashboard/creator-hub")
                          ? "bg-[#fff1f2] text-[#f43f5e] shadow-xs font-bold"
                          : "text-[#334155] hover:bg-[#f8fafc] hover:text-[#0f172a]"
                      }`}
                    >
                      <Sparkle className="h-4 w-4 shrink-0" />
                      <div className="pointer-events-none absolute left-full ml-2 hidden whitespace-nowrap rounded-lg bg-[#0f172a] px-2.5 py-1 text-[11px] font-medium text-white shadow-md group-hover:block z-50">
                        Creator Hub
                      </div>
                    </Link>
                  ) : (
                    <div>
                      <button
                        type="button"
                        aria-expanded={creatorHubOpen}
                        onClick={() => setCreatorHubOpen((v) => !v)}
                        className={`group relative flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                          pathname.startsWith("/dashboard/creator-hub")
                            ? "bg-[#fff1f2] text-[#f43f5e] font-bold"
                            : "text-[#334155] hover:bg-[#f8fafc] hover:text-[#0f172a]"
                        }`}
                      >
                        <Sparkle
                          className={`h-4 w-4 shrink-0 ${
                            pathname.startsWith("/dashboard/creator-hub")
                              ? "text-[#f43f5e]"
                              : "text-[#64748b] group-hover:text-[#0f172a]"
                          }`}
                        />
                        <span className="truncate">Creator Hub</span>
                        <ChevronDown
                          className={`ml-auto h-3.5 w-3.5 text-[#64748b] transition-transform ${
                            creatorHubOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {creatorHubOpen && (
                        <div className="mt-1 ml-3 space-y-0.5 border-l border-[#e2e8f0] pl-2.5">
                          {CREATOR_HUB_SUBNAV.map((sub) => {
                            const SubIcon = sub.icon;
                            const subActive = isItemActive(sub);
                            return (
                              <Link
                                key={sub.href}
                                href={sub.href}
                                aria-current={subActive ? "page" : undefined}
                                onClick={() => setSidebarOpen(false)}
                                className={`relative flex min-h-[34px] items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition-all ${
                                  subActive
                                    ? "bg-[#fff1f2] font-bold text-[#e11d48] before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-0.5 before:rounded-full before:bg-[#f43f5e]"
                                    : "font-medium text-[#475569] hover:bg-[#f8fafc] hover:text-[#0f172a]"
                                }`}
                              >
                                <SubIcon
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    subActive ? "text-[#e11d48]" : "text-[#94a3b8]"
                                  }`}
                                />
                                <span className="truncate">{sub.label}</span>
                                {sub.href === "/dashboard/creator-hub/messages" && unreadMessages > 0 ? (
                                  <span className="ml-auto rounded-full bg-[#f43f5e] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    {unreadMessages > 99 ? "99+" : unreadMessages}
                                  </span>
                                ) : null}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {/* Compact Safety Shortcut Card (shown when expanded) */}
          {!collapsed && (
            <div className="rounded-2xl border border-[#fecdd3] bg-gradient-to-br from-[#fff1f2] to-white p-3.5 shadow-2xs mt-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#f43f5e]">
                <ShieldAlert className="h-4 w-4" />
                <span>Emergency Ready</span>
              </div>
              <p className="mt-1 text-[11px] text-[#64748b] leading-tight">
                Quick dial 112 (Police) or 1091 (Women Helpline) anytime.
              </p>
              <div className="mt-2.5 flex items-center justify-between border-t border-[#fecdd3]/60 pt-2">
                <a
                  href="tel:112"
                  className="rounded-lg bg-[#f43f5e] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#e11d48] transition"
                >
                  Call 112
                </a>
                <Link
                  href="/profile#emergency-contact"
                  className="text-[10px] font-semibold text-[#f43f5e] hover:underline"
                >
                  Manage SOS Contacts →
                </Link>
              </div>
            </div>
          )}
        </nav>

        {/* Sticky Account Footer */}
        <div className="shrink-0 border-t border-[#e2e8f0] p-3 bg-white">
          <div
            className={`flex items-center gap-3 rounded-xl p-2 transition ${
              collapsed ? "justify-center" : "bg-[#f8fafc] border border-[#e2e8f0]/80"
            }`}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={name}
                className="h-9 w-9 shrink-0 rounded-full border border-[#cbd5e1] object-cover"
              />
            ) : (
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#0f172a] text-xs font-bold text-white shadow-2xs">
                {initials}
              </span>
            )}

            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[#0f172a]">{name}</p>
                <p className="truncate text-[11px] text-[#64748b]">{email}</p>
              </div>
            )}
          </div>

          {!collapsed && (
            <div className="mt-2">
              <LogoutButton
                className="w-full text-xs font-bold py-2 justify-center"
                redirectTo="/"
              />
            </div>
          )}
        </div>
      </aside>

      {/* Main Workspace Frame */}
      <div className="min-w-0 flex-1 flex flex-col">
        {/* Shared Member Navbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#e2e8f0] bg-white/95 px-4 backdrop-blur-md lg:px-8">
          {/* Left: Hamburger & Page Title / Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#e2e8f0] text-[#0f172a] hover:bg-[#f8fafc] lg:hidden"
              type="button"
              aria-expanded={sidebarOpen}
              aria-label="Open navigation drawer"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-semibold text-[#94a3b8]">
                <Link href="/dashboard" className="whitespace-nowrap hover:text-[#0f172a] transition">
                  Member Portal
                </Link>
                <span>/</span>
                <span className="text-[#64748b] truncate">{currentTitle}</span>
              </div>
              <h1 className="truncate text-base font-extrabold text-[#0f172a] tracking-tight">
                {currentTitle}
              </h1>
            </div>
          </div>

          {/* Right: Actions, Notification Bell, Profile Dropdown */}
          <div className="flex items-center gap-3">
            {/* Quick Explore Services CTA */}
            <ExploreServicesLink
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-bold text-[#0f172a] shadow-2xs hover:bg-[#f8fafc] hover:border-[#cbd5e1] transition"
            >
              <Compass className="h-3.5 w-3.5 text-[#f43f5e]" />
              <span>Explore Services</span>
            </ExploreServicesLink>

            {/* Notification Bell */}
            <NotificationBell />

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-[#f8fafc] transition border border-transparent hover:border-[#e2e8f0]"
                aria-expanded={accountMenuOpen}
                aria-haspopup="true"
                onClick={() => setAccountMenuOpen((v) => !v)}
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={name}
                    className="h-8 w-8 rounded-full border border-[#cbd5e1] object-cover"
                  />
                ) : (
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-[#0f172a] text-xs font-bold text-white shadow-2xs">
                    {initials}
                  </span>
                )}
                <span className="hidden md:block text-xs font-bold text-[#0f172a] max-w-[120px] truncate">
                  {name}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#64748b] hidden md:block" />
              </button>

              {accountMenuOpen && (
                <div
                  className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-[#e2e8f0] bg-white p-2 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-100"
                  role="menu"
                >
                  <div className="px-3 py-2 border-b border-[#f1f5f9] mb-1">
                    <p className="text-xs font-bold text-[#0f172a] truncate">{name}</p>
                    <p className="text-[11px] text-[#64748b] truncate">{email}</p>
                    <span className="inline-block mt-1 rounded-full bg-[#fff1f2] px-2 py-0.5 text-[9px] font-bold text-[#f43f5e]">
                      Verified Member
                    </span>
                  </div>

                  <Link
                    href="/profile"
                    role="menuitem"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc] hover:text-[#0f172a] transition"
                    onClick={() => setAccountMenuOpen(false)}
                  >
                    <CircleUser className="h-4 w-4 text-[#64748b]" />
                    <span>My Profile</span>
                  </Link>

                  <Link
                    href="/settings"
                    role="menuitem"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc] hover:text-[#0f172a] transition"
                    onClick={() => setAccountMenuOpen(false)}
                  >
                    <Settings className="h-4 w-4 text-[#64748b]" />
                    <span>Settings</span>
                  </Link>

                  <Link
                    href="/support"
                    role="menuitem"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc] hover:text-[#0f172a] transition"
                    onClick={() => setAccountMenuOpen(false)}
                  >
                    <HelpCircle className="h-4 w-4 text-[#64748b]" />
                    <span>Help & Support</span>
                  </Link>

                  <div className="border-t border-[#f1f5f9] my-1 pt-1">
                    <LogoutButton
                      className="w-full text-xs font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700 py-1.5 px-3 rounded-xl justify-start"
                      redirectTo="/"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content Workspace */}
        <main
          className={
            isCreatorHub
              ? "flex-1 w-full px-3 py-4 sm:px-5 md:px-6 lg:px-7 lg:py-6 pb-24 lg:pb-7"
              : "flex-1 p-4 md:p-6 lg:p-8 max-w-[1440px] w-full mx-auto"
          }
        >
          {children}
        </main>

        {isCreatorHub ? (
          <nav
            aria-label="Creator Hub Mobile Navigation"
            className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#e2e8f0] bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
          >
            <div className="grid grid-cols-5 items-center px-2 py-1.5">
              <Link
                href="/dashboard/creator-hub"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition ${
                  pathname === "/dashboard/creator-hub" ? "text-[#f43f5e]" : "text-[#64748b]"
                }`}
              >
                <Sparkle className="h-4.5 w-4.5" />
                <span>Feed</span>
              </Link>
              <Link
                href="/dashboard/creator-hub/explore"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition ${
                  pathname.startsWith("/dashboard/creator-hub/explore") ? "text-[#f43f5e]" : "text-[#64748b]"
                }`}
              >
                <Search className="h-4.5 w-4.5" />
                <span>Explore</span>
              </Link>
              <Link
                href="/dashboard/creator-hub?create=post"
                onClick={(e) => {
                  if (pathname === "/dashboard/creator-hub") {
                    e.preventDefault();
                    window.dispatchEvent(new CustomEvent("fdf:creator-hub-open-create"));
                  }
                }}
                aria-label="Create post"
                className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f43f5e] text-white shadow-sm hover:bg-[#e11d48] active:scale-95 transition"
              >
                <Plus className="h-5 w-5" />
              </Link>
              <Link
                href="/dashboard/creator-hub/reels"
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition ${
                  pathname.startsWith("/dashboard/creator-hub/reels") ? "text-[#f43f5e]" : "text-[#64748b]"
                }`}
              >
                <Clapperboard className="h-4.5 w-4.5" />
                <span>Reels</span>
              </Link>
              <Link
                href="/dashboard/creator-hub/messages"
                className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition ${
                  pathname.startsWith("/dashboard/creator-hub/messages") ? "text-[#f43f5e]" : "text-[#64748b]"
                }`}
              >
                <MessageSquare className="h-4.5 w-4.5" />
                <span>Messages</span>
                {unreadMessages > 0 ? (
                  <span className="absolute top-1.5 right-3 h-2 w-2 rounded-full bg-[#f43f5e]" />
                ) : null}
              </Link>
            </div>
          </nav>
        ) : null}
        {isCreatorHub ? <CreatorCallBridge /> : null}
      </div>
    </div>
  );
}
