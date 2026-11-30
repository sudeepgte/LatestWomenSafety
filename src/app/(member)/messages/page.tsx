import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { listConversations } from "@/server/services/chat-service";
import { initials } from "@/components/doctors/ui";
import { MessageSquare, ShieldCheck, ArrowRight, Clock } from "lucide-react";
import { formatWhen } from "@/lib/time";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Messages | Fight D Fear",
};

export default async function MemberMessagesPage() {
  const user = await requirePageUser();
  const items = await listConversations(user.id);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#fff1f2] border border-[#fecdd3] px-3 py-1 text-xs font-bold text-[#f43f5e]">
          <MessageSquare className="h-3.5 w-3.5" />
          <span>ENCRYPTED MESSAGING</span>
        </div>
        <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#0f172a] tracking-tight">
          Consultation Messages
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-[#64748b]">
          Private communication threads between you and your verified doctors, advocates, and coaches.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#cbd5e1] bg-white p-12 text-center shadow-xs">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#fff1f2] text-[#f43f5e]">
            <MessageSquare className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-base font-bold text-[#0f172a]">No active conversations</h2>
          <p className="mt-1 text-xs text-[#64748b] max-w-md mx-auto leading-relaxed">
            Messaging threads are automatically created when you schedule a confirmed appointment or consultation with a verified practitioner.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/doctors"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#e11d48] transition"
            >
              <span>Find a Doctor</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-3">
          {items.map((item) => {
            const others = item.participants.filter((p) => p.user.id !== user.id);
            const title = others.map((p) => p.user.name).join(", ") || "Practitioner";
            const lastMsg = item.messages[0];

            return (
              <Link
                key={item.id}
                href={`/messages/${item.id}`}
                className="group flex items-center justify-between gap-4 rounded-2xl border border-[#e2e8f0] bg-white p-4.5 shadow-xs hover:border-[#fecdd3] hover:shadow-md transition"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#0f172a] text-sm font-bold text-white shadow-2xs group-hover:bg-[#f43f5e] transition-colors">
                    {initials(title)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#0f172a] group-hover:text-[#f43f5e] transition-colors truncate">
                      {title}
                    </p>
                    <p className="text-xs text-[#64748b] truncate mt-0.5">
                      {lastMsg?.body || "No messages yet in this thread."}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  {lastMsg?.createdAt && (
                    <span className="text-[10px] text-[#94a3b8] font-medium block">
                      {formatWhen(lastMsg.createdAt)}
                    </span>
                  )}
                  <span className="text-xs font-bold text-[#f43f5e] group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-0.5 mt-1">
                    <span>Open</span>
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
