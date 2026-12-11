import { AdminSosClient } from "@/components/admin/admin-sos-client";
import { requirePageUser } from "@/server/auth/page-guard";
import { listAdminSosSessions } from "@/server/services/sos-service";

export const dynamic = "force-dynamic";

export default async function AdminSosPage() {
  await requirePageUser(["ADMIN", "SUPER_ADMIN"]);
  const sessions = await listAdminSosSessions();
  return <AdminSosClient initialSessions={JSON.parse(JSON.stringify(sessions))} />;
}
