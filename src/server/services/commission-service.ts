import type { CommissionRule, ModuleKey, Prisma, UserRole } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { isAdmin } from "@/lib/rbac";
import {
  COMMISSION_MODULE_CATALOG,
  COMMISSION_MODULE_META,
  assertValidRateBps,
  bpsToPercentLabel,
  calculateCommissionBreakdown,
  isCommissionableModule,
  resolveServiceTypeKey,
} from "@/lib/commission";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";
import { CACHE_PREFIX, cacheDelete, cacheDeleteByPrefix, withCache } from "@/server/redis/cache";
import { invalidateModuleRecord } from "@/server/redis/invalidate";

type DbClient = Prisma.TransactionClient | typeof prisma;

const COMMISSION_CACHE_PREFIX = `${CACHE_PREFIX}:commission:`;
const COMMISSION_WORKSPACE_CACHE_KEY = `${COMMISSION_CACHE_PREFIX}workspace:v2`;

export interface ResolvedCommission {
  ruleId: string | null;
  module: ModuleKey;
  serviceType: string;
  version: number | null;
  rateBps: number;
  commissionMinor: number;
  providerShareMinor: number;
  isCommissionable: boolean;
  source: "SERVICE_RULE" | "MODULE_RULE" | "PLATFORM_SETTING" | "NON_COMMISSIONABLE";
}

async function readLegacyRates(db: DbClient) {
  const settings = await db.platformSetting.findMany({
    where: { key: { in: ["commission_bps", "fitness_commission_bps"] } },
  });
  const map = new Map(settings.map((row) => [row.key, row.value]));
  const parseBps = (raw: string | undefined, fallback: number) => {
    const num = Number(raw ?? "");
    return Number.isInteger(num) && num >= 0 && num <= 10000 ? num : fallback;
  };
  const globalRateBps = parseBps(map.get("commission_bps"), 1000);
  const fitnessRateBps = map.has("fitness_commission_bps")
    ? parseBps(map.get("fitness_commission_bps"), globalRateBps)
    : globalRateBps;
  return { globalRateBps, fitnessRateBps };
}

/**
 * Ensures each module has an initial version=1 CommissionRule preserving existing
 * PlatformSetting values without overwriting any existing rules.
 */
export async function ensureSeededCommissionRules(db: DbClient = prisma): Promise<void> {
  const existingDefaults = await db.commissionRule.findMany({
    where: { serviceType: "ALL" },
    select: { module: true },
    distinct: ["module"],
  });
  const presentModules = new Set(existingDefaults.map((row) => row.module));
  if (presentModules.size >= COMMISSION_MODULE_CATALOG.length) return;

  const { globalRateBps, fitnessRateBps } = await readLegacyRates(db);
  const toCreate: Prisma.CommissionRuleCreateManyInput[] = [];

  for (const def of COMMISSION_MODULE_CATALOG) {
    if (presentModules.has(def.module)) continue;
    let initialBps = def.isCommissionable ? globalRateBps : 0;
    if (def.module === "FITNESS") initialBps = fitnessRateBps;

    const note = !def.isCommissionable
      ? "Non-commissionable enterprise flow initialized with 0% rate."
      : def.readiness === "INTEGRATION_PENDING"
        ? "Integration pending — baseline platform default preserved."
        : "Baseline platform commission rule initialized from platform settings.";

    toCreate.push({
      module: def.module,
      serviceType: "ALL",
      commissionRateBps: initialBps,
      version: 1,
      status: "ACTIVE",
      isCommissionable: def.isCommissionable,
      effectiveFrom: new Date("2025-01-01T00:00:00.000Z"),
      notes: note,
    });
  }

  if (toCreate.length > 0) {
    await db.commissionRule.createMany({
      data: toCreate,
      skipDuplicates: true,
    });
  }
}

/**
 * Authoritatively resolves the commission rate for an order directly against PostgreSQL
 * using active effective-dated versioned rules, with legacy PlatformSetting fallback.
 */
