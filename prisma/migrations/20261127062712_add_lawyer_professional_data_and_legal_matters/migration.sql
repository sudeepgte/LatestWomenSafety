-- CreateEnum
CREATE TYPE "LegalMatterStatus" AS ENUM ('INTAKE', 'CONFLICT_REVIEW', 'ACTIVE', 'AWAITING_CLIENT', 'ON_HOLD', 'COMPLETED', 'CLOSED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "ConflictCheckStatus" AS ENUM ('CLEARED', 'POTENTIAL_CONFLICT', 'FLAGGED');

-- AlterTable
ALTER TABLE "LawyerProfile" ADD COLUMN     "feeInPersonMinor" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "feeOnlineMinor" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "professionalData" JSONB;

-- CreateTable
CREATE TABLE "LegalMatter" (
    "id" TEXT NOT NULL,
    "matterNumber" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "status" "LegalMatterStatus" NOT NULL DEFAULT 'INTAKE',
    "urgency" TEXT NOT NULL DEFAULT 'MEDIUM',
    "jurisdiction" TEXT,
    "clientUserId" TEXT NOT NULL,
    "lawyerUserId" TEXT NOT NULL,
    "bookingId" TEXT,
    "conflictStatus" "ConflictCheckStatus" NOT NULL DEFAULT 'CLEARED',
    "conflictNotes" TEXT,
    "opposingParty" TEXT,
    "notes" TEXT,
    "sharedUpdates" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LegalMatter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LegalMatterDocument" (
    "id" TEXT NOT NULL,
    "matterId" TEXT NOT NULL,
    "fileId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "uploadedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LegalMatterDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LegalMatter_matterNumber_key" ON "LegalMatter"("matterNumber");

-- CreateIndex
CREATE UNIQUE INDEX "LegalMatter_bookingId_key" ON "LegalMatter"("bookingId");

-- CreateIndex
CREATE INDEX "LegalMatter_lawyerUserId_status_idx" ON "LegalMatter"("lawyerUserId", "status");

-- CreateIndex
CREATE INDEX "LegalMatter_clientUserId_status_idx" ON "LegalMatter"("clientUserId", "status");

-- CreateIndex
CREATE INDEX "LegalMatterDocument_matterId_idx" ON "LegalMatterDocument"("matterId");

-- CreateIndex
CREATE INDEX "LawyerProfile_practiceAreas_idx" ON "LawyerProfile"("practiceAreas");

-- AddForeignKey
ALTER TABLE "LegalMatter" ADD CONSTRAINT "LegalMatter_clientUserId_fkey" FOREIGN KEY ("clientUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LegalMatter" ADD CONSTRAINT "LegalMatter_lawyerUserId_fkey" FOREIGN KEY ("lawyerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LegalMatter" ADD CONSTRAINT "LegalMatter_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LegalMatterDocument" ADD CONSTRAINT "LegalMatterDocument_matterId_fkey" FOREIGN KEY ("matterId") REFERENCES "LegalMatter"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LegalMatterDocument" ADD CONSTRAINT "LegalMatterDocument_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "UploadedFile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
