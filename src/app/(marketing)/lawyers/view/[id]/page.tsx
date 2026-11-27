import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { SlotBooker } from "@/components/forms/slot-booker";
import { getPublicLawyer } from "@/server/services/lawyer-service";

export const dynamic = "force-dynamic";

export default async function LawyerPage({ params }: { params: Promise<{ id: string }> }) {
  try {
    const lawyer = await getPublicLawyer((await params).id);
    const modes = lawyer.modes === "BOTH" ? ["ONLINE", "IN_PERSON"] : [lawyer.modes];
    return (
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-10 lg:grid-cols-[1.4fr_1fr]">
        <article className="rounded-2xl bg-white p-6">
          <h1 className="text-3xl font-semibold">{lawyer.user.name} {lawyer.isDemo ? <span className="text-sm text-accent">Demo</span> : null}</h1>
          <p className="mt-2">{lawyer.practiceAreas} · {lawyer.city} · {formatPaise(lawyer.feeMinor)}</p>
          <p className="mt-4 text-muted">{lawyer.bio}</p>
          <p className="mt-4 text-sm">Bar council ID: {lawyer.barCouncilId}. {lawyer.qualifications}</p>
        </article>
        <SlotBooker slotsUrl={`/api/marketplace/providers/${lawyer.userId}/slots`} bookUrl={`/api/marketplace/providers/${lawyer.userId}/bookings`} modes={modes} />
      </section>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}
