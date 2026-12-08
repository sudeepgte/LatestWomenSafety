import { requirePageUser } from "@/server/auth/page-guard";
import { getMemberLegalMatters } from "@/server/services/lawyer-service";
import {
  MemberMattersListView,
  type MemberMatterSummary,
} from "@/components/lawyers/member-matters-list-view";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Legal Matters | Fight D Fear",
};

export default async function MemberLegalMattersPage() {
  const user = await requirePageUser(["MEMBER"]);
  const rows = await getMemberLegalMatters(user.id);

  const items: MemberMatterSummary[] = rows.map((m) => ({
    id: m.id,
    matterNumber: m.matterNumber,
    title: m.title,
    category: m.category,
    status: m.status,
    sharedUpdates: m.sharedUpdates,
    createdAtIso: m.createdAt.toISOString(),
    updatedAtIso: m.updatedAt.toISOString(),
    lawyerUser: {
      id: m.lawyerUser.id,
      name: m.lawyerUser.name,
    },
  }));

  return <MemberMattersListView items={items} />;
}
