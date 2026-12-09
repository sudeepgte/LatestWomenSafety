import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { formatPaise } from "@/lib/money";
import { ageOn, computeBatchUpcomingSlots, formatClock, isMinorAgeGroup, zonedToday } from "@/lib/martial-arts";
import { ApplyForm } from "@/components/martial/member-panels";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ batchId: string }> }) {
  const user = await requirePageUser(["MEMBER"]);
  const { batchId } = await params;
  const [batch, memberProfile] = await Promise.all([
    prisma.batch.findFirst({
      where: { id: batchId },
      include: {
        program: {
          include: {
            centre: {
              include: {
                blockedDates: true,
                owner: { include: { verificationRequests: { where: { module: "MARTIAL_ARTS" } } } },
              },
            },
          },
        },
        instructor: true,
        enrollments: { select: { status: true, applicationStatus: true } },
      },
    }),
    prisma.memberProfile.findUnique({ where: { userId: user.id }, select: { dateOfBirth: true } }),
  ]);
  if (!batch) notFound();

  const verificationStatus = batch.program.centre.owner.verificationRequests[0]?.status;
  const isApprovedCentre = batch.program.centre.owner.status === "ACTIVE" && verificationStatus === "APPROVED";
  const heldSeats = batch.enrollments.filter(
    (e) => ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(e.status) || (e.applicationStatus === "APPROVED" && e.status === "PENDING_PAYMENT"),
  ).length;
  const seatsLeft = Math.max(0, batch.capacity - heldSeats);
  const memberAge = memberProfile?.dateOfBirth ? ageOn(memberProfile.dateOfBirth, zonedToday(batch.program.centre.timezone)) : null;
  const minorBlocked = isMinorAgeGroup(batch.ageGroup) || (memberAge !== null && memberAge < 18);
  const batchClosed = !batch.active || batch.status === "CLOSED";
  const monthly = batch.monthlyFeeMinor ?? batch.program.feeMinor;

  let blockReason: string | null = null;
  if (!isApprovedCentre) blockReason = "This centre is not currently open for applications.";
  else if (batchClosed) blockReason = "This batch is closed and not accepting applications.";
  else if (minorBlocked) blockReason = "Under-18 enrollment is unavailable until guardian consent is approved.";
  else if (seatsLeft <= 0) blockReason = "This batch currently has no remaining seats.";

  const upcomingSlots = computeBatchUpcomingSlots({
    days: batch.days.split(",").filter(Boolean),
    startTime: formatClock(batch.startMinute),
    endTime: formatClock(batch.endMinute),
    startDate: batch.startDate?.toISOString().slice(0, 10) || null,
    blockedDates: batch.program.centre.blockedDates.map((item) => item.date),
    timeZone: batch.program.centre.timezone,
    maxDays: 14,
    maxSlots: 8,
  });

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <Link href={`/centres/details/${batch.program.centreId}`} className="text-xs font-bold text-[#e11d48] hover:underline">
        ← Back to {batch.program.centre.name}
      </Link>
      <h1 className="text-2xl font-black text-[#0f172a]">Apply to {batch.name}</h1>
      <p className="text-sm text-[#334155]">
        {batch.program.centre.name} · {batch.program.discipline} · {batch.instructor?.name || "Head coach"} · {seatsLeft} seats left
      </p>
      <p className="rounded-2xl bg-[#fff1f2] p-4 text-sm text-[#9f1239]">
        Monthly {formatPaise(monthly)} + admission {formatPaise(batch.admissionFeeMinor)}. Payment will be collected only after the centre approves your application.
      </p>
      {blockReason ? (
        <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-semibold text-amber-900">
          {blockReason}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5">
          <ApplyForm batchId={batch.id} trial={batch.freeTrial} upcomingSlots={upcomingSlots} />
        </div>
      )}
    </section>
  );
}
