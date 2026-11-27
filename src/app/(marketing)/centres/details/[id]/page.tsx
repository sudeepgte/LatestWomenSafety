import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { EnrollButton } from "@/components/forms/enroll-button";
import { getCentre } from "@/server/services/martial-service";

export const dynamic = "force-dynamic";

export default async function CentrePage({ params }: { params: Promise<{ id: string }> }) {
  try {
    const centre = await getCentre((await params).id);
    return (
      <article className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-semibold">{centre.name} {centre.isDemo ? <span className="text-sm text-accent">Demo</span> : null}</h1>
        <p className="mt-2 text-muted">{centre.address}, {centre.city}</p>
        <p className="mt-4">{centre.philosophy}</p>
        <p className="mt-2 text-sm text-muted">{centre.methodology} · Facilities: {centre.facilities}</p>
        <h2 className="mt-8 font-semibold">Instructors</h2>
        {centre.instructors.map((instructor) => <p key={instructor.id} className="mt-2 text-sm">{instructor.name} · {instructor.credentials}</p>)}
        <h2 className="mt-8 font-semibold">Programs and batches</h2>
        {centre.programs.map((program) => (
          <section key={program.id} className="mt-4 rounded-2xl bg-white p-4">
            <h3 className="font-medium">{program.title} · {program.discipline} · {formatPaise(program.feeMinor)}</h3>
            <p className="text-sm text-muted">{program.description}</p>
            {program.batches.map((batch) => (
              <div key={batch.id} className="mt-3 flex items-center justify-between text-sm">
                <span>{batch.name} · {batch.days} · {batch.enrolledCount}/{batch.capacity}</span>
                <EnrollButton batchId={batch.id} label="Enroll" />
              </div>
            ))}
          </section>
        ))}
      </article>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}
