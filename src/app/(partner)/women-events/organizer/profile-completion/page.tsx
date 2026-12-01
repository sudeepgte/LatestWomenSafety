import { EventHostShell } from "@/components/women-events/event-host-shell";
import { EventHostOnboardingForm } from "@/components/forms/event-host-onboarding-form";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Organizer Profile Completion | Women Events | Fight D Fear",
};

export default function EventHostProfileCompletionPage() {
  return (
    <EventHostShell>
      <EventHostOnboardingForm />
    </EventHostShell>
  );
}