export async function resolveCommissionForOrder(
  db: DbClient,
  input: {
    module: ModuleKey;
    referenceType?: string | null;
    amountMinor: number;
    asOf?: Date;
  },
): Promise<ResolvedCommission> {
  const asOf = input.asOf ?? new Date();
  const normalizedServiceType = resolveServiceTypeKey(input.module, input.referenceType);

  if (!isCommissionableModule(input.module)) {
    const existingRule = await db.commissionRule.findFirst({
      where: {
        module: input.module,
        serviceType: "ALL",
        status: "ACTIVE",
      },
      orderBy: [{ version: "desc" }],
    });
    const breakdown = calculateCommissionBreakdown(input.amountMinor, 0, false);
    return {
      ruleId: existingRule?.id ?? null,
      module: input.module,
      serviceType: "ALL",
      version: existingRule?.version ?? 1,
      rateBps: 0,
      commissionMinor: breakdown.commissionMinor,
      providerShareMinor: breakdown.providerShareMinor,
      isCommissionable: false,
      source: "NON_COMMISSIONABLE",
    };
  }

  const activeWindow: Prisma.CommissionRuleWhereInput = {
    module: input.module,
    status: "ACTIVE",
    effectiveFrom: { lte: asOf },
    OR: [{ effectiveTo: null }, { effectiveTo: { gt: asOf } }],
  };

  let matched: CommissionRule | null = null;
  let source: ResolvedCommission["source"] = "MODULE_RULE";

  if (normalizedServiceType !== "ALL") {
    matched = await db.commissionRule.findFirst({
      where: { ...activeWindow, serviceType: normalizedServiceType },
      orderBy: [{ effectiveFrom: "desc" }, { version: "desc" }],
    });
    if (matched) source = "SERVICE_RULE";
  }

  if (!matched) {
    matched = await db.commissionRule.findFirst({
      where: { ...activeWindow, serviceType: "ALL" },
      orderBy: [{ effectiveFrom: "desc" }, { version: "desc" }],
    });
    if (matched) source = "MODULE_RULE";
  }

  if (matched) {
    const breakdown = calculateCommissionBreakdown(input.amountMinor, matched.commissionRateBps, matched.isCommissionable);
    return {
      ruleId: matched.id,
      module: input.module,
      serviceType: matched.serviceType,
      version: matched.version,
      rateBps: breakdown.rateBps,
      commissionMinor: breakdown.commissionMinor,
      providerShareMinor: breakdown.providerShareMinor,
      isCommissionable: matched.isCommissionable,
      source,
    };
  }

  const { globalRateBps, fitnessRateBps } = await readLegacyRates(db);
  const fallbackRate = input.module === "FITNESS" ? fitnessRateBps : globalRateBps;
  const breakdown = calculateCommissionBreakdown(input.amountMinor, fallbackRate, true);

  return {
    ruleId: null,
    module: input.module,
    serviceType: "ALL",
    version: null,
    rateBps: breakdown.rateBps,
    commissionMinor: breakdown.commissionMinor,
    providerShareMinor: breakdown.providerShareMinor,
    isCommissionable: true,
    source: "PLATFORM_SETTING",
  };
}

export async function invalidateCommissionCaches(module?: ModuleKey) {
  await cacheDeleteByPrefix(COMMISSION_CACHE_PREFIX);
  await cacheDeleteByPrefix(`${CACHE_PREFIX}:admin:`);
  await cacheDelete(`${CACHE_PREFIX}:dash:platform`);
  if (module) await invalidateModuleRecord(module);
}

/**
 * Loads the complete enterprise commission management workspace:
 * active module rules, scheduled upcoming rules, service-type overrides, version history, and realized ledger totals.
 */
