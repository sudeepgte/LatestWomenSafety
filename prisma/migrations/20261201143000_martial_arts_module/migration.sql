-- Additive Martial Arts module expansion. Existing rows and columns are preserved.

ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "whatsapp" TEXT;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "centreType" TEXT;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "designation" TEXT;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "yearStarted" INTEGER;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "affiliation" TEXT;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "country" TEXT DEFAULT 'India';
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "state" TEXT;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "district" TEXT;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "pincode" TEXT;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "latitude" DOUBLE PRECISION;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "longitude" DOUBLE PRECISION;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "logoFileId" TEXT;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "coverFileId" TEXT;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "profileData" JSONB;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "womenOnly" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "femaleInstructor" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "MartialCentre" ADD COLUMN IF NOT EXISTS "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata';

CREATE TABLE IF NOT EXISTS "MartialBlockedDate" (
  "id" TEXT NOT NULL,
  "centreId" TEXT NOT NULL,
  "date" TEXT NOT NULL,
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MartialBlockedDate_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "MartialBlockedDate_centreId_date_key" ON "MartialBlockedDate"("centreId", "date");
CREATE INDEX IF NOT EXISTS "MartialBlockedDate_centreId_idx" ON "MartialBlockedDate"("centreId");
DO $$ BEGIN
  ALTER TABLE "MartialBlockedDate" ADD CONSTRAINT "MartialBlockedDate_centreId_fkey" FOREIGN KEY ("centreId") REFERENCES "MartialCentre"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "Instructor" ADD COLUMN IF NOT EXISTS "designation" TEXT NOT NULL DEFAULT 'Instructor';
ALTER TABLE "Instructor" ADD COLUMN IF NOT EXISTS "experience" TEXT;
ALTER TABLE "Instructor" ADD COLUMN IF NOT EXISTS "specialization" TEXT;
ALTER TABLE "Instructor" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "Instructor" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "Instructor" ADD COLUMN IF NOT EXISTS "active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Instructor" ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "Instructor_centreId_active_idx" ON "Instructor"("centreId", "active");

ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "instructorId" TEXT;
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "skillLevel" TEXT NOT NULL DEFAULT 'ALL_LEVELS';
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "ageGroup" TEXT NOT NULL DEFAULT 'ADULT_WOMEN';
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "trainingMode" TEXT NOT NULL DEFAULT 'OFFLINE';
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "monthlyFeeMinor" INTEGER;
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "admissionFeeMinor" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "location" TEXT;
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "meetingLink" TEXT;
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "freeTrial" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "startDate" TIMESTAMP(3);
ALTER TABLE "Batch" ADD COLUMN IF NOT EXISTS "closedAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "Batch_status_active_idx" ON "Batch"("status", "active");
DO $$ BEGIN
  ALTER TABLE "Batch" ADD CONSTRAINT "Batch_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "Instructor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "Enrollment" ADD COLUMN IF NOT EXISTS "applicationStatus" TEXT NOT NULL DEFAULT 'PENDING_REVIEW';
ALTER TABLE "Enrollment" ADD COLUMN IF NOT EXISTS "reference" TEXT;
ALTER TABLE "Enrollment" ADD COLUMN IF NOT EXISTS "snapshot" JSONB;
ALTER TABLE "Enrollment" ADD COLUMN IF NOT EXISTS "proposedStart" TIMESTAMP(3);
ALTER TABLE "Enrollment" ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT;
ALTER TABLE "Enrollment" ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3);
ALTER TABLE "Enrollment" ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3);
ALTER TABLE "Enrollment" ADD COLUMN IF NOT EXISTS "currentRank" TEXT NOT NULL DEFAULT 'White';
ALTER TABLE "Enrollment" ADD COLUMN IF NOT EXISTS "trial" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS "Enrollment_reference_key" ON "Enrollment"("reference");
CREATE INDEX IF NOT EXISTS "Enrollment_applicationStatus_status_idx" ON "Enrollment"("applicationStatus", "status");

