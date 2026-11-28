-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "agendaJson" JSONB,
ADD COLUMN     "coverImage" TEXT,
ADD COLUMN     "faqJson" JSONB,
ADD COLUMN     "safetyInfo" TEXT,
ADD COLUMN     "speakersJson" JSONB;

-- AlterTable
ALTER TABLE "EventHostProfile" ADD COLUMN     "professionalData" JSONB;
