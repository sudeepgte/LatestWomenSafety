import { CACHE_PREFIX, cacheDelete, cacheDeleteByPrefix } from "@/server/redis/cache";

export type PublicModule = "doctors" | "lawyers" | "fitness" | "events";

const MODULE_KEY: Record<string, PublicModule | undefined> = {
  DOCTORS: "doctors",
  LAWYERS: "lawyers",
  FITNESS: "fitness",
  EVENTS: "events",
};

export function marketplaceForModule(module: string): PublicModule | null {
  return MODULE_KEY[module] ?? null;
}

export async function invalidateMarketplace(module: PublicModule, profileId?: string) {
  await cacheDeleteByPrefix(`${CACHE_PREFIX}:${module}:list:`);
  if (profileId) await cacheDelete(`${CACHE_PREFIX}:${module}:profile:${profileId}`);
  await cacheDelete(`${CACHE_PREFIX}:dash:platform`);
  if (module === "fitness") await cacheDelete(`${CACHE_PREFIX}:dash:fitness-admin`);
}

export async function invalidateModuleRecord(module: string, profileId?: string) {
  const publicModule = marketplaceForModule(module);
  if (!publicModule) return;
  await invalidateMarketplace(publicModule, profileId);
}
