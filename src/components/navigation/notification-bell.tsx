"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  CalendarCheck,
  CheckCheck,
  CreditCard,
  Loader2,
  RotateCcw,
  Star,
  Trash2,
  XCircle,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type Note = {
  id: string;
  type: string;
  title: string;
  body: string;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

function NotificationIcon({ type }: { type: string }) {
  if (type === "PAYMENT_SUCCESS" || type === "PAYMENT_FAILED") {
    return <CreditCard className="h-4 w-4 shrink-0 text-[#059669]" />;
  }
  if (type === "BOOKING_CANCELLED" || type === "REJECTED") {
    return <XCircle className="h-4 w-4 shrink-0 text-rose-600" />;
  }
  if (type === "REFUND") {
    return <RotateCcw className="h-4 w-4 shrink-0 text-amber-600" />;
  }
  if (type === "BOOKING_CREATED" || type === "BOOKING_CONFIRMED" || type === "BOOKING_RESCHEDULED") {
    return <CalendarCheck className="h-4 w-4 shrink-0 text-[#F43F5E]" />;
  }
  return <Star className="h-4 w-4 shrink-0 text-[#0F172A]" />;
}

export function NotificationBell({ notificationsHref }: { notificationsHref?: string } = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const resolvedNotificationsHref =
    notificationsHref || (pathname?.startsWith("/lawyer") ? "/lawyer/dashboard/notifications" : "/notifications");
  const queryClient = useQueryClient();
  const push = useToasts((state) => state.push);

  const [open, setOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const prevUnreadRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const query = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api<{ unread: number; items: Note[] }>("/api/notifications"),
    refetchInterval: 20000,
  });

  // Real-time SSE listener to sync notifications and refresh active dashboard views
  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    const es = new EventSource("/api/notifications/stream");
    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as { unread?: number };
        if (typeof data.unread === "number") {
          if (prevUnreadRef.current !== null && prevUnreadRef.current !== data.unread) {
            void queryClient.invalidateQueries({ queryKey: ["notifications"] });
            router.refresh();
          }
          prevUnreadRef.current = data.unread;
        }
      } catch {
        // Ignore malformed SSE heartbeats
      }
    };
    return () => {
      es.close();
    };
  }, [queryClient, router]);

  // Close on Escape key or click outside
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (confirmClear) {
          setConfirmClear(false);
        } else {
          setOpen(false);
        }
      }
    }
    function onPointerDown(event: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setConfirmClear(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [open, confirmClear]);

  const unread = query.data?.unread ?? 0;
  const items = query.data?.items?.slice(0, 6) ?? [];

  async function markOneRead(id: string) {
    try {
      await api("/api/notifications/read", {
        method: "POST",
        body: JSON.stringify({ id }),
      });
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      router.refresh();
    } catch {
      // Non-blocking
    }
  }

  async function markAllRead() {
    if (busy) return;
    setBusy(true);
    try {
      await api("/api/notifications/read", {
        method: "POST",
        body: JSON.stringify({ all: true }),
      });
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      router.refresh();
      push("All notifications marked as read.", "ok");
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not mark notifications read.", "err");
    } finally {
      setBusy(false);
    }
  }

  async function clearAll() {
    if (busy) return;
    setBusy(true);
    try {
      await api("/api/notifications/clear", { method: "POST" });
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      setConfirmClear(false);
      router.refresh();
      push("All notifications cleared successfully.", "ok");
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not clear notifications.", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        className="relative grid h-11 w-11 place-items-center rounded-xl border border-[#E2E8F0] bg-white transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]/50 focus-visible:outline-2 focus-visible:outline-[#F43F5E]"
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        onClick={() => {
          setOpen((value) => {
            const next = !value;
            if (!next) setConfirmClear(false);
            return next;
          });
        }}
      >
        <Bell className="h-5 w-5 text-[#0F172A]" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#F43F5E] px-1 text-[11px] font-bold text-white shadow-2xs">
            {unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-full z-50 mt-2 w-[min(23rem,calc(100vw-1.5rem))] origin-top-right overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xl animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] px-2 pb-2.5">
            <p className="text-sm font-bold text-[#0F172A]">
              Notifications {unread > 0 ? `(${unread})` : ""}
            </p>
            {!confirmClear ? (
              <div className="flex items-center gap-2.5">
                {unread > 0 ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void markAllRead()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F43F5E] transition hover:text-[#E11D48] hover:underline disabled:opacity-50"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Mark all</span>
                  </button>
                ) : null}
                {items.length > 0 ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#64748B] transition hover:text-[#E11D48] disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear</span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {confirmClear ? (
            <div className="px-2 py-5 text-center space-y-3 animate-in fade-in duration-150">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF1F2] text-[#F43F5E]">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-[#0F172A]">Clear all notifications?</h3>
                <p className="text-xs leading-relaxed text-[#64748B]">
                  This will remove all notifications from your notification list. Your appointments, payments and
                  other records will remain unchanged.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmClear(false)}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void clearAll()}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-3 text-xs font-bold text-white transition hover:bg-[#E11D48] disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  <span>{busy ? "Clearing…" : "Clear All"}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="max-h-[min(20rem,60vh)] overflow-y-auto divide-y divide-[#E2E8F0]">
              {items.length === 0 ? (
                <div className="px-3 py-8 text-center space-y-2 animate-in fade-in duration-150">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF1F2] text-[#F43F5E]">
                    <Bell className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-bold text-[#0F172A]">You&apos;re all caught up!</p>
                  <p className="text-[11px] text-[#64748B]">No new notifications right now.</p>
                </div>
              ) : (
                items.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href || "/notifications"}
                    className={`flex items-start gap-2.5 px-2 py-2.5 transition hover:bg-[#FFF1F2]/60 ${
                      !item.readAt ? "bg-[#FFF1F2]/35" : ""
                    }`}
                    onClick={() => {
                      if (!item.readAt) void markOneRead(item.id);
                      setOpen(false);
                    }}
                  >
                    <div className="mt-0.5">
                      <NotificationIcon type={item.type} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-bold text-[#0F172A]">{item.title}</span>
                        {!item.readAt ? <span className="h-2 w-2 shrink-0 rounded-full bg-[#F43F5E]" /> : null}
                      </div>
                      <span className="mt-0.5 line-clamp-2 block text-[11px] text-[#334155]">{item.body}</span>
                      <span className="mt-1 block text-[10px] text-[#64748B]">
                        {new Date(item.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}

          <Link
            href={resolvedNotificationsHref}
            className="mt-2 block border-t border-[#E2E8F0] px-2 pt-2 text-center text-xs font-bold text-[#F43F5E] transition hover:text-[#E11D48] hover:underline"
            onClick={() => {
              setConfirmClear(false);
              setOpen(false);
            }}
          >
            View all notifications →
          </Link>
        </div>
      ) : null}
    </div>
  );
}
