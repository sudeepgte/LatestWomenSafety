import { notFound } from "next/navigation";
import { requirePageUser } from "@/server/auth/page-guard";
import { readPrescription } from "@/server/services/doctor-service";
import { AppError } from "@/lib/errors";
import { PrintButton } from "@/components/doctors/print-button";

export const dynamic = "force-dynamic";

export default async function MemberPrescriptionPage({ params }: { params: Promise<{ bookingId: string }> }) {
  const user = await requirePageUser();
  try {
    const prescription = await readPrescription(user.id, (await params).bookingId);
    return (
      <section className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)]">CLINICAL NOTE</p>
            <h1 className="page-title mt-1">Prescription note</h1>
          </div>
          <PrintButton />
        </div>
        <p className="mt-3 text-sm text-muted">Issued {prescription.createdAt.toLocaleString("en-IN")}. Visible only to the member and doctor on this appointment. It is not a digitally signed legal prescription. Use Print to save a copy from the browser.</p>
        <article className="surface mt-4 whitespace-pre-wrap p-6 text-sm leading-7">{prescription.content}</article>
      </section>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}
