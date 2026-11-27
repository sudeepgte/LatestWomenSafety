import { ProfileSettings } from "@/components/forms/profile-settings";
import { requirePageUser } from "@/server/auth/page-guard";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MEMBER"]);
  return (
    <section className="mx-auto max-w-xl px-4 py-8">
      <h1 className="text-2xl font-semibold">My profile</h1>
      <div className="mt-4"><ProfileSettings name={user.name} phone={user.phone || ""} timezone={user.timezone} /></div>
    </section>
  );
}
