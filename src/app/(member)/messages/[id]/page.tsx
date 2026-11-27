import Link from "next/link";
import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";
import { requirePageUser } from "@/server/auth/page-guard";
import { getConversation, listConversations } from "@/server/services/chat-service";
import { MessageComposer } from "@/components/forms/message-composer";
import { initials } from "@/components/doctors/ui";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  try {
    const id = (await params).id;
    const [conversation, items] = await Promise.all([getConversation(user.id, id), listConversations(user.id)]);
    const title = conversation.participants.filter((person) => person.user.id !== user.id).map((person) => person.user.name).join(", ") || "Conversation";
    return (
      <section className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <h2 className="text-sm font-semibold text-muted">Conversations</h2>
          <div className="mt-3 grid gap-2">
            {items.map((item) => {
              const name = item.participants.filter((person) => person.user.id !== user.id).map((person) => person.user.name).join(", ") || "Conversation";
              const active = item.id === id;
              return (
                <Link key={item.id} href={`/messages/${item.id}`} className={`block rounded-xl border px-3 py-3 text-sm ${active ? "border-[var(--rose-border)] bg-[var(--rose-soft)]" : "border-line bg-white"}`}>
                  <span className="font-semibold">{name}</span>
                  <span className="mt-1 block truncate text-muted">{item.messages[0]?.body || "No messages yet"}</span>
                </Link>
              );
            })}
          </div>
        </aside>
        <div className="surface flex min-h-[32rem] flex-col p-4 md:p-5">
          <div className="flex items-center gap-3 border-b border-line pb-4">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--navy)] text-sm font-bold text-white">{initials(title)}</span>
            <div>
              <h1 className="text-lg font-semibold">{title}</h1>
              <Link className="text-xs font-semibold text-[var(--primary-button)] lg:hidden" href="/messages">All conversations</Link>
            </div>
          </div>
          <div className="flex flex-1 flex-col gap-3 py-4">
            {conversation.messages.length === 0 ? <p className="text-sm text-muted">No messages in this thread yet.</p> : conversation.messages.map((message) => {
              const mine = message.senderId === user.id;
              return (
                <p key={message.id} className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${mine ? "ml-auto bg-[var(--navy)] text-white" : "bg-[var(--bg-page)] text-[var(--navy)]"}`}>
                  {message.body}
                  <span className={`mt-1 block text-[11px] ${mine ? "text-white/70" : "text-muted"}`}>{new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(message.createdAt)}{message.readAt ? " · Read" : ""}</span>
                </p>
              );
            })}
          </div>
          <MessageComposer conversationId={conversation.id} />
        </div>
      </section>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}
