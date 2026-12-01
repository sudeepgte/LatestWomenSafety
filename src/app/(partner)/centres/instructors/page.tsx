import { requirePageUser } from "@/server/auth/page-guard";
import { InstructorBoard } from "@/components/martial/operations";

export const dynamic = "force-dynamic";
export default async function Page() {
  await requirePageUser(["MARTIAL_ARTS_CENTRE"]);
  return <InstructorBoard />;
}
