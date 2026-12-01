import { requirePageUser } from "@/server/auth/page-guard";
import { FinanceBoard } from "@/components/martial/operations";
export const dynamic = "force-dynamic";
export default async function Page() {
  await requirePageUser(["MARTIAL_ARTS_CENTRE"]);
  return <FinanceBoard />;
}
