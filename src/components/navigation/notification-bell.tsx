"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

type Note = { id: string; title: string; body: string; href: string | null; readAt: string | null; createdAt: string };

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api<{ unread: number; items: Note[] }>("/api/notifications"),
    refetchInterval: 20000,
  });
  const unread = query.data?.unread ?? 0;
  const items = query.data?.items?.slice(0, 5) ?? [];
  return (
    <div className="relative">
      <button className="relative grid h-11 w-11 place-items-center rounded-xl border border-line" type="button" aria-expanded={open} aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} onClick={() => setOpen((value) => !value)}>
        <Bell className="h-5 w-5" />
        {unread > 0 ? <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--primary-button)] px-1 text-[11px] font-bold text-white">{unread}</span> : null}
      </button>
      {open ? (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-2xl border border-line bg-white p-3 shadow-[var(--shadow-md)]">
          <p className="px-2 text-sm font-semibold text-[var(--navy)]">Notifications</p>
          {items.length === 0 ? <p className="px-2 py-4 text-sm text-muted">No notifications yet.</p> : items.map((item) => (
            <Link key={item.id} href={item.href || "/notifications"} className="mt-2 block rounded-xl px-2 py-2 hover:bg-[var(--rose-soft)]" onClick={() => setOpen(false)}>
              <span className="block text-sm font-medium">{item.title}</span>
              <span className="block text-xs text-muted">{item.body}</span>
            </Link>
          ))}
          <Link href="/notifications" className="mt-2 block px-2 text-sm font-semibold text-[var(--primary-button)]" onClick={() => setOpen(false)}>View all notifications</Link>
        </div>
      ) : null}
    </div>
  );
}
