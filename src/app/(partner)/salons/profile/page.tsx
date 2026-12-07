import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { getGlowWorkspace } from "@/server/services/glow-service";
import { GlowProfileManager } from "@/components/glow/glow-profile-manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Glow Space Profile | Fight D Fear" };

export default async function Page() {
  const user = await requirePageUser(["SALON_OWNER"]);
  const [workspace, userMeta, reviewAgg] = await Promise.all([
    getGlowWorkspace(user.id),
    prisma.user.findUnique({ where: { id: user.id }, select: { emailVerified: true } }),
    prisma.review.aggregate({
      where: { module: "GLOW_SPACE", subjectUserId: user.id },
      _avg: { rating: true },
      _count: { _all: true },
    }),
  ]);

  return (
    <GlowProfileManager
      user={{
        name: workspace.user.name,
        email: workspace.user.email,
        phone: workspace.user.phone,
        emailVerified: userMeta?.emailVerified ?? false,
      }}
      profile={workspace.profile}
      verification={workspace.verification}
      salon={workspace.salon}
      reviewStats={{
        avgRating: reviewAgg._avg.rating ? Number(reviewAgg._avg.rating.toFixed(1)) : null,
        count: reviewAgg._count._all,
      }}
    />
  );
}
