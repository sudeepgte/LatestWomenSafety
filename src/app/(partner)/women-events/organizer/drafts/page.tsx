import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, FileEdit, Plus } from "lucide-react";
import { EventHostShell } from "@/components/women-events/event-host-shell";
import { DraftDeleteButton } from "@/components/women-events/draft-delete-button";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Draft Events | Women Events | Fight D Fear",
};

export default async function DraftEventsPage() {
  const user = await requirePageUser(["EVENT_HOST"]);
  const [host, verification] = await Promise.all([
    prisma.eventHostProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "EVENTS" } } }),
  ]);

  if (!host || verification?.status !== "APPROVED") {
    redirect("/women-events/organizer/profile-completion");
  }

  const drafts = await prisma.event.findMany({
    where: { hostId: host.id, status: "DRAFT" },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <EventHostShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-line bg-white p-6">
          <div>
            <h1 className="text-2xl font-black text-[var(--navy)]">Draft Events</h1>
            <p className="mt-1 text-xs sm:text-sm text-muted">
              Resume editing saved event drafts or submit them for admin approval. Drafts are never visible publicly.
            </p>
          </div>
          <Link
            href="/women-events/host/create-event"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] transition"
          >
            <Plus className="h-4 w-4" /> New Event
          </Link>
        </div>

        {drafts.length === 0 ? (
          <div className="surface rounded-2xl border border-line p-12 text-center space-y-3">
            <FileEdit className="mx-auto h-12 w-12 text-slate-300" />
            <h2 className="text-base font-bold text-[var(--navy)]">No Saved Drafts</h2>
            <p className="text-xs text-muted max-w-sm mx-auto">
              When you click &quot;Save Draft&quot; in the event creation wizard, your progress is stored here.
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {drafts.map((draft) => {
              const details = (draft.detailsJson as { currentStep?: number } | null) ?? {};
              const step = details.currentStep || 1;
              return (
                <article
                  key={draft.id}
                  className="surface rounded-2xl border border-line p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    {draft.coverImage ? (
                      <img
                        src={draft.coverImage}
                        alt={draft.title}
                        className="h-16 w-24 rounded-xl border border-line object-cover shrink-0"
                      />
                    ) : (
                      <div className="h-16 w-24 rounded-xl border border-line bg-slate-100 grid place-items-center text-[10px] font-semibold text-muted shrink-0">
                        Draft
                      </div>
                    )}
                    <div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                        Step {step} of 4
                      </span>
                      <h2 className="mt-1 text-base font-bold text-[var(--navy)]">{draft.title}</h2>
                      <p className="text-xs text-muted">
                        {draft.category} · Last saved: {formatWhen(draft.updatedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      href={`/women-events/host/create-event?draftId=${draft.id}`}
                      className="inline-flex items-center gap-1 rounded-xl bg-[var(--primary-button)] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)]"
                    >
                      Continue <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <DraftDeleteButton eventId={draft.id} title={draft.title} />
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </EventHostShell>
  );
}
