import { redirect } from "next/navigation";
import { EventHostShell } from "@/components/women-events/event-host-shell";
import { EventCreateForm, type InitialEventDraft } from "@/components/forms/event-create-form";
import type { EventHostProfessionalData } from "@/lib/event-host-profile";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Create Event | Women Events | Fight D Fear",
};

export default async function CreateEventHostPage({
  searchParams,
}: {
  searchParams: Promise<{ draftId?: string }>;
}) {
  const user = await requirePageUser(["EVENT_HOST"]);
  const [host, verification] = await Promise.all([
    prisma.eventHostProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "EVENTS" } } }),
  ]);

  if (!host || verification?.status !== "APPROVED") {
    redirect("/women-events/organizer/profile-completion");
  }

  const { draftId } = await searchParams;
  let initialDraft: InitialEventDraft | null = null;
  if (draftId) {
    const draft = await prisma.event.findFirst({
      where: { id: draftId, hostId: host.id },
    });
    if (draft) {
      const details = (draft.detailsJson as Record<string, unknown> | null) ?? {};
      initialDraft = {
        id: draft.id,
        currentStep: Number(details.currentStep || 1),
        title: draft.title === "Untitled Draft Event" ? "" : draft.title,
        category: draft.category,
        organizerType: String(details.organizerType || ""),
        organizerName: draft.organizerName,
        description: draft.description,
        eventDate: String(details.eventDate || ""),
        startTime: String(details.startTime || "10:00"),
        endDate: String(details.endDate || ""),
        endTime: String(details.endTime || "13:00"),
        registrationCloses: String(details.registrationCloses || ""),
        mode: (draft.mode as "OFFLINE" | "ONLINE" | "HYBRID") || "OFFLINE",
        meetingLink: draft.meetingLink || "",
        virtualInstructions: String(details.virtualInstructions || ""),
        streetAddress: String(details.streetAddress || ""),
        country: String(details.country || "India"),
        state: String(details.state || ""),
        city: String(details.city || ""),
        customCity: String(details.customCity || ""),
        pincode: String(details.pincode || ""),
        area: String(details.area || ""),
        googleMapsUrl: String(details.googleMapsUrl || ""),
        latitude: typeof details.latitude === "number" ? details.latitude : null,
        longitude: typeof details.longitude === "number" ? details.longitude : null,
        entryFeeType: (details.entryFeeType as "FREE" | "PAID") || "FREE",
        ticketPriceInr: String(details.ticketPriceInr || "0"),
        boothFeeInr: String(details.boothFeeInr || "0"),
        maxParticipants: String(details.maxParticipants || ""),
        cancellationPolicy: draft.cancellationPolicy,
        refundPolicy: String(details.refundPolicy || ""),
        ageRestriction: String(details.ageRestriction || ""),
        whatToBring: String(details.whatToBring || ""),
        participantRequirements: String(details.participantRequirements || ""),
        contactInfo: String(details.contactInfo || ""),
        bannerFileId: String(details.bannerFileId || ""),
      };
    }
  }

  const pData = (host.professionalData as EventHostProfessionalData | null) ?? null;
  const organizerCategories = pData?.categories?.selected ?? [];

  return (
    <EventHostShell>
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] sm:px-6">
          <h1 className="text-xl font-bold tracking-tight text-[#172033] sm:text-2xl">
            {initialDraft ? "Edit Event" : "Create Event"}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#64748B] sm:text-sm">
            Complete the 4-step wizard to submit a women safety event or save it as a draft.
          </p>
        </div>
        <EventCreateForm
          defaultOrganizerName={host.organization || user.name}
          defaultOrganizerType={pData?.identity?.organizationType}
          defaultContactInfo={pData?.identity?.officialPhone || user.email}
          organizerCategories={organizerCategories}
          initialDraft={initialDraft}
        />
      </div>
    </EventHostShell>
  );
}
