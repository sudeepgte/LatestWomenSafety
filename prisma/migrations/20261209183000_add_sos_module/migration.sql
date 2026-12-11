-- CreateEnum
CREATE TYPE "SosSessionStatus" AS ENUM ('INITIATING', 'ACTIVE', 'ACCEPTED', 'ESCALATED', 'CANCELLED', 'RESOLVED', 'FAILED');

-- CreateEnum
CREATE TYPE "SosResponseStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'NO_RESPONSE', 'ON_THE_WAY');

-- CreateEnum
CREATE TYPE "SosDeliveryStatus" AS ENUM ('PENDING', 'QUEUED', 'SUBMITTED', 'DELIVERED', 'FAILED', 'SKIPPED_UNCONFIGURED');

-- CreateEnum
CREATE TYPE "SosEvidenceKind" AS ENUM ('VIDEO', 'AUDIO', 'PHOTO');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'SOS_ALERT';
ALTER TYPE "NotificationType" ADD VALUE 'SOS_UPDATE';

-- CreateTable
CREATE TABLE "SosSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "SosSessionStatus" NOT NULL DEFAULT 'ACTIVE',
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "accuracy" DOUBLE PRECISION,
    "locationAvailable" BOOLEAN NOT NULL DEFAULT false,
    "mapsLink" TEXT,
    "lastLocationAt" TIMESTAMP(3),
    "lastSequence" INTEGER NOT NULL DEFAULT 0,
    "activatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "escalatedAt" TIMESTAMP(3),
    "endedBy" TEXT,
    "endReason" TEXT,
    "idempotencyKey" TEXT,
    "autoCallPhone" TEXT,
    "audioFileId" TEXT,
    "videoFileId" TEXT,
    "isTest" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SosSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SosLocationUpdate" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "accuracy" DOUBLE PRECISION,
    "sequence" INTEGER,
    "recordedAt" TIMESTAMP(3) NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isOfflineSync" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "SosLocationUpdate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SosContactAlert" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "trustedContactId" TEXT,
    "contactName" TEXT NOT NULL,
    "contactPhone" TEXT NOT NULL,
    "contactEmail" TEXT,
    "relation" TEXT,
    "responderUserId" TEXT,
    "responseToken" TEXT NOT NULL,
    "responseStatus" "SosResponseStatus" NOT NULL DEFAULT 'PENDING',
    "respondedAt" TIMESTAMP(3),
    "responseMessage" TEXT,
    "channel" TEXT NOT NULL,
    "deliveryStatus" "SosDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "deliveryNote" TEXT,
    "notifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SosContactAlert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SosEvidence" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "fileId" TEXT NOT NULL,
    "kind" "SosEvidenceKind" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SosEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SosStatusEvent" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "fromStatus" "SosSessionStatus",
    "toStatus" "SosSessionStatus" NOT NULL,
    "actorId" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SosStatusEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SosSession_idempotencyKey_key" ON "SosSession"("idempotencyKey");

-- CreateIndex
CREATE INDEX "SosSession_userId_status_idx" ON "SosSession"("userId", "status");

-- CreateIndex
CREATE INDEX "SosSession_status_activatedAt_idx" ON "SosSession"("status", "activatedAt");

-- CreateIndex
CREATE INDEX "SosLocationUpdate_sessionId_recordedAt_idx" ON "SosLocationUpdate"("sessionId", "recordedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SosContactAlert_responseToken_key" ON "SosContactAlert"("responseToken");

-- CreateIndex
CREATE INDEX "SosContactAlert_sessionId_idx" ON "SosContactAlert"("sessionId");

-- CreateIndex
CREATE INDEX "SosContactAlert_responderUserId_responseStatus_idx" ON "SosContactAlert"("responderUserId", "responseStatus");

-- CreateIndex
CREATE INDEX "SosEvidence_sessionId_idx" ON "SosEvidence"("sessionId");

-- CreateIndex
CREATE INDEX "SosStatusEvent_sessionId_createdAt_idx" ON "SosStatusEvent"("sessionId", "createdAt");

-- AddForeignKey
ALTER TABLE "SosSession" ADD CONSTRAINT "SosSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SosLocationUpdate" ADD CONSTRAINT "SosLocationUpdate_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "SosSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SosContactAlert" ADD CONSTRAINT "SosContactAlert_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "SosSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SosContactAlert" ADD CONSTRAINT "SosContactAlert_responderUserId_fkey" FOREIGN KEY ("responderUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SosEvidence" ADD CONSTRAINT "SosEvidence_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "SosSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SosStatusEvent" ADD CONSTRAINT "SosStatusEvent_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "SosSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
