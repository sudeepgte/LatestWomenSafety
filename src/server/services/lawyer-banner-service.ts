import { prisma } from "@/server/database/prisma";

export const LAWYER_HERO_BANNER_SETTING_KEY = "lawyer_hero_banner";

export type LawyerHeroBannerConfig = {
  badge: string;
  heading: string;
  highlightedHeading: string;
  description: string;
  imageUrl: string;
  imageFileId?: string | null;
  primaryButtonText: string;
  secondaryButtonText: string;
  published: boolean;
  updatedAt?: string;
};

export const DEFAULT_LAWYER_HERO_BANNER: LawyerHeroBannerConfig = {
  badge: "Trusted Legal Support for Women",
  heading: "Expert Legal Guidance.",
  highlightedHeading: "Empowering Women. Protecting Rights.",
  description:
    "Connect with verified legal professionals for confidential consultations, family matters, domestic violence support, workplace rights and other legal concerns.",
  imageUrl: "/images/lawyer-hero-banner.svg",
  imageFileId: null,
  primaryButtonText: "Find a Lawyer",
  secondaryButtonText: "Explore Practice Areas",
  published: true,
};

function mergeBannerConfig(raw: string | null | undefined): LawyerHeroBannerConfig {
  if (!raw) return DEFAULT_LAWYER_HERO_BANNER;
  try {
    const parsed = JSON.parse(raw) as Partial<LawyerHeroBannerConfig>;
    return {
      badge: parsed.badge?.trim() || DEFAULT_LAWYER_HERO_BANNER.badge,
      heading: parsed.heading?.trim() || DEFAULT_LAWYER_HERO_BANNER.heading,
      highlightedHeading: parsed.highlightedHeading?.trim() || DEFAULT_LAWYER_HERO_BANNER.highlightedHeading,
      description: parsed.description?.trim() || DEFAULT_LAWYER_HERO_BANNER.description,
      imageUrl: parsed.imageUrl?.trim() || DEFAULT_LAWYER_HERO_BANNER.imageUrl,
      imageFileId: parsed.imageFileId || null,
      primaryButtonText: parsed.primaryButtonText?.trim() || DEFAULT_LAWYER_HERO_BANNER.primaryButtonText,
      secondaryButtonText: parsed.secondaryButtonText?.trim() || DEFAULT_LAWYER_HERO_BANNER.secondaryButtonText,
      published: typeof parsed.published === "boolean" ? parsed.published : true,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return DEFAULT_LAWYER_HERO_BANNER;
  }
}

export async function getAdminLawyerHeroBanner(): Promise<LawyerHeroBannerConfig> {
  const row = await prisma.platformSetting.findUnique({
    where: { key: LAWYER_HERO_BANNER_SETTING_KEY },
  });
  return mergeBannerConfig(row?.value);
}

export async function getPublicLawyerHeroBanner(): Promise<LawyerHeroBannerConfig> {
  const cfg = await getAdminLawyerHeroBanner();
  return cfg.published ? cfg : DEFAULT_LAWYER_HERO_BANNER;
}

export async function saveAdminLawyerHeroBanner(
  input: Partial<LawyerHeroBannerConfig>,
): Promise<LawyerHeroBannerConfig> {
  const current = await getAdminLawyerHeroBanner();
  const next: LawyerHeroBannerConfig = {
    badge: input.badge?.trim() || current.badge,
    heading: input.heading?.trim() || current.heading,
    highlightedHeading: input.highlightedHeading?.trim() || current.highlightedHeading,
    description: input.description?.trim() || current.description,
    imageUrl:
      input.imageFileId
        ? `/api/files/${input.imageFileId}`
        : input.imageUrl === ""
          ? DEFAULT_LAWYER_HERO_BANNER.imageUrl
          : input.imageUrl?.trim() || current.imageUrl,
    imageFileId: input.imageFileId !== undefined ? input.imageFileId : current.imageFileId,
    primaryButtonText: input.primaryButtonText?.trim() || current.primaryButtonText,
    secondaryButtonText: input.secondaryButtonText?.trim() || current.secondaryButtonText,
    published: typeof input.published === "boolean" ? input.published : current.published,
    updatedAt: new Date().toISOString(),
  };

  await prisma.platformSetting.upsert({
    where: { key: LAWYER_HERO_BANNER_SETTING_KEY },
    create: { key: LAWYER_HERO_BANNER_SETTING_KEY, value: JSON.stringify(next) },
    update: { value: JSON.stringify(next) },
  });
  return next;
}
