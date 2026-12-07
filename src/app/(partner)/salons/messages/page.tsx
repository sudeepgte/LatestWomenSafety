"use client";

import { useEffect, useState } from "react";
import { MessageSquare, Search, Send } from "lucide-react";
import { api } from "@/lib/api-client";
import { EmptyNote, GlowPageHeader } from "@/components/glow/glow-ui";

type Conversation = {
  id: string;
  module: string;
  peer?: { id: string; name: string } | null;
  latestMessage?: { body: string; createdAt: string } | null;
  unreadCount?: number;
};

export default function Page() {
  const [items, setItems] = useState<Conversation[]>([]);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [messages, setMessages] = useState<{ id: string; body: string; senderId: string; createdAt: string }[]>([]);
  const [text, setText] = useState("");
  const [me, setMe] = useState("");

  useEffect(() => {
    void api<{ user?: { id: string } }>("/api/auth/me").then((result) => setMe(result.user?.id || ""));
    void api<Conversation[]>("/api/conversations").then((rows) => setItems(rows.filter((row) => row.module === "GLOW_SPACE")));
  }, []);

  useEffect(() => {
    if (!active) return;
    void api<{ messages: { id: string; body: string; senderId: string; createdAt: string }[] }>(`/api/conversations/${active}`).then(
      (result) => setMessages(result.messages || []),
    );
  }, [active]);

  const filtered = items.filter((c) => (c.peer?.name || "Customer").toLowerCase().includes(search.toLowerCase()));
  const current = items.find((item) => item.id === active);

  return (
    <div className="space-y-5">
      <GlowPageHeader eyebrow="CLIENT COMMUNICATION" title="Messages" description="Direct conversations with customers who have confirmed Glow Space bookings." />

      <section className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="rounded-3xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
          <div className="relative">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#94a3b8]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations…"
              className="w-full rounded-xl border border-[#e2e8f0] py-2 pr-3 pl-9 text-xs"
            />
          </div>
          <div className="mt-3 space-y-1.5">
            {filtered.length === 0 ? (
              <EmptyNote title="No conversations" body="A conversation opens with a customer after a Glow Space booking is confirmed." />
            ) : (
              filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-left text-xs transition ${
                    active === item.id ? "bg-[#fff1f2] text-[#e11d48] ring-1 ring-[#fecdd3]" : "hover:bg-[#f8fafc]"
                  }`}
                  onClick={() => setActive(item.id)}
                >
                  <div className="min-w-0">
                    <span className="block truncate font-bold text-[#0f172a]">{item.peer?.name || "Customer"}</span>
                    <span className="block truncate text-[11px] text-[#64748b]">{item.latestMessage?.body || "No messages yet"}</span>
                  </div>
                  {item.unreadCount ? (
                    <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-[#f43f5e] px-1 text-[10px] font-bold text-white">
                      {item.unreadCount}
                    </span>
                  ) : null}
                </button>
              ))
            )}
          </div>
        </aside>

        <div className="flex min-h-[440px] flex-col rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
          {current ? (
            <div className="flex items-center gap-2.5 border-b border-[#f1f5f9] pb-3">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#fff1f2] text-xs font-black text-[#e11d48]">
                {(current.peer?.name || "C").slice(0, 1).toUpperCase()}
              </div>
              <p className="text-sm font-extrabold text-[#0f172a]">{current.peer?.name}</p>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-center text-sm text-[#64748b]">
              <MessageSquare className="mb-2 h-8 w-8 text-[#fecdd3]" />
              Select a customer conversation to view messages.
            </div>
          )}

          {current ? (
            <>
              <div className="my-4 flex-1 space-y-2.5 overflow-y-auto pr-1">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                      message.senderId === me ? "ml-auto bg-[#f43f5e] text-white" : "bg-[#f8fafc] text-[#0f172a] border border-[#e2e8f0]"
                    }`}
                  >
                    <p>{message.body}</p>
                    <p className={`mt-1 text-[10px] ${message.senderId === me ? "text-white/80" : "text-[#94a3b8]"}`}>
                      {new Date(message.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                ))}
              </div>
              <form
                className="flex gap-2 border-t border-[#f1f5f9] pt-3"
                onSubmit={async (event) => {
                  event.preventDefault();
                  if (!text.trim()) return;
                  await api(`/api/conversations/${active}/messages`, { method: "POST", body: JSON.stringify({ body: text.trim() }) });
                  setText("");
                  const result = await api<{ messages: { id: string; body: string; senderId: string; createdAt: string }[] }>(
                    `/api/conversations/${active}`,
                  );
                  setMessages(result.messages || []);
                }}
              >
                <textarea
                  className="min-h-12 flex-1 rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="Write a message…"
                />
                <button className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 text-xs font-bold text-white transition hover:bg-[#e11d48]" type="submit">
                  <Send className="h-3.5 w-3.5" /> Send
                </button>
              </form>
            </>
          ) : null}
        </div>
      </section>
    </div>
  );
}
