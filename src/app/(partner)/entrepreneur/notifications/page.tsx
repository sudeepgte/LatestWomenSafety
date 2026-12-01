import { redirect } from "next/navigation";
import { Bell } from "lucide-react";
import { EntrepreneurShell } from "@/components/entrepreneur/entrepreneur-shell";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { getEntrepreneurWorkspace } from "@/server/services/entrepreneur-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Entrepreneur Notifications | Fight D Fear",
};

export default async function EntrepreneurNotificationsPage() {
  const user = await requirePageUser(["ENTREPRENEUR"]);
  const workspace = await getEntrepreneurWorkspace(user.id);

  if (workspace.verification.status !== "APPROVED") {
    redirect("/entrepreneur/profile-completion");
  }

  return (
    <EntrepreneurShell>
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] sm:px-6">
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#172033] sm:text-2xl">
            <Bell className="h-5 w-5 text-[#E91E63]" /> Notifications
          </h1>
          <p className="mt-1 text-xs text-[#64748B] sm:text-sm">
            Updates on your entrepreneur onboarding, verification, and account activity.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
          {workspace.notifications.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#64748B]">No notifications yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {workspace.notifications.map((n) => (
                <div key={n.id} className="flex items-start justify-between gap-4 py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-[#172033]">{n.title}</p>
                    <p className="mt-0.5 text-xs text-[#64748B]">{n.body}</p>
                  </div>
                  <span className="shrink-0 text-xs text-[#64748B]">{formatWhen(n.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </EntrepreneurShell>
  );
}
