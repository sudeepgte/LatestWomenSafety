ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "editedAt" TIMESTAMP(3);
ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "unsentAt" TIMESTAMP(3);
ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "replyToId" TEXT;
ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "forwarded" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "clientId" TEXT;
ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "pinned" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Message" ADD COLUMN IF NOT EXISTS "deliveredAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "Message_senderId_clientId_idx" ON "Message"("senderId", "clientId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Message_replyToId_fkey'
  ) THEN
    ALTER TABLE "Message"
      ADD CONSTRAINT "Message_replyToId_fkey"
      FOREIGN KEY ("replyToId") REFERENCES "Message"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "SocialMessageHide" (
  "messageId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SocialMessageHide_pkey" PRIMARY KEY ("messageId", "userId")
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SocialMessageHide_messageId_fkey') THEN
    ALTER TABLE "SocialMessageHide"
      ADD CONSTRAINT "SocialMessageHide_messageId_fkey"
      FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SocialMessageHide_userId_fkey') THEN
    ALTER TABLE "SocialMessageHide"
      ADD CONSTRAINT "SocialMessageHide_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "SocialConversationUserState" ADD COLUMN IF NOT EXISTS "pinned" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SocialConversationUserState" ADD COLUMN IF NOT EXISTS "mutedUntil" TIMESTAMP(3);
ALTER TABLE "SocialConversationUserState" ADD COLUMN IF NOT EXISTS "clearedAt" TIMESTAMP(3);
ALTER TABLE "SocialConversationUserState" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "SocialConversationUserState" ADD COLUMN IF NOT EXISTS "markedUnread" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "SocialPrivacySettings" ADD COLUMN IF NOT EXISTS "allowCalls" TEXT NOT NULL DEFAULT 'FOLLOWERS';
ALTER TABLE "SocialPrivacySettings" ADD COLUMN IF NOT EXISTS "showActivityStatus" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "SocialPrivacySettings" ADD COLUMN IF NOT EXISTS "showReadReceipts" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "CommunityGroup" ADD COLUMN IF NOT EXISTS "whoCanSend" TEXT NOT NULL DEFAULT 'MEMBERS';
ALTER TABLE "CommunityGroup" ADD COLUMN IF NOT EXISTS "whoCanInvite" TEXT NOT NULL DEFAULT 'ADMINS';
ALTER TABLE "CommunityGroup" ADD COLUMN IF NOT EXISTS "whoCanEdit" TEXT NOT NULL DEFAULT 'ADMINS';
ALTER TABLE "CommunityGroup" ADD COLUMN IF NOT EXISTS "whoCanPin" TEXT NOT NULL DEFAULT 'ADMINS';
ALTER TABLE "CommunityGroup" ADD COLUMN IF NOT EXISTS "whoCanShareMedia" TEXT NOT NULL DEFAULT 'MEMBERS';
ALTER TABLE "CommunityGroup" ADD COLUMN IF NOT EXISTS "whoCanCall" TEXT NOT NULL DEFAULT 'ADMINS';

CREATE TABLE IF NOT EXISTS "SocialCallSession" (
  "id" TEXT NOT NULL,
  "conversationId" TEXT NOT NULL,
  "callerId" TEXT NOT NULL,
  "calleeId" TEXT NOT NULL,
  "callType" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "startedAt" TIMESTAMP(3),
  "endedAt" TIMESTAMP(3),
  "durationSeconds" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SocialCallSession_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SocialCallSession_conversationId_createdAt_idx" ON "SocialCallSession"("conversationId", "createdAt");
CREATE INDEX IF NOT EXISTS "SocialCallSession_calleeId_status_idx" ON "SocialCallSession"("calleeId", "status");
