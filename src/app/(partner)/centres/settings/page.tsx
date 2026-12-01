import { requirePageUser } from "@/server/auth/page-guard";
import { getCentreWorkspace } from "@/server/services/martial-ops-service";
import { CentreProfileEditor } from "@/components/martial/profile-editor";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MARTIAL_ARTS_CENTRE"]);
  const workspace = await getCentreWorkspace(user.id);
  return (
    <div className="min-w-0 space-y-5">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-[#0f172a]">Centre Settings &amp; Profile</h1>
        <p className="mt-1 text-sm text-[#64748b]">
          Complete each step to publish or update your Martial Arts Centre profile. Your draft is preserved across sessions.
        </p>
      </div>
      <CentreProfileEditor initial={JSON.parse(JSON.stringify(workspace))} />
    </div>
  );
}
