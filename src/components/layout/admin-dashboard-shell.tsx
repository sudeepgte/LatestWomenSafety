"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  PanelLeft,
  X,
  Menu,
} from "lucide-react";
import { BrandLogo } from "@/components/common/brand-logo";
import { LogoutButton } from "@/components/forms/logout-button";
import { NotificationBell } from "@/components/navigation/notification-bell";
import {
  ADMIN_NAVIGATION,
  type AdminChildNavItem,
  type AdminModuleItem,
} from "@/config/admin-nav";

interface AdminSidebarProps {
  name: string;
  roleLabel: string;
  badges?: Record<string, number>;
  children: React.ReactNode;
}

function isChildActive(pathname: string, href: string) {
  const cleanHref = href.split("?")[0];
  if (cleanHref === "/admin/dashboard") return pathname === cleanHref;
  if (cleanHref === "/admin/pending-proposals" && pathname.startsWith("/admin/proposal-review/")) return true;
  if (cleanHref === "/admin/pending-investors" && pathname.startsWith("/admin/investor-application/")) return true;
  if (cleanHref === "/admin/pending-entrepreneurs" && pathname.startsWith("/admin/entrepreneur-application/")) return true;
  return pathname === cleanHref || pathname.startsWith(`${cleanHref}/`);
}

function isModuleActive(pathname: string, item: AdminModuleItem) {
  if (item.href && isChildActive(pathname, item.href)) return true;
  return Boolean(item.children?.some((child) => isChildActive(pathname, child.href)));
}

