"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  CalendarCheck,
  CheckCheck,
  CreditCard,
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
    return <CreditCard className="h-4 w-4 text-emerald-600 shrink-0" />;
  }
  if (type === "BOOKING_CANCELLED" || type === "REJECTED") {
    return <XCircle className="h-4 w-4 text-rose-600 shrink-0" />;
  }
  if (type === "REFUND") {
    return <RotateCcw className="h-4 w-4 text-amber-600 shrink-0" />;
  }
  if (type === "BOOKING_CREATED" || type === "BOOKING_CONFIRMED" || type === "BOOKING_RESCHEDULED") {
    return <CalendarCheck className="h-4 w-4 text-[var(--primary-button)] shrink-0" />;
  }
  return <Star className="h-4 w-4 text-[var(--navy)] shrink-0" />;
}

export function NotificationBell() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const push = useToasts((state) => state.push);
  const [open, setOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const prevUnreadRef = useRef<number | null>(null);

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

  const unread = query.data?.unread ?? 0;
  const items = query.data?.items?.slice(0, 6) ?? [];

  async function markOneRead(id: string) {
    try {
      await api("/api/notifications/read", {
        method: "POST",
        body: JSON.stringify({ id }),
      });
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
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
      push("Notifications cleared.", "ok");
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not clear notifications.", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <button
        className="relative grid h-11 w-11 place-items-center rounded-xl border border-line bg-white hover:bg-slate-50 transition"
        type="button"
        aria-expanded={open}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        onClick={() => setOpen((value) => !value)}
      >
        <Bell className="h-5 w-5 text-[var(--navy)]" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--primary-button)] px-1 text-[11px] font-bold text-white">
            {unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-line bg-white p-3 shadow-[var(--shadow-md)] transition-all">
          <div className="flex items-center justify-between gap-2 px-2 pb-2 border-b border-line">
            <p className="text-sm font-bold text-[var(--navy)]">
              Notifications {unread > 0 ? `(${unread})` : ""}
            </p>
            <div className="flex items-center gap-2">
              {unread > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void markAllRead()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary-button)] hover:underline disabled:opacity-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Mark all
                </button>
              )}
              {items.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted hover:text-rose-600 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              )}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-line">
            {items.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-muted">No notifications yet.</p>
            ) : (
              items.map((item) => (
                <Link
                  key={item.id}
                  href={item.href || "/notifications"}
                  className={`flex items-start gap-2.5 px-2 py-2.5 hover:bg-[var(--rose-soft)]/50 transition ${
                    !item.readAt ? "bg-rose-50/30" : ""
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
                      <span className="text-xs font-bold text-[var(--navy)] truncate">{item.title}</span>
                      {!item.readAt && <span className="h-2 w-2 rounded-full bg-[var(--primary-button)] shrink-0" />}
                    </div>
                    <span className="block text-[11px] text-muted line-clamp-2 mt-0.5">{item.body}</span>
                    <span className="block text-[10px] text-slate-400 mt-1">
                      {new Date(item.createdAt).toLocaleString("en-IN")}
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>

          <Link
            href="/notifications"
            className="mt-2 block border-t border-line pt-2 px-2 text-center text-xs font-bold text-[var(--primary-button)] hover:underline"
            onClick={() => setOpen(false)}
          >
            View all notifications →
          </Link>
        </div>
      ) : null}

      {confirmClear ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="surface w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl space-y-3">
            <h3 className="text-base font-bold text-[var(--navy)]">Clear Notifications?</h3>
            <p className="text-xs text-muted leading-relaxed">
              This will remove all notifications from your notification list. Your appointment, payment, and audit records will remain intact.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmClear(false)}
                className="btn-secondary px-3 py-1.5 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void clearAll()}
                className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {busy ? "Clearing…" : "Confirm Clear"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
