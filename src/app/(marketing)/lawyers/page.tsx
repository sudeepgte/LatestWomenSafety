import { listLawyers } from "@/server/services/lawyer-service";
import { getPublicLawyerHeroBanner } from "@/server/services/lawyer-banner-service";
import { LawyersMarketplaceView, type MarketplaceLawyerItem } from "@/components/lawyers/lawyers-marketplace-view";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Verified Women Lawyers & Legal Advocates | Fight D Fear",
  description:
    "Consult verified women advocates and legal experts specializing in family law, domestic violence, workplace rights, and civil remedies.",
};

export default async function LawyersMarketplacePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value && value !== "All Practice Areas") query.set(key, value);
  }

  const [data, banner] = await Promise.all([listLawyers(query), getPublicLawyerHeroBanner()]);

  const items: MarketplaceLawyerItem[] = data.items.map((lawyer) => {
    const pd = (lawyer.professionalData && typeof lawyer.professionalData === "object"
      ? lawyer.professionalData
      : null) as {
      personal?: { avatarFileId?: string };
      practice?: { areas?: unknown };
    } | null;

    const areas: string[] = [];
    if (Array.isArray(pd?.practice?.areas)) {
      for (const a of pd.practice.areas) {
        if (typeof a === "string" && a.trim()) areas.push(a.trim());
      }
    }
    for (const a of (lawyer.practiceAreas || "").split(",")) {
      if (a.trim() && !areas.includes(a.trim())) areas.push(a.trim());
    }

    return {
      id: lawyer.id,
      userId: lawyer.userId,
      name: lawyer.user.name,
      city: lawyer.city,
      modes: lawyer.modes,
      feeMinor: lawyer.feeMinor,
      feeOnlineMinor: lawyer.feeOnlineMinor,
      feeInPersonMinor: lawyer.feeInPersonMinor,
      avatarFileId: pd?.personal?.avatarFileId || null,
      practiceAreas: areas,
    };
  });

  return (
    <LawyersMarketplaceView
      banner={banner}
      items={items}
      total={data.total}
      page={data.page}
      pageCount={data.pageCount}
      totalEligibleLawyers={data.totalEligibleLawyers}
      practiceAreaCounts={data.practiceAreaCounts}
      initialFilters={{
        q: params.q || "",
        city: params.city || "",
        practiceArea: params.practiceArea || "All Practice Areas",
        mode: params.mode || "",
        language: params.language || "",
        availableDate: params.availableDate || "",
        experience: params.experience || "",
        feeMax: params.feeMax || "",
        sort: params.sort || "recommended",
      }}
    />
  );
}
