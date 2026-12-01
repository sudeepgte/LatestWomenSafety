-- Additive Fitness & Wellness fields and tables. Existing rows are preserved.

ALTER TABLE "FitnessTrainerProfile" ADD COLUMN "professionalData" JSONB;
ALTER TABLE "FitnessTrainerProfile" ADD COLUMN "onlineActive" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "FitnessClass" ADD COLUMN "category" TEXT NOT NULL DEFAULT 'General Fitness';
ALTER TABLE "FitnessClass" ADD COLUMN "difficulty" TEXT NOT NULL DEFAULT 'ALL_LEVELS';
ALTER TABLE "FitnessClass" ADD COLUMN "audience" TEXT NOT NULL DEFAULT 'ADULTS';
ALTER TABLE "FitnessClass" ADD COLUMN "recurring" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "FitnessClass" ADD COLUMN "weekdays" TEXT NOT NULL DEFAULT '';
ALTER TABLE "FitnessClass" ADD COLUMN "seriesEnd" TIMESTAMP(3);
ALTER TABLE "FitnessClass" ADD COLUMN "location" TEXT NOT NULL DEFAULT '';
ALTER TABLE "FitnessClass" ADD COLUMN "meetingNote" TEXT;
ALTER TABLE "FitnessClass" ADD COLUMN "instructions" TEXT NOT NULL DEFAULT '';
ALTER TABLE "FitnessClass" ADD COLUMN "equipment" TEXT NOT NULL DEFAULT '';
ALTER TABLE "FitnessClass" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'SCHEDULED';
CREATE INDEX "FitnessClass_trainerId_status_idx" ON "FitnessClass"("trainerId", "status");

ALTER TABLE "FitnessPackage" ADD COLUMN "category" TEXT NOT NULL DEFAULT 'General Fitness';
ALTER TABLE "FitnessPackage" ADD COLUMN "deliveryMode" TEXT NOT NULL DEFAULT 'IN_STUDIO';
ALTER TABLE "FitnessPackage" ADD COLUMN "validityDays" INTEGER NOT NULL DEFAULT 30;
ALTER TABLE "FitnessPackage" ADD COLUMN "reference" TEXT;
ALTER TABLE "FitnessPackage" ADD COLUMN "benefits" TEXT NOT NULL DEFAULT '';
ALTER TABLE "FitnessPackage" ADD COLUMN "qrEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "FitnessPackage" ADD COLUMN "cancellationPolicy" TEXT NOT NULL DEFAULT '';
ALTER TABLE "FitnessPackage" ADD COLUMN "refundPolicy" TEXT NOT NULL DEFAULT '';
ALTER TABLE "FitnessPackage" ADD COLUMN "imageFileId" TEXT;
ALTER TABLE "FitnessPackage" ADD COLUMN "maxEnrolment" INTEGER;
ALTER TABLE "FitnessPackage" ADD COLUMN "archivedAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "FitnessPackage_reference_key" ON "FitnessPackage"("reference");

ALTER TABLE "PackagePurchase" ADD COLUMN "startsAt" TIMESTAMP(3);
ALTER TABLE "PackagePurchase" ADD COLUMN "expiresAt" TIMESTAMP(3);
ALTER TABLE "PackagePurchase" ADD COLUMN "trainerUserId" TEXT;
ALTER TABLE "PackagePurchase" ADD COLUMN "snapshot" JSONB;
CREATE INDEX "PackagePurchase_memberId_status_idx" ON "PackagePurchase"("memberId", "status");
CREATE INDEX "PackagePurchase_trainerUserId_status_idx" ON "PackagePurchase"("trainerUserId", "status");
ALTER TABLE "PackagePurchase" ADD CONSTRAINT "PackagePurchase_trainerUserId_fkey" FOREIGN KEY ("trainerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Booking" ADD COLUMN "proposedStartsAt" TIMESTAMP(3);
ALTER TABLE "Booking" ADD COLUMN "proposedEndsAt" TIMESTAMP(3);
ALTER TABLE "Booking" ADD COLUMN "proposedBy" TEXT;

CREATE TABLE "CoachingSession" (
    "id" TEXT NOT NULL,
    "trainerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "sessionType" TEXT NOT NULL,
    "deliveryMode" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "capacity" INTEGER NOT NULL,
    "bookedCount" INTEGER NOT NULL DEFAULT 0,
    "priceMinor" INTEGER NOT NULL DEFAULT 0,
    "location" TEXT NOT NULL DEFAULT '',
    "meetingNote" TEXT,
    "instructions" TEXT NOT NULL DEFAULT '',
    "bookable" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CoachingSession_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CoachingSession_trainerId_startsAt_idx" ON "CoachingSession"("trainerId", "startsAt");
CREATE INDEX "CoachingSession_status_startsAt_idx" ON "CoachingSession"("status", "startsAt");
ALTER TABLE "CoachingSession" ADD CONSTRAINT "CoachingSession_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "FitnessTrainerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "FitnessAttendanceMark" (
    "id" TEXT NOT NULL,
    "trainerUserId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "occurrenceKey" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "packagePurchaseId" TEXT,
    "bookingId" TEXT,
    "status" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "checkInAt" TIMESTAMP(3),
    "remarks" TEXT,
    "creditApplied" BOOLEAN NOT NULL DEFAULT false,
    "recordedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FitnessAttendanceMark_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "FitnessAttendanceMark_memberId_occurrenceKey_key" ON "FitnessAttendanceMark"("memberId", "occurrenceKey");
CREATE INDEX "FitnessAttendanceMark_trainerUserId_occurrenceKey_idx" ON "FitnessAttendanceMark"("trainerUserId", "occurrenceKey");
CREATE INDEX "FitnessAttendanceMark_memberId_createdAt_idx" ON "FitnessAttendanceMark"("memberId", "createdAt");
ALTER TABLE "FitnessAttendanceMark" ADD CONSTRAINT "FitnessAttendanceMark_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "FitnessAttendanceAudit" (
    "id" TEXT NOT NULL,
    "markId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "fromStatus" TEXT NOT NULL,
    "toStatus" TEXT NOT NULL,
    "creditDelta" INTEGER NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FitnessAttendanceAudit_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "FitnessAttendanceAudit" ADD CONSTRAINT "FitnessAttendanceAudit_markId_fkey" FOREIGN KEY ("markId") REFERENCES "FitnessAttendanceMark"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "FitnessQrWindow" (
    "id" TEXT NOT NULL,
    "trainerUserId" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "occurrenceKey" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FitnessQrWindow_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "FitnessQrWindow_tokenHash_key" ON "FitnessQrWindow"("tokenHash");
CREATE INDEX "FitnessQrWindow_trainerUserId_occurrenceKey_idx" ON "FitnessQrWindow"("trainerUserId", "occurrenceKey");

CREATE TABLE "FitnessMetric" (
    "id" TEXT NOT NULL,
    "trainerUserId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "assessedAt" TIMESTAMP(3) NOT NULL,
    "weightGrams" INTEGER,
    "bodyFatBps" INTEGER,
    "chestMm" INTEGER,
    "waistMm" INTEGER,
    "hipMm" INTEGER,
    "muscleMassGrams" INTEGER,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FitnessMetric_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FitnessMetric_memberId_trainerUserId_assessedAt_idx" ON "FitnessMetric"("memberId", "trainerUserId", "assessedAt");
CREATE INDEX "FitnessMetric_trainerUserId_assessedAt_idx" ON "FitnessMetric"("trainerUserId", "assessedAt");
ALTER TABLE "FitnessMetric" ADD CONSTRAINT "FitnessMetric_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
