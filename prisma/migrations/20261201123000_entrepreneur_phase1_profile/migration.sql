-- Add structured 6-step onboarding profile storage to EntrepreneurProfile
ALTER TABLE "EntrepreneurProfile" ADD COLUMN "professionalData" JSONB;
