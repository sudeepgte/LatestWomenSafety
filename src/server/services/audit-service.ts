import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/database/prisma";

export async function audit(input: {
  actorId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  reason?: string | null;
  metadata?: Prisma.InputJsonValue;
  correlationId?: string | null;
}) {
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      reason: input.reason ?? null,
      metadata: input.metadata,
      correlationId: input.correlationId ?? null,
    },
  });
}
