import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { memberAppointments } from "@/server/services/doctor-service";
import {
  MemberAppointmentsView,
  type MemberAppointmentItem,
} from "@/components/doctors/member-appointments-view";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Doctor Appointments | Fight D Fear",
};

export default async function MyAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requirePageUser(["MEMBER"]);
  const resolved = await searchParams;
  const [items, cancelWindowSetting] = await Promise.all([
    memberAppointments(user.id),
    prisma.platformSetting.findUnique({ where: { key: "cancel_window_hours" } }),
  ]);

  const cancelWindowHours = Number(cancelWindowSetting?.value ?? 24);
  const serialized: MemberAppointmentItem[] = items.map((item) => ({
    ...item,
    startsAt: item.startsAt.toISOString(),
    endsAt: item.endsAt.toISOString(),
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
    prescription: item.prescription
      ? { id: item.prescription.id, createdAt: item.prescription.createdAt.toISOString() }
      : null,
    review: item.review
      ? {
          ...item.review,
          createdAt: item.review.createdAt.toISOString(),
          doctorRepliedAt: item.review.doctorRepliedAt ? item.review.doctorRepliedAt.toISOString() : null,
        }
      : null,
    paymentOrder: item.paymentOrder
      ? {
          ...item.paymentOrder,
          paidAt: item.paymentOrder.paidAt ? item.paymentOrder.paidAt.toISOString() : null,
          createdAt: item.paymentOrder.createdAt.toISOString(),
          refunds: item.paymentOrder.refunds.map((rf) => ({
            ...rf,
            createdAt: rf.createdAt.toISOString(),
          })),
        }
      : null,
  }));

  return (
    <MemberAppointmentsView
      initialItems={serialized}
      initialTab={resolved.tab || "all"}
      patientName={user.name}
      cancelWindowHours={Number.isInteger(cancelWindowHours) && cancelWindowHours >= 0 ? cancelWindowHours : 24}
    />
  );
}
