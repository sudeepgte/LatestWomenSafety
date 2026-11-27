import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { listConversations } from "@/server/services/chat-service";
import { initials } from "@/components/doctors/ui";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser();
  const items = await listConversations(user.id);
  return (
    <section>
      <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)]">MESSAGES</p>
      <h1 className="page-title mt-1">Inbox</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">Only conversations you belong to are listed. A new thread is created for an eligible confirmed appointment, not for every profile view.</p>
      {items.length === 0 ? (
        <div className="surface mt-5 px-6 py-10 text-center">
          <h2 className="text-lg font-semibold">No conversations yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">Messages appear after a confirmed booking or another module event that creates a thread.</p>
        </div>
      ) : (
        <div className="mt-5 grid gap-3">
          {items.map((item) => {
            const others = item.participants.filter((person) => person.user.id !== user.id);
            const title = others.map((person) => person.user.name).join(", ") || "Conversation";
            return (
              <Link key={item.id} href={`/messages/${item.id}`} className="surface flex items-center gap-4 p-4">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--navy)] text-sm font-bold text-white">{initials(title)}</span>
                <span className="min-w-0">
                  <span className="block font-semibold">{title}</span>
                  <span className="mt-1 block truncate text-sm text-muted">{item.messages[0]?.body || "No messages yet"}</span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
