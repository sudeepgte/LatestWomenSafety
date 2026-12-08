"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export type NotificationRow = {
  id: string;
  type: string;
  title: string;
  body: string;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

function TypeIcon({ type }: { type: string }) {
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

export function NotificationCenter({ initialItems }: { initialItems: NotificationRow[] }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const push = useToasts((state) => state.push);
  const [items, setItems] = useState(initialItems);
  const [filter, setFilter] = useState<"ALL" | "UNREAD" | "READ">("ALL");
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const unreadCount = items.filter((i) => !i.readAt).length;
  const visibleItems = items.filter((i) =>
    filter === "UNREAD" ? !i.readAt : filter === "READ" ? Boolean(i.readAt) : true,
  );

  async function markOneRead(id: string) {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, readAt: n.readAt || new Date().toISOString() } : n)));
    await api("/api/notifications/read", {
      method: "POST",
      body: JSON.stringify({ id }),
    }).catch(() => {});
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }

  async function markAllRead() {
    if (busy) return;
    setBusy(true);
    try {
      await api("/api/notifications/read", {
        method: "POST",
        body: JSON.stringify({ all: true }),
      });
      const now = new Date().toISOString();
      setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || now })));
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      push("All notifications marked as read.", "ok");
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not mark all as read.", "err");
    } finally {
      setBusy(false);
    }
  }

  async function clearAll() {
    if (busy) return;
    setBusy(true);
    try {
      await api("/api/notifications/clear", { method: "POST" });
      setItems([]);
      setConfirmClear(false);
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      push("Notifications cleared.", "ok");
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not clear notifications.", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-3xl px-4 py-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[var(--navy)]">Notifications</h1>
          <p className="text-xs text-muted mt-0.5">
            {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? "s" : ""}` : "All caught up"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || unreadCount === 0}
            onClick={() => void markAllRead()}
            className="btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold disabled:opacity-50"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            <span>Mark All as Read</span>
          </button>
          <button
            type="button"
            disabled={busy || items.length === 0}
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Notifications</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: "ALL", label: `All (${items.length})` },
            { key: "UNREAD", label: `Unread (${unreadCount})` },
            { key: "READ", label: `Read (${items.length - unreadCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              filter === tab.key
                ? "border-[#F43F5E] bg-[#FFF1F2] text-[#E11D48]"
                : "border-line bg-white text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visibleItems.length === 0 ? (
        <div className="surface rounded-2xl border border-line p-12 text-center text-xs text-muted space-y-2">
          <Bell className="mx-auto h-8 w-8 text-slate-300" />
          <p className="font-semibold text-[var(--navy)]">
            {items.length === 0 ? "No notifications" : `No ${filter.toLowerCase()} notifications`}
          </p>
          <p>Booking, payment, review, and consultation updates appear here in real time.</p>
        </div>
      ) : (
        <div className="surface rounded-2xl border border-line divide-y divide-line overflow-hidden">
          {visibleItems.map((item) => (
            <Link
              key={item.id}
              href={item.href || "/dashboard"}
              onClick={() => {
                if (!item.readAt) void markOneRead(item.id);
              }}
              className={`flex items-start gap-3 p-4 hover:bg-slate-50 transition ${
                !item.readAt ? "bg-rose-50/35" : "bg-white"
              }`}
            >
              <div className="mt-0.5">
                <TypeIcon type={item.type} />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-sm text-[var(--navy)]">{item.title}</p>
                  {!item.readAt ? (
                    <span className="rounded-full bg-[var(--primary-button)] px-2 py-0.5 text-[10px] font-bold text-white">
                      Unread
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-[var(--text-dark)] leading-relaxed">{item.body}</p>
                <p className="text-[11px] text-muted">
                  {new Date(item.createdAt).toLocaleString("en-IN")}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}

      {confirmClear ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="surface w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-3">
            <h2 className="text-base font-bold text-[var(--navy)]">Clear Notifications?</h2>
            <p className="text-xs text-muted leading-relaxed">
              These notifications will be removed from your notification list. Your bookings, payments, consultations, and audit records will not be deleted.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmClear(false)}
                className="btn-secondary px-3.5 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void clearAll()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {busy ? "Clearing…" : "Confirm Clear"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
