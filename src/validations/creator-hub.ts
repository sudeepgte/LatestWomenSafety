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
  avatarFileId: z.string().trim().min(1).max(120).optional().nullable(),
  interests: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
});

export const privacySettingsSchema = z.object({
  accountPrivacy: z.enum(["PRIVATE", "COMMUNITY"]),
  defaultPostAudience: socialAudienceSchema,
  defaultReelAudience: socialAudienceSchema,
  defaultStoryAudience: socialAudienceSchema,
  allowMessageRequests: z.enum(["MUTUALS", "FOLLOWERS", "COMMUNITY", "NONE"]),
  allowComments: z.enum(["EVERYONE", "FOLLOWERS", "NONE"]),
  allowGroupInvites: z.enum(["FOLLOWERS", "COMMUNITY", "NONE"]),
  allowMentions: z.enum(["FOLLOWERS", "COMMUNITY", "NONE"]),
  allowStoryReplies: z.enum(["FOLLOWERS", "COMMUNITY", "NONE"]).optional(),
  allowStoryReactions: z.enum(["FOLLOWERS", "COMMUNITY", "NONE"]).optional(),
  allowCalls: z.enum(["MUTUALS", "FOLLOWERS", "COMMUNITY", "NONE"]).optional(),
  showActivityStatus: z.boolean().optional(),
  showReadReceipts: z.boolean().optional(),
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
  mentions: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  audience: socialAudienceSchema.optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  commentsDisabled: z.boolean().optional(),
  media: z.array(postMediaInputSchema).max(10).optional(),
});

export const createCommentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty.").max(1000),
  parentId: z.string().trim().optional().nullable(),
  mentions: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
});

export const updateCommentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty.").max(1000),
});

export const STORY_BG_THEMES = [
  "rose",
  "rose-soft",
  "blush-gold",
  "crimson",
  "coral-sunset",
  "navy",
  "indigo-slate",
  "midnight",
  "emerald",
  "teal-breeze",
  "amber",
  "charcoal",
  "cream",
] as const;

export const storyStickerSchema = z.object({
  id: z.string().trim().min(1).max(64),
  type: z.enum(["MENTION", "HASHTAG", "EMOJI"]),
  label: z.string().trim().min(1).max(60),
  value: z.string().trim().min(1).max(80),
  userId: z.string().trim().max(64).optional().nullable(),
  x: z.number().min(5).max(95),
  y: z.number().min(8).max(92),
});

export const storyStyleMetadataSchema = z.object({
  fontStyle: z.enum(["classic", "modern", "bold", "elegant"]).default("modern"),
  textAlign: z.enum(["left", "center", "right"]).default("center"),
  fontSize: z.number().min(16).max(40).default(24),
  textColor: z.enum(["#FFFFFF", "#0F172A", "#FFE4E6", "#FEF3C7"]).default("#FFFFFF"),
  highlight: z.enum(["none", "translucent", "solid-rose"]).default("none"),
  mediaFit: z.enum(["cover", "contain"]).default("contain"),
  mediaScale: z.number().min(1).max(2.5).default(1),
  mediaOffsetX: z.number().min(-50).max(50).default(0),
  mediaOffsetY: z.number().min(-50).max(50).default(0),
  stickers: z.array(storyStickerSchema).max(12).default([]),
});

export const createStorySchema = z.object({
  mediaFileId: z.string().trim().optional().nullable(),
  mediaType: z.enum(["IMAGE", "VIDEO", "TEXT"]).default("TEXT"),
  caption: z.string().trim().max(300).optional().nullable(),
  textContent: z.string().trim().max(500).optional().nullable(),
  bgTheme: z.enum(STORY_BG_THEMES).default("rose"),
  hashtags: z.array(z.string().trim().max(50)).max(20).optional(),
  mentions: z.array(z.string().trim().max(50)).max(20).optional(),
  styleMetadata: storyStyleMetadataSchema.optional().nullable(),
  audience: z.enum(["COMMUNITY", "FOLLOWERS", "ONLY_ME"]).default("FOLLOWERS"),
});

export const storyReactSchema = z.object({
  emoji: z.string().trim().max(16).default(""),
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
    "RESTRICT_POSTING",
    "RESTRICT_REELS",
    "RESTRICT_STORIES",
    "RESTRICT_COMMENTS",
    "RESTRICT_MESSAGING",
    "RESTRICT_GROUP_CREATION",
    "RESTORE_GROUP",
    "START_REVIEW",
    "ESCALATE_REPORT",
  ]),
  reason: z.string().trim().min(3).max(500),
  durationDays: z.number().int().min(1).max(365).optional(),
});

export const platformConfigUpdateSchema = z.object({
  creatorHubEnabled: z.boolean().optional(),
  defaultAccountPrivacy: z.enum(["PRIVATE", "COMMUNITY"]).optional(),
  allowPublicAccounts: z.boolean().optional(),
  defaultPostAudience: socialAudienceSchema.optional(),
  defaultReelAudience: socialAudienceSchema.optional(),
  defaultStoryAudience: socialAudienceSchema.optional(),
  allowDirectMessaging: z.boolean().optional(),
  allowGroupMessaging: z.boolean().optional(),
  allowComments: z.boolean().optional(),
  allowReactions: z.boolean().optional(),
  allowStoryReplies: z.boolean().optional(),
  allowStoryReactions: z.boolean().optional(),
  allowHashtags: z.boolean().optional(),
  allowMentions: z.boolean().optional(),
  allowContentSharing: z.boolean().optional(),
  allowCommunityCreation: z.boolean().optional(),
  allowMemberDiscovery: z.boolean().optional(),
  restrictedHashtags: z.array(z.string().trim().max(50)).max(100).optional(),
  maxImageSizeMb: z.number().int().min(1).max(50).optional(),
  maxVideoSizeMb: z.number().int().min(5).max(250).optional(),
  maxReelDurationSec: z.number().int().min(15).max(300).optional(),
  maxStoryVideoDurationSec: z.number().int().min(10).max(120).optional(),
  guidelinesText: z.string().trim().min(10).max(5000).optional(),
  guidelinesStatus: z.enum(["DRAFT", "PUBLISHED"]).optional(),
});

export const creatorHubAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(120),
  message: z.string().trim().min(5).max(1500),
  audience: z.enum(["ALL_MEMBERS", "CREATORS", "GROUP_OWNERS"]).default("ALL_MEMBERS"),
  publishNow: z.boolean().default(true),
});
