-- AlterEnum
ALTER TYPE "ReportStatus" ADD VALUE IF NOT EXISTS 'ESCALATED';

-- AlterEnum
ALTER TYPE "SocialModerationActionType" ADD VALUE IF NOT EXISTS 'RESTRICT_POSTING';
ALTER TYPE "SocialModerationActionType" ADD VALUE IF NOT EXISTS 'RESTRICT_REELS';
ALTER TYPE "SocialModerationActionType" ADD VALUE IF NOT EXISTS 'RESTRICT_STORIES';
ALTER TYPE "SocialModerationActionType" ADD VALUE IF NOT EXISTS 'RESTRICT_COMMENTS';
ALTER TYPE "SocialModerationActionType" ADD VALUE IF NOT EXISTS 'RESTRICT_MESSAGING';
ALTER TYPE "SocialModerationActionType" ADD VALUE IF NOT EXISTS 'RESTRICT_GROUP_CREATION';
ALTER TYPE "SocialModerationActionType" ADD VALUE IF NOT EXISTS 'RESTORE_GROUP';
ALTER TYPE "SocialModerationActionType" ADD VALUE IF NOT EXISTS 'START_REVIEW';
ALTER TYPE "SocialModerationActionType" ADD VALUE IF NOT EXISTS 'ESCALATE_REPORT';

-- AlterTable
ALTER TABLE "SocialProfile"
ADD COLUMN IF NOT EXISTS "restrictPosting" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "restrictReels" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "restrictStories" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "restrictComments" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "restrictMessaging" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "restrictGroupCreation" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "warningCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "lastWarnedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ContentReport"
ADD COLUMN IF NOT EXISTS "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
ADD COLUMN IF NOT EXISTS "assignedAdminId" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "CreatorHubPlatformConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "creatorHubEnabled" BOOLEAN NOT NULL DEFAULT true,
    "defaultAccountPrivacy" TEXT NOT NULL DEFAULT 'PRIVATE',
    "allowPublicAccounts" BOOLEAN NOT NULL DEFAULT true,
    "defaultPostAudience" "SocialAudience" NOT NULL DEFAULT 'FOLLOWERS',
    "defaultReelAudience" "SocialAudience" NOT NULL DEFAULT 'FOLLOWERS',
    "defaultStoryAudience" "SocialAudience" NOT NULL DEFAULT 'FOLLOWERS',
    "allowDirectMessaging" BOOLEAN NOT NULL DEFAULT true,
    "allowGroupMessaging" BOOLEAN NOT NULL DEFAULT true,
    "allowComments" BOOLEAN NOT NULL DEFAULT true,
    "allowReactions" BOOLEAN NOT NULL DEFAULT true,
    "allowStoryReplies" BOOLEAN NOT NULL DEFAULT true,
    "allowStoryReactions" BOOLEAN NOT NULL DEFAULT true,
    "allowHashtags" BOOLEAN NOT NULL DEFAULT true,
    "allowMentions" BOOLEAN NOT NULL DEFAULT true,
    "allowContentSharing" BOOLEAN NOT NULL DEFAULT true,
    "allowCommunityCreation" BOOLEAN NOT NULL DEFAULT true,
    "allowMemberDiscovery" BOOLEAN NOT NULL DEFAULT true,
    "restrictedHashtags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "maxImageSizeMb" INTEGER NOT NULL DEFAULT 10,
    "maxVideoSizeMb" INTEGER NOT NULL DEFAULT 50,
    "maxReelDurationSec" INTEGER NOT NULL DEFAULT 90,
    "maxStoryVideoDurationSec" INTEGER NOT NULL DEFAULT 30,
    "guidelinesText" TEXT NOT NULL DEFAULT 'Respect every member''s privacy, boundaries, and personal stories. Zero tolerance for harassment, bullying, hate speech, or non-consensual sharing.',
    "guidelinesStatus" TEXT NOT NULL DEFAULT 'PUBLISHED',
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreatorHubPlatformConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "CreatorHubAnnouncement" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "audience" TEXT NOT NULL DEFAULT 'ALL_MEMBERS',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreatorHubAnnouncement_pkey" PRIMARY KEY ("id")
);
