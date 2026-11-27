import { EventCreateForm } from "@/components/forms/event-create-form";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { requirePageUser } from "@/server/auth/page-guard";

export default async function Page() {
  await requirePageUser(["EVENT_HOST"]);
  return (
    <PartnerFrame title="Create event" links={[["/women-events/organizer/dashboard", "Dashboard"]]}>
      <p className="text-sm text-muted">A draft stays private. Submitting sends the event for admin review. It is not published until that review is complete.</p>
      <EventCreateForm />
    </PartnerFrame>
  );
}
