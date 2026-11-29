-- AlterTable
ALTER TABLE "Review" ADD COLUMN     "communicationRating" INTEGER,
ADD COLUMN     "doctorRepliedAt" TIMESTAMP(3),
ADD COLUMN     "doctorReply" TEXT,
ADD COLUMN     "experienceRating" INTEGER,
ADD COLUMN     "listeningRating" INTEGER,
ADD COLUMN     "professionalismRating" INTEGER,
ADD COLUMN     "title" TEXT,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "wouldRecommend" BOOLEAN;
