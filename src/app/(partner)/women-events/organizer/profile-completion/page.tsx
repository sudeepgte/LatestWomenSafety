import { requirePageUser } from "@/server/auth/page-guard";
import { EventHostOnboardingForm } from "@/components/forms/event-host-onboarding-form";
import { Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Complete Event Host Onboarding | Fight D Fear",
};

export default async function EventHostProfileCompletionPage() {
  await requirePageUser(["EVENT_HOST"]);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--navy)] pb-16">
      <div className="border-b border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
            <Sparkles className="h-3.5 w-3.5" /> OFFICIAL HOST ACCREDITATION
          </div>
          <h1 className="mt-2 text-3xl font-black text-[var(--navy)] sm:text-4xl">
            Complete Your Event Host Accreditation Profile
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-muted max-w-2xl">
            Provide organization credentials, safety approach, past event portfolio, and verification documents to unlock event creation and ticketing privileges.
          </p>
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <EventHostOnboardingForm />
      </main>
    </div>
  );
}