export async function getCommissionWorkspace() {
  await ensureSeededCommissionRules(prisma);

  return withCache(COMMISSION_WORKSPACE_CACHE_KEY, 30, async () => {
    const now = new Date();
    const [rules, paidOrders, refundedAgg, commissionAgg, globalSetting] = await Promise.all([
      prisma.commissionRule.findMany({
        include: {
          createdBy: { select: { id: true, name: true, email: true, role: true } },
        },
        orderBy: [{ module: "asc" }, { serviceType: "asc" }, { version: "desc" }],
      }),
      prisma.paymentOrder.groupBy({
        by: ["module"],
        where: { status: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] } },
        _sum: { amountMinor: true, appliedCommissionMinor: true },
        _count: true,
      }),
      prisma.refund.findMany({
        where: { status: "REFUNDED" },
        select: { amountMinor: true, order: { select: { module: true } } },
      }),
      prisma.commission.groupBy({
        by: ["module"],
        _sum: { amountMinor: true },
        _count: true,
      }),
      prisma.platformSetting.findUnique({ where: { key: "commission_bps" } }),
    ]);

    const orderMap = new Map(paidOrders.map((row) => [row.module, row]));
    const commMap = new Map(commissionAgg.map((row) => [row.module, row]));
    const refundByModule = new Map<ModuleKey, number>();
    for (const r of refundedAgg) {
      refundByModule.set(r.order.module, (refundByModule.get(r.order.module) ?? 0) + r.amountMinor);
    }

    const serializedRules = rules.map((r) => ({
      id: r.id,
      module: r.module,
      serviceType: r.serviceType,
      commissionRateBps: r.commissionRateBps,
      ratePercentLabel: bpsToPercentLabel(r.commissionRateBps),
      version: r.version,
      status: r.status,
      isCommissionable: r.isCommissionable,
      effectiveFrom: r.effectiveFrom.toISOString(),
      effectiveTo: r.effectiveTo ? r.effectiveTo.toISOString() : null,
      notes: r.notes,
      createdAt: r.createdAt.toISOString(),
      createdBy: r.createdBy,
    }));

    const modules = COMMISSION_MODULE_CATALOG.map((def) => {
      const moduleRules = serializedRules.filter((r) => r.module === def.module);
      const isCurrentlyActive = (r: (typeof serializedRules)[number]) =>
        r.status === "ACTIVE" &&
        new Date(r.effectiveFrom).getTime() <= now.getTime() &&
        (!r.effectiveTo || new Date(r.effectiveTo).getTime() > now.getTime());

      const activeDefault =
        moduleRules.find((r) => r.serviceType === "ALL" && isCurrentlyActive(r)) ??
        moduleRules.find((r) => r.serviceType === "ALL" && r.status === "ACTIVE") ??
        null;

      const scheduledDefault =
        moduleRules.find(
          (r) =>
            r.serviceType === "ALL" &&
            r.status === "ACTIVE" &&
            new Date(r.effectiveFrom).getTime() > now.getTime(),
        ) ?? null;

      const activeOverrides = def.allowedServiceTypes
        .filter((st) => st !== "ALL")
        .map((serviceType) => ({
          serviceType,
          activeRule: moduleRules.find((r) => r.serviceType === serviceType && isCurrentlyActive(r)) ?? null,
          scheduledRule:
            moduleRules.find(
              (r) =>
                r.serviceType === serviceType &&
                r.status === "ACTIVE" &&
                new Date(r.effectiveFrom).getTime() > now.getTime(),
            ) ?? null,
        }));

      const orderStats = orderMap.get(def.module);
      const commStats = commMap.get(def.module);
      const grossMinor = orderStats?._sum.amountMinor ?? 0;
      const ledgerCommissionMinor = commStats?._sum.amountMinor ?? orderStats?._sum.appliedCommissionMinor ?? 0;
      const refundedMinor = refundByModule.get(def.module) ?? 0;

      return {
        ...def,
        allowedServiceTypes: [...def.allowedServiceTypes],
        activeDefaultRule: activeDefault,
        scheduledDefaultRule: scheduledDefault,
        serviceOverrides: activeOverrides,
        history: moduleRules,
        metrics: {
          orderCount: orderStats?._count ?? 0,
          grossMinor,
          commissionMinor: ledgerCommissionMinor,
          refundedMinor,
          netPlatformRecognizedMinor: ledgerCommissionMinor,
        },
      };
    });

    const totalGrossMinor = modules.reduce((sum, m) => sum + m.metrics.grossMinor, 0);
    const totalCommissionMinor = modules.reduce((sum, m) => sum + m.metrics.commissionMinor, 0);
    const activeConfiguredCount = modules.filter((m) => m.isCommissionable && m.activeDefaultRule).length;

    return {
      generatedAt: now.toISOString(),
      legacyGlobalRateBps: Number(globalSetting?.value ?? "1000") || 1000,
      summary: {
        activeModulesCount: activeConfiguredCount,
        totalModulesCount: modules.length,
        totalGrossMinor,
        totalCommissionMinor,
      },
      modules,
    };
  });
}

/**
 * Creates a new versioned CommissionRule while keeping historical versions & existing PaymentOrders immutable.
 */