export function AdminDashboardShell({
  name,
  roleLabel,
  badges = {},
  children,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);
  const lastScrollTopRef = useRef<number>(0);

  useLayoutEffect(() => {
    const el = navRef.current;
    if (!el) return;
    if (lastScrollTopRef.current > 0 && el.scrollTop !== lastScrollTopRef.current) {
      el.scrollTop = lastScrollTopRef.current;
    } else {
      try {
        const saved = sessionStorage.getItem("admin-sidebar-scroll-top");
        if (saved) {
          const val = Number(saved) || 0;
          if (val > 0) el.scrollTop = val;
        }
      } catch {
        // ignore storage errors
      }
    }
  }, [pathname]);

  // Initialize expanded module based on current URL
  const findActiveModuleId = () => {
    for (const section of ADMIN_NAVIGATION) {
      for (const item of section.items) {
        if (item.children && isModuleActive(pathname, item)) {
          return item.id;
        }
      }
    }
    return null;
  };

  const [expandedModule, setExpandedModule] = useState<string | null>(findActiveModuleId);

  // Sync expanded module on pathname change ONLY if the currently expanded module does not already contain this route
  useEffect(() => {
    setExpandedModule((currentExpanded) => {
      if (currentExpanded) {
        for (const section of ADMIN_NAVIGATION) {
          const currentItem = section.items.find((i) => i.id === currentExpanded);
          if (currentItem?.children && isModuleActive(pathname, currentItem)) {
            return currentExpanded;
          }
        }
      }
      for (const section of ADMIN_NAVIGATION) {
        for (const item of section.items) {
          if (item.children && isModuleActive(pathname, item)) {
            return item.id;
          }
        }
      }
      return currentExpanded;
    });
  }, [pathname]);

  const toggleModule = (moduleId: string) => {
    setExpandedModule((prev) => (prev === moduleId ? null : moduleId));
  };

  const mark = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--bg-page)] text-[var(--text-dark)]">
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <button
          className="fixed inset-0 z-40 bg-[#0f172a]/50 backdrop-blur-xs lg:hidden"
          type="button"
          aria-label="Close navigation drawer"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Admin Sidebar Container */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-full flex-col border-r border-line bg-white shadow-xs transition-all duration-300 lg:static ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0 ${collapsed ? "w-[76px]" : "w-[268px]"}`}
      >
        {/* Fixed Header with Official Brand Logo */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-4">
          <BrandLogo
            variant={collapsed ? "icon" : "sidebar"}
            iconSize={26}
            href="/admin/dashboard"
            subtitle="ADMIN CONSOLE"
          />
          <button
            className="hidden h-9 w-9 place-items-center rounded-xl text-muted hover:bg-slate-100 hover:text-[var(--navy)] transition lg:grid"
            type="button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((v) => !v)}
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <button
            className="grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-slate-100 lg:hidden"
            type="button"
            aria-label="Close drawer"
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Independently Scrollable Navigation Section */}
        <nav
          ref={navRef}
          onScroll={(e) => {
            lastScrollTopRef.current = e.currentTarget.scrollTop;
            try {
              sessionStorage.setItem("admin-sidebar-scroll-top", String(e.currentTarget.scrollTop));
            } catch {
              // ignore storage errors
            }
          }}
          className="flex-1 overflow-y-auto px-3 py-4 scrollbar-thin scrollbar-thumb-slate-200"
          aria-label="Admin Platform Navigation"
        >
          {ADMIN_NAVIGATION.map((section) => (
            <div key={section.id} className="mb-5">
              {!collapsed && (
                <p className="px-3 pb-2 text-[10px] font-bold tracking-[0.16em] text-muted uppercase">
                  {section.label}
                </p>
              )}

              <div className="grid gap-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const hasChildren = Boolean(item.children && item.children.length > 0);
                  const active = isModuleActive(pathname, item);
                  const isExpanded = expandedModule === item.id;
                  const itemBadge = item.badgeKey && badges[item.badgeKey] ? badges[item.badgeKey] : null;

                  // Direct Navigation item (e.g., Dashboard)
                  if (!hasChildren && item.href) {
                    const directActive = isChildActive(pathname, item.href);
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        title={item.label}
                        onClick={() => setMobileOpen(false)}
                        className={`flex min-h-10 items-center gap-3 rounded-xl px-3 text-xs font-semibold transition ${
                          directActive
                            ? "bg-[var(--rose-soft)] text-[var(--primary-button)] font-bold shadow-2xs"
                            : "text-slate-700 hover:bg-slate-100/80 hover:text-[var(--navy)]"
                        } ${collapsed ? "justify-center px-0" : ""}`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${directActive ? "text-[var(--primary-button)]" : "text-slate-500"}`} />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                        {!collapsed && itemBadge && (
                          <span className="ml-auto rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                            {itemBadge}
                          </span>
                        )}
                      </Link>
                    );
                  }

                  // Expandable Accordion Parent Module
                  return (
                    <div key={item.id} className="space-y-1">
                      <button
                        type="button"
                        title={item.label}
                        onClick={() => {
                          if (collapsed) {
                            setCollapsed(false);
                            setExpandedModule(item.id);
                          } else {
                            toggleModule(item.id);
                          }
                        }}
                        className={`flex w-full min-h-10 items-center gap-3 rounded-xl px-3 text-xs font-semibold transition ${
                          active
                            ? "bg-slate-100/80 text-[var(--navy)] font-bold"
                            : "text-slate-700 hover:bg-slate-100/60 hover:text-[var(--navy)]"
                        } ${collapsed ? "justify-center px-0" : ""}`}
                        aria-expanded={isExpanded}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[var(--primary-button)]" : "text-slate-500"}`} />
                        {!collapsed && <span className="truncate text-left flex-1">{item.label}</span>}
                        {!collapsed && itemBadge && (
                          <span className="rounded-full bg-rose-100 px-1.5 py-0.2 text-[10px] font-bold text-rose-700 mr-1">
                            {itemBadge}
                          </span>
                        )}
                        {!collapsed && (
                          <span className="text-slate-400">
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                          </span>
                        )}
                      </button>

                      {/* Submenu Accordion Items */}
                      {!collapsed && isExpanded && item.children && (
                        <div className="ml-4 pl-3 border-l-2 border-slate-100 py-1 space-y-0.5 animate-in fade-in slide-in-from-top-1 duration-150">
                          {item.children.map((child: AdminChildNavItem) => {
                            const childActive = isChildActive(pathname, child.href);
                            const childBadge = child.badgeKey && badges[child.badgeKey] ? badges[child.badgeKey] : null;

                            return (
                              <Link
                                key={child.id}
                                href={child.href}
                                onClick={() => setMobileOpen(false)}
                                className={`flex min-h-8 items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                                  childActive
                                    ? "bg-[var(--rose-soft)] text-[var(--primary-button)] font-bold"
                                    : "text-slate-600 hover:bg-slate-50 hover:text-[var(--navy)]"
                                }`}
                              >
                                <span className="truncate">{child.label}</span>
                                {childBadge && (
                                  <span className="ml-2 rounded-full bg-rose-100 px-1.5 py-0.2 text-[9px] font-bold text-rose-700">
                                    {childBadge}
                                  </span>
                                )}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Fixed Footer Profile and Logout */}
        <div className="shrink-0 border-t border-line p-3 bg-white">
          <div className={`mb-3 flex items-center gap-3 rounded-xl px-2 py-1.5 ${collapsed ? "justify-center px-0" : ""}`}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--navy)] text-xs font-bold text-white shadow-2xs">
              {mark || "A"}
            </span>
            {!collapsed && (
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-[var(--navy)]">{name}</span>
                <span className="block truncate text-[10px] text-muted">{roleLabel}</span>
              </span>
            )}
          </div>
          <LogoutButton className="w-full" compact={collapsed} />
        </div>
      </aside>

      {/* Main Independent Content Area */}
      <div className="flex flex-1 flex-col h-full min-w-0 overflow-hidden">
        {/* Fixed Top Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <button
              className="grid h-10 w-10 place-items-center rounded-xl border border-line text-slate-700 lg:hidden"
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--primary-button)]">Enterprise Administration</p>
              <p className="text-sm font-black text-[var(--navy)]">Fight D Fear Platform Console</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <NotificationBell />
            <div className="hidden sm:flex items-center gap-3 pl-3 border-l border-slate-200">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--rose-soft)] text-xs font-black text-[var(--primary-button)] border border-[var(--rose-border)]">
                {mark || "A"}
              </span>
              <div className="text-left">
                <span className="block text-xs font-bold text-slate-900 leading-tight">{name}</span>
                <span className="block text-[10px] text-slate-500 font-semibold">{roleLabel}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Independent Content Scroll Container */}
        <main className="flex-1 overflow-y-auto px-4 py-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
