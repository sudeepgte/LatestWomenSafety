import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";

export async function publicId(entity: string, entityId: string) {
  const existing = await prisma.publicAlias.findUnique({
    where: { entity_entityId: { entity, entityId } },
  });
  if (existing) return existing.id;
  try {
    const created = await prisma.publicAlias.create({ data: { entity, entityId } });
    return created.id;
  } catch {
    const again = await prisma.publicAlias.findUnique({
      where: { entity_entityId: { entity, entityId } },
    });
    if (!again) throw new AppError("Could not map this record for the mobile app.", 500, "INTERNAL_ERROR");
    return again.id;
  }
}

export async function publicIds(entity: string, entityIds: string[]) {
  const unique = [...new Set(entityIds.filter(Boolean))];
  const map = new Map<string, number>();
  if (unique.length === 0) return map;
  const existing = await prisma.publicAlias.findMany({
    where: { entity, entityId: { in: unique } },
  });
  for (const row of existing) map.set(row.entityId, row.id);
  for (const entityId of unique) {
    if (!map.has(entityId)) map.set(entityId, await publicId(entity, entityId));
  }
  return map;
}

export async function resolveId(entity: string, raw: string) {
  if (/^\d+$/.test(raw)) {
    const row = await prisma.publicAlias.findFirst({
      where: { entity, id: Number(raw) },
    });
    if (!row) throw new AppError("That record was not found.", 404, "NOT_FOUND");
    return row.entityId;
  }
  return raw;
}
