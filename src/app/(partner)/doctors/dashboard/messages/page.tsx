import Link from "next/link";
import { PageHeader } from "@/components/doctors/ui";
import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";

export default async function DoctorMessagesPage() {
  await requireCompletedDoctorProfile();
  return (
    <section>
      <PageHeader eyebrow="Clinical" title="Messages" description="Conversations are created for eligible confirmed appointments and stay limited to the people on that thread. Ordinary messages are not an emergency service, and this page does not pretend to be live chat." />
      <Link className="bg-brand mt-6" href="/messages">Open inbox</Link>
    </section>
  );
}
