import { ActionForm } from "@/components/forms/action-form";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MARTIAL_ARTS_CENTRE"]);
  const centre = await prisma.martialCentre.findUnique({
    where: { ownerId: user.id },
    include: { programs: { include: { batches: { include: { enrollments: true } } } }, instructors: true },
  });
  return (
    <PartnerFrame title="Centre dashboard" links={[["/centres/profile-completion", "Profile"]]}>
      <ActionForm endpoint="/api/martial-arts/centre/programs" label="Add program" fields={[
        { name: "discipline", label: "Discipline" },
        { name: "title", label: "Program title" },
        { name: "description", label: "Description", type: "textarea" },
        { name: "fee", label: "Fee (INR)" },
        { name: "mode", label: "Mode", options: ["IN_PERSON", "ONLINE", "HYBRID"] },
        { name: "durationWeeks", label: "Duration in weeks", type: "number" },
      ]} />
      <ActionForm endpoint="/api/martial-arts/centre/instructors" label="Add instructor" fields={[
        { name: "name", label: "Name" },
        { name: "credentials", label: "Credentials" },
        { name: "bio", label: "Biography", type: "textarea" },
      ]} />
      <ActionForm endpoint="/api/martial-arts/centre/batches" label="Add batch" fields={[
        { name: "programId", label: "Program id" },
        { name: "name", label: "Batch name" },
        { name: "days", label: "Days" },
        { name: "startMinute", label: "Start minute", type: "number" },
        { name: "endMinute", label: "End minute", type: "number" },
        { name: "capacity", label: "Capacity", type: "number" },
      ]} />
      {centre?.programs.map((program) => (
        <article key={program.id} className="rounded-xl bg-white p-3 text-sm">
          <p>{program.title} · {program.discipline} · {formatPaise(program.feeMinor)} · id {program.id}</p>
          {program.batches.map((batch) => <p key={batch.id} className="mt-1">{batch.name} · {batch.enrolledCount}/{batch.capacity} enrolled</p>)}
        </article>
      ))}
      {centre?.instructors.map((item) => <p key={item.id} className="text-sm">{item.name} · {item.credentials}</p>)}
    </PartnerFrame>
  );
}
