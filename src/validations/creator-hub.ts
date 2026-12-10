import { z } from "zod";

export const CREATOR_HUB_CATEGORIES = [
  "Motivation",
  "Women Empowerment",
  "Health & Wellness",
  "Fitness",
  "Safety Awareness",
  "Career",
  "Entrepreneurship",
  "Education",
  "Lifestyle",
  "Personal Experiences",
  "Entertainment",
  "Other",
] as const;

export const COMMUNITY_GROUP_CATEGORIES = [
  "Women Safety Awareness",
  "Health & Wellness",
  "Fitness & Yoga",
  "Women Entrepreneurs",
  "Women in Technology",
  "Career Development",
  "Legal Awareness",
  "Martial Arts",
  "Motivation & Support",
  "General Community",
] as const;

export const REPORT_CATEGORIES = [
  "HARASSMENT",
  "BULLYING",
  "HATE_SPEECH",
  "INAPPROPRIATE_CONTENT",
  "SPAM",
  "IMPERSONATION",
  "THREATENING_BEHAVIOR",
  "PRIVACY_VIOLATION",
  "OTHER",
] as const;

export const socialAudienceSchema = z.enum(["COMMUNITY", "FOLLOWERS", "ONLY_ME", "GROUP"]);

export const profileUpdateSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-z0-9_.-]+$/, "Username may contain lowercase letters, numbers, underscores, dots, and hyphens."),
  displayName: z.string().trim().min(2).max(80),
  bio: z.string().trim().max(400).optional().nullable(),
  coverFileId: z.string().trim().max(120).optional().nullable(),
  interests: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
});

export const privacySettingsSchema = z.object({
  accountPrivacy: z.enum(["PRIVATE", "COMMUNITY"]),
  defaultPostAudience: socialAudienceSchema,
  defaultReelAudience: socialAudienceSchema,
  defaultStoryAudience: socialAudienceSchema,
  allowMessageRequests: z.enum(["MUTUALS", "FOLLOWERS", "COMMUNITY"]),
  allowComments: z.enum(["EVERYONE", "FOLLOWERS", "NONE"]),
  allowGroupInvites: z.enum(["FOLLOWERS", "COMMUNITY", "NONE"]),
  allowMentions: z.enum(["FOLLOWERS", "COMMUNITY", "NONE"]),
});

export const postMediaInputSchema = z.object({
  fileId: z.string().trim().min(1),
  mediaType: z.enum(["IMAGE", "VIDEO"]),
  thumbnailFileId: z.string().trim().optional().nullable(),
  durationSeconds: z.number().int().min(1).max(600).optional().nullable(),
  width: z.number().int().positive().max(8000).optional().nullable(),
  height: z.number().int().positive().max(8000).optional().nullable(),
});

export const createPostSchema = z.object({
  kind: z.enum(["TEXT", "IMAGE", "MULTI_IMAGE", "VIDEO", "REEL", "GROUP_POST"]).default("TEXT"),
  caption: z.string().trim().max(3000).default(""),
  category: z.string().trim().min(2).max(60).default("Women Empowerment"),
  hashtags: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
  mentions: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  audience: socialAudienceSchema.default("FOLLOWERS"),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("PUBLISHED"),
  groupId: z.string().trim().optional().nullable(),
  commentsDisabled: z.boolean().optional(),
  media: z.array(postMediaInputSchema).max(10).optional(),
});

export const updatePostSchema = z.object({
  caption: z.string().trim().max(3000).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  hashtags: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
  audience: socialAudienceSchema.optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  commentsDisabled: z.boolean().optional(),
});

export const createCommentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty.").max(1000),
  parentId: z.string().trim().optional().nullable(),
  mentions: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
});

export const updateCommentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty.").max(1000),
});

export const createStorySchema = z.object({
  mediaFileId: z.string().trim().optional().nullable(),
  mediaType: z.enum(["IMAGE", "VIDEO", "TEXT"]).default("TEXT"),
  caption: z.string().trim().max(300).optional().nullable(),
  textContent: z.string().trim().max(500).optional().nullable(),
  bgTheme: z.enum(["rose", "navy", "emerald", "amber"]).default("rose"),
  audience: z.enum(["COMMUNITY", "FOLLOWERS", "ONLY_ME"]).default("FOLLOWERS"),
});

export const storyReactSchema = z.object({
  emoji: z.string().trim().min(1).max(16),
});

export const createCollectionSchema = z.object({
  name: z.string().trim().min(1).max(60),
});

export const saveContentSchema = z.object({
  collectionId: z.string().trim().optional().nullable(),
});

export const createGroupSchema = z.object({
  name: z.string().trim().min(3).max(80),
  description: z.string().trim().min(10).max(1000),
  category: z.string().trim().min(2).max(60),
  privacy: z.enum(["COMMUNITY", "PRIVATE", "INVITE_ONLY"]).default("COMMUNITY"),
  guidelines: z.string().trim().max(1500).optional().nullable(),
  avatarFileId: z.string().trim().optional().nullable(),
  coverFileId: z.string().trim().optional().nullable(),
  inviteUserIds: z.array(z.string().trim()).max(30).optional(),
});

export const updateGroupSchema = z.object({
  name: z.string().trim().min(3).max(80).optional(),
  description: z.string().trim().min(10).max(1000).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  privacy: z.enum(["COMMUNITY", "PRIVATE", "INVITE_ONLY"]).optional(),
  guidelines: z.string().trim().max(1500).optional().nullable(),
  pinnedAnnouncement: z.string().trim().max(800).optional().nullable(),
  avatarFileId: z.string().trim().optional().nullable(),
  coverFileId: z.string().trim().optional().nullable(),
});

export const shareContentSchema = z.object({
  postId: z.string().trim().min(1),
  recipientUserIds: z.array(z.string().trim()).max(10).optional(),
  groupIds: z.array(z.string().trim()).max(10).optional(),
  conversationIds: z.array(z.string().trim()).max(10).optional(),
  message: z.string().trim().max(500).optional(),
});

export const createReportSchema = z.object({
  targetType: z.enum(["POST", "REEL", "STORY", "COMMENT", "MESSAGE", "GROUP", "MEMBER"]),
  targetId: z.string().trim().min(1),
  category: z.enum(REPORT_CATEGORIES),
  explanation: z.string().trim().max(1000).optional().nullable(),
});

export const moderationActionSchema = z.object({
  reportId: z.string().trim().optional().nullable(),
  targetType: z.enum(["POST", "REEL", "STORY", "COMMENT", "MESSAGE", "GROUP", "MEMBER"]),
  targetId: z.string().trim().min(1),
  targetUserId: z.string().trim().optional().nullable(),
  action: z.enum([
    "DISMISS_REPORT",
    "HIDE_CONTENT",
    "REMOVE_CONTENT",
    "RESTORE_CONTENT",
    "WARN_MEMBER",
    "RESTRICT_CREATOR_HUB",
    "SUSPEND_SOCIAL_ACTIVITY",
    "UNRESTRICT_MEMBER",
    "ARCHIVE_GROUP",
    "DELETE_GROUP",
  ]),
  reason: z.string().trim().min(3).max(500),
  durationDays: z.number().int().min(1).max(365).optional(),
});