UPDATE "Enrollment"
SET "applicationStatus" = 'APPROVED'
WHERE "status" IN ('CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'PENDING_PAYMENT')
  AND "applicationStatus" = 'PENDING_REVIEW';

UPDATE "Enrollment"
SET "paidAt" = "updatedAt"
WHERE "status" IN ('CONFIRMED', 'IN_PROGRESS', 'COMPLETED')
  AND "paidAt" IS NULL;

CREATE TABLE IF NOT EXISTS "MartialAttendanceMark" (
  "id" TEXT NOT NULL,
  "centreId" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "enrollmentId" TEXT NOT NULL,
  "memberId" TEXT NOT NULL,
  "occurrenceDate" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "notes" TEXT,
  "method" TEXT NOT NULL DEFAULT 'MANUAL',
  "recordedBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MartialAttendanceMark_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "MartialAttendanceMark_enrollmentId_occurrenceDate_key" ON "MartialAttendanceMark"("enrollmentId", "occurrenceDate");
CREATE INDEX IF NOT EXISTS "MartialAttendanceMark_centreId_occurrenceDate_idx" ON "MartialAttendanceMark"("centreId", "occurrenceDate");
CREATE INDEX IF NOT EXISTS "MartialAttendanceMark_batchId_occurrenceDate_idx" ON "MartialAttendanceMark"("batchId", "occurrenceDate");
DO $$ BEGIN
  ALTER TABLE "MartialAttendanceMark" ADD CONSTRAINT "MartialAttendanceMark_centreId_fkey" FOREIGN KEY ("centreId") REFERENCES "MartialCentre"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "MartialAttendanceMark" ADD CONSTRAINT "MartialAttendanceMark_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "MartialAttendanceMark" ADD CONSTRAINT "MartialAttendanceMark_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "Enrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "MartialAttendanceMark" ADD CONSTRAINT "MartialAttendanceMark_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "MartialAttendanceAudit" (
  "id" TEXT NOT NULL,
  "markId" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "fromStatus" TEXT NOT NULL,
  "toStatus" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MartialAttendanceAudit_pkey" PRIMARY KEY ("id")
);
DO $$ BEGIN
  ALTER TABLE "MartialAttendanceAudit" ADD CONSTRAINT "MartialAttendanceAudit_markId_fkey" FOREIGN KEY ("markId") REFERENCES "MartialAttendanceMark"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "MartialQrSession" (
  "id" TEXT NOT NULL,
  "centreId" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "occurrenceDate" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "token" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MartialQrSession_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "MartialQrSession_tokenHash_key" ON "MartialQrSession"("tokenHash");
CREATE INDEX IF NOT EXISTS "MartialQrSession_centreId_batchId_occurrenceDate_idx" ON "MartialQrSession"("centreId", "batchId", "occurrenceDate");
DO $$ BEGIN
  ALTER TABLE "MartialQrSession" ADD CONSTRAINT "MartialQrSession_centreId_fkey" FOREIGN KEY ("centreId") REFERENCES "MartialCentre"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "MartialQrSession" ADD CONSTRAINT "MartialQrSession_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "MartialExam" (
  "id" TEXT NOT NULL,
  "centreId" TEXT NOT NULL,
  "enrollmentId" TEXT NOT NULL,
  "memberId" TEXT NOT NULL,
  "discipline" TEXT NOT NULL,
  "currentRank" TEXT NOT NULL,
  "targetRank" TEXT NOT NULL,
  "examDate" TIMESTAMP(3) NOT NULL,
  "examinerName" TEXT,
  "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
  "scores" JSONB,
  "overallScore" INTEGER,
  "feedback" TEXT,
  "instantPromotion" BOOLEAN NOT NULL DEFAULT false,
  "promoted" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MartialExam_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "MartialExam_centreId_status_idx" ON "MartialExam"("centreId", "status");
CREATE INDEX IF NOT EXISTS "MartialExam_memberId_idx" ON "MartialExam"("memberId");
DO $$ BEGIN
  ALTER TABLE "MartialExam" ADD CONSTRAINT "MartialExam_centreId_fkey" FOREIGN KEY ("centreId") REFERENCES "MartialCentre"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "MartialExam" ADD CONSTRAINT "MartialExam_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "Enrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "MartialExam" ADD CONSTRAINT "MartialExam_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "MartialCertificate" (
  "id" TEXT NOT NULL,
  "examId" TEXT NOT NULL,
  "enrollmentId" TEXT NOT NULL,
  "memberId" TEXT NOT NULL,
  "centreId" TEXT NOT NULL,
  "reference" TEXT NOT NULL,
  "discipline" TEXT NOT NULL,
  "rank" TEXT NOT NULL,
  "studentName" TEXT NOT NULL,
  "centreName" TEXT NOT NULL,
  "examinerName" TEXT,
  "fileId" TEXT,
  "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MartialCertificate_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "MartialCertificate_examId_key" ON "MartialCertificate"("examId");
CREATE UNIQUE INDEX IF NOT EXISTS "MartialCertificate_reference_key" ON "MartialCertificate"("reference");
CREATE INDEX IF NOT EXISTS "MartialCertificate_memberId_idx" ON "MartialCertificate"("memberId");
CREATE INDEX IF NOT EXISTS "MartialCertificate_centreId_idx" ON "MartialCertificate"("centreId");
DO $$ BEGIN
  ALTER TABLE "MartialCertificate" ADD CONSTRAINT "MartialCertificate_examId_fkey" FOREIGN KEY ("examId") REFERENCES "MartialExam"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "MartialCertificate" ADD CONSTRAINT "MartialCertificate_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "Enrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "MartialCertificate" ADD CONSTRAINT "MartialCertificate_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "MartialCertificate" ADD CONSTRAINT "MartialCertificate_centreId_fkey" FOREIGN KEY ("centreId") REFERENCES "MartialCentre"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
