-- Additive versioned commission rules and immutable PaymentOrder commission snapshots.

-- CreateEnum
CREATE TYPE "CommissionRuleStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'ARCHIVED');

-- CreateTable
CREATE TABLE "CommissionRule" (
    "id" TEXT NOT NULL,
    "module" "ModuleKey" NOT NULL,
    "serviceType" TEXT NOT NULL DEFAULT 'ALL',
    "commissionRateBps" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "CommissionRuleStatus" NOT NULL DEFAULT 'ACTIVE',
    "isCommissionable" BOOLEAN NOT NULL DEFAULT true,
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveTo" TIMESTAMP(3),
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CommissionRule_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "PaymentOrder" ADD COLUMN "appliedCommissionRuleId" TEXT,
ADD COLUMN "appliedCommissionRateBps" INTEGER,
ADD COLUMN "appliedCommissionMinor" INTEGER,
ADD COLUMN "appliedProviderShareMinor" INTEGER,
ADD COLUMN "commissionSnapshotAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentOrder_module_status_createdAt_idx" ON "PaymentOrder"("module", "status", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentOrder_createdAt_idx" ON "PaymentOrder"("createdAt");

-- CreateIndex
CREATE INDEX "CommissionRule_module_serviceType_status_effectiveFrom_idx" ON "CommissionRule"("module", "serviceType", "status", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "CommissionRule_module_serviceType_version_key" ON "CommissionRule"("module", "serviceType", "version");

-- AddForeignKey
ALTER TABLE "PaymentOrder" ADD CONSTRAINT "PaymentOrder_appliedCommissionRuleId_fkey" FOREIGN KEY ("appliedCommissionRuleId") REFERENCES "CommissionRule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionRule" ADD CONSTRAINT "CommissionRule_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
