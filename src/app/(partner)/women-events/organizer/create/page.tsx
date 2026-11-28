import Link from "next/link";
import { EventCreateForm } from "@/components/forms/event-create-form";
import { requirePageUser } from "@/server/auth/page-guard";
import { ArrowLeft, Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Create Women Event | Fight D Fear",
};

export default async function Page() {
  await requirePageUser(["EVENT_HOST"]);
  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--navy)] pb-16">
      <div className="border-b border-line bg-white">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
          <Link
            href="/women-events/organizer/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] hover:underline mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
          </Link>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
            <Sparkles className="h-3.5 w-3.5" /> EVENT HOST WORKSPACE
          </div>
          <h1 className="mt-2 text-3xl font-black text-[var(--navy)]">
            Create a New Women Gathering or Experience
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-muted">
            Configure event details, dates, multiple ticket categories, and submit for administrative review prior to public marketplace publishing.
          </p>
        </div>
      </div>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <EventCreateForm />
      </main>
    </div>
  );
}