export async function updateCommissionRule(
  actor: { id: string; role: UserRole },
  input: {
    module: ModuleKey;
    serviceType?: string;
    rateBps: number;
    effectiveFrom?: string | Date | null;
    notes?: string;
    reason: string;
  },
) {
  if (!isAdmin(actor.role)) {
    throw new AppError("Administrator access is required to modify commission rules.", 403, "FORBIDDEN");
  }

  const def = COMMISSION_MODULE_META[input.module];
  if (!def) {
    throw new AppError("Unsupported platform module.", 400, "INVALID_MODULE");
  }
  if (!def.isCommissionable) {
    throw new AppError(
      def.nonCommissionableReason || "This module is non-commissionable and cannot charge platform fees.",
      400,
      "NON_COMMISSIONABLE_MODULE",
    );
  }

  let validatedRateBps: number;
  try {
    validatedRateBps = assertValidRateBps(input.rateBps);
  } catch (err) {
    throw new AppError(err instanceof Error ? err.message : "Invalid commission rate.", 400, "INVALID_RATE");
  }

  const serviceType = (input.serviceType?.trim().toUpperCase() || "ALL");
  if (!def.allowedServiceTypes.includes(serviceType)) {
    throw new AppError(`Service type ${serviceType} is not supported for ${def.label}.`, 400, "INVALID_SERVICE_TYPE");
  }

  const reason = input.reason.trim();
  if (reason.length < 3 || reason.length > 300) {
    throw new AppError("Provide an audit reason (3 to 300 characters) for commission changes.", 400, "VALIDATION_ERROR");
  }

  const now = new Date();
  const effectiveFrom = input.effectiveFrom ? new Date(input.effectiveFrom) : now;
  if (Number.isNaN(effectiveFrom.getTime())) {
    throw new AppError("Provide a valid effective date and time.", 400, "INVALID_EFFECTIVE_DATE");
  }
  if (effectiveFrom.getTime() < now.getTime() - 2 * 60 * 1000) {
    throw new AppError(
      "Effective date cannot be in the past. Existing orders retain their historical commission snapshots.",
      400,
      "PAST_EFFECTIVE_DATE",
    );
  }

  const isImmediate = effectiveFrom.getTime() <= now.getTime() + 10_000;
  const effectiveTimestamp = isImmediate ? now : effectiveFrom;

  const result = await prisma.$transaction(async (tx) => {
    await ensureSeededCommissionRules(tx);

    const existingRules = await tx.commissionRule.findMany({
      where: { module: input.module, serviceType },
      orderBy: [{ version: "desc" }],
    });

    const maxVersion = existingRules[0]?.version ?? 0;
    const currentActive = existingRules.find(
      (r) =>
        r.status === "ACTIVE" &&
        r.effectiveFrom.getTime() <= now.getTime() &&
        (!r.effectiveTo || r.effectiveTo.getTime() > now.getTime()),
    );

    if (isImmediate) {
      await tx.commissionRule.updateMany({
        where: {
          module: input.module,
          serviceType,
          status: "ACTIVE",
          effectiveFrom: { lte: effectiveTimestamp },
        },
        data: {
          status: "INACTIVE",
          effectiveTo: effectiveTimestamp,
        },
      });
      await tx.commissionRule.updateMany({
        where: {
          module: input.module,
          serviceType,
          status: "ACTIVE",
          effectiveFrom: { gt: effectiveTimestamp },
        },
        data: {
          status: "ARCHIVED",
          effectiveTo: effectiveTimestamp,
        },
      });
    } else {
      await tx.commissionRule.updateMany({
        where: {
          module: input.module,
          serviceType,
          status: "ACTIVE",
          effectiveFrom: { gt: now },
        },
        data: {
          status: "ARCHIVED",
        },
      });
      if (currentActive) {
        await tx.commissionRule.update({
          where: { id: currentActive.id },
          data: { effectiveTo: effectiveTimestamp },
        });
      }
    }

    const created = await tx.commissionRule.create({
      data: {
        module: input.module,
        serviceType,
        commissionRateBps: validatedRateBps,
        version: maxVersion + 1,
        status: "ACTIVE",
        isCommissionable: true,
        effectiveFrom: effectiveTimestamp,
        notes: input.notes?.trim() || reason,
        createdById: actor.id,
      },
      include: {
        createdBy: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    return { created, previousRule: currentActive ?? null };
  });

  await audit({
    actorId: actor.id,
    action: "COMMISSION_UPDATED",
    resourceType: "CommissionRule",
    resourceId: result.created.id,
    reason,
    metadata: {
      module: input.module,
      serviceType,
      previousRuleId: result.previousRule?.id ?? null,
      previousRateBps: result.previousRule?.commissionRateBps ?? null,
      previousVersion: result.previousRule?.version ?? null,
      newRateBps: result.created.commissionRateBps,
      newVersion: result.created.version,
      effectiveFrom: result.created.effectiveFrom.toISOString(),
      mode: isImmediate ? "IMMEDIATE" : "SCHEDULED",
    },
  });

  await invalidateCommissionCaches(input.module);

  return {
    rule: result.created,
    previousRuleId: result.previousRule?.id ?? null,
    previousRateBps: result.previousRule?.commissionRateBps ?? null,
  };
}
