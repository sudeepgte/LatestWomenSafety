import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import type { SocialAudience, SocialContentStatus } from "@prisma/client";

function slugifyUsername(name: string, fallbackId: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, "")
    .slice(0, 18);
  const suffix = fallbackId.slice(-5).toLowerCase();
  return base.length >= 3 ? `${base}_${suffix}` : `member_${suffix}`;
}

export async function getCreatorHubPlatformConfig() {
  return prisma.creatorHubPlatformConfig.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });
}

export async function ensureSocialProfile(userId: string) {
  const existing = await prisma.socialProfile.findUnique({
    where: { userId },
  });
  const settings = await prisma.socialPrivacySettings.findUnique({
    where: { userId },
  });
  if (existing && settings) return { profile: existing, settings };

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, memberProfile: { select: { bio: true } } },
  });
  if (!user) throw new AppError("Member account not found.", 404, "NOT_FOUND");

  let profile = existing;
  if (!profile) {
    let candidate = slugifyUsername(user.name, user.id);
    const taken = await prisma.socialProfile.findUnique({ where: { username: candidate }, select: { id: true } });
    if (taken) {
      candidate = `${candidate.slice(0, 22)}${Math.floor(100 + Math.random() * 899)}`;
    }
    try {
      profile = await prisma.socialProfile.upsert({
        where: { userId: user.id },
        update: {},
        create: {
          userId: user.id,
          username: candidate,
          displayName: user.name,
          bio: user.memberProfile?.bio || null,
          interestsJson: ["Women Empowerment", "Community Support"],
          isPrivate: true,
        },
      });
    } catch {
      profile = await prisma.socialProfile.findUnique({ where: { userId: user.id } });
    }
  }
  if (!profile) throw new AppError("Could not initialize social profile.", 500, "PROFILE_INIT_FAILED");

  let ensuredSettings = settings;
  if (!ensuredSettings) {
    try {
      const cfg = await getCreatorHubPlatformConfig();
      ensuredSettings = await prisma.socialPrivacySettings.upsert({
        where: { userId: user.id },
        update: {},
        create: {
          userId: user.id,
          accountPrivacy: cfg.defaultAccountPrivacy === "COMMUNITY" ? "COMMUNITY" : "PRIVATE",
          defaultPostAudience: cfg.defaultPostAudience,
          defaultReelAudience: cfg.defaultReelAudience,
          defaultStoryAudience: cfg.defaultStoryAudience,
        },
      });
    } catch {
      ensuredSettings = await prisma.socialPrivacySettings.findUnique({ where: { userId: user.id } });
    }
  }
  if (!ensuredSettings) throw new AppError("Could not initialize privacy settings.", 500, "SETTINGS_INIT_FAILED");

  return { profile, settings: ensuredSettings };
}

export type CreatorCapability = "POST" | "REEL" | "STORY" | "COMMENT" | "MESSAGE" | "GROUP";

export async function assertCreatorNotRestricted(userId: string, capability?: CreatorCapability) {
  const [cfg, { profile }] = await Promise.all([
    getCreatorHubPlatformConfig(),
    ensureSocialProfile(userId),
  ]);

  if (!cfg.creatorHubEnabled) {
    throw new AppError("Creator Hub is temporarily disabled by platform administration.", 403, "FEATURE_DISABLED");
  }
  if (capability === "REEL" && profile.restrictReels) {
    throw new AppError("Reel publishing is currently restricted on your account.", 403, "CAPABILITY_RESTRICTED");
  }
  if (capability === "POST" && profile.restrictPosting) {
    throw new AppError("Post publishing is currently restricted on your account.", 403, "CAPABILITY_RESTRICTED");
  }
  if (capability === "STORY" && (!cfg.allowStoryReplies || profile.restrictStories)) {
    if (profile.restrictStories) {
      throw new AppError("Story publishing is currently restricted on your account.", 403, "CAPABILITY_RESTRICTED");
    }
  }
  if (capability === "COMMENT" && (!cfg.allowComments || profile.restrictComments)) {
    throw new AppError(
      !cfg.allowComments
        ? "Comments are currently disabled across Creator Hub."
        : "Commenting is currently restricted on your account.",
      403,
      "CAPABILITY_RESTRICTED",
    );
  }
  if (capability === "MESSAGE" && (!cfg.allowDirectMessaging || profile.restrictMessaging)) {
    throw new AppError(
      !cfg.allowDirectMessaging
        ? "Direct messaging is currently disabled across Creator Hub."
        : "Direct messaging is currently restricted on your account.",
      403,
      "CAPABILITY_RESTRICTED",
    );
  }
  if (capability === "GROUP" && (!cfg.allowCommunityCreation || profile.restrictGroupCreation)) {
    throw new AppError(
      !cfg.allowCommunityCreation
        ? "Community creation is currently disabled across Creator Hub."
        : "Community creation is currently restricted on your account.",
      403,
      "CAPABILITY_RESTRICTED",
    );
  }

  if (profile.creatorRestricted) {
    if (profile.restrictedUntil && profile.restrictedUntil <= new Date()) {
      await prisma.socialProfile.update({
        where: { userId },
        data: { creatorRestricted: false, restrictedReason: null, restrictedUntil: null },
      });
      return;
    }
    throw new AppError(
      profile.restrictedReason
        ? `Creator Hub access is restricted: ${profile.restrictedReason}`
        : "Your Creator Hub social activity is currently restricted.",
      403,
      "CREATOR_RESTRICTED",
    );
  }
}

export async function isBlockedBetween(userA: string, userB: string): Promise<boolean> {
  if (userA === userB) return false;
  const block = await prisma.memberBlock.findFirst({
    where: {
      OR: [
        { blockerId: userA, blockedId: userB },
        { blockerId: userB, blockedId: userA },
      ],
    },
    select: { blockerId: true },
  });
  return Boolean(block);
}

export async function isFollowing(followerId: string, followingId: string): Promise<boolean> {
  const rel = await prisma.followRelationship.findUnique({
    where: { followerId_followingId: { followerId, followingId } },
    select: { id: true },
  });
  return Boolean(rel);
}

export async function isMutualFollowing(userA: string, userB: string): Promise<boolean> {
  if (userA === userB) return false;
  const count = await prisma.followRelationship.count({
    where: {
      OR: [
        { followerId: userA, followingId: userB },
        { followerId: userB, followingId: userA },
      ],
    },
  });
  return count === 2;
}

export async function getSocialGraphContext(viewerId: string) {
  const [blocks, mutes, following, memberships, hiddenPosts] = await Promise.all([
    prisma.memberBlock.findMany({
      where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] },
      select: { blockerId: true, blockedId: true },
    }),
    prisma.memberMute.findMany({
      where: { muterId: viewerId },
      select: { mutedId: true },
    }),
    prisma.followRelationship.findMany({
      where: { followerId: viewerId },
      select: { followingId: true },
    }),
    prisma.groupMembership.findMany({
      where: { userId: viewerId },
      select: { groupId: true },
    }),
    prisma.socialHiddenPost.findMany({
      where: { userId: viewerId },
      select: { postId: true },
    }),
  ]);

  const blockedIds = new Set<string>();
  for (const b of blocks) {
    blockedIds.add(b.blockerId === viewerId ? b.blockedId : b.blockerId);
  }
  const mutedIds = new Set<string>(mutes.map((m) => m.mutedId));
  const followingIds = new Set<string>(following.map((f) => f.followingId));
  const groupIds = new Set<string>(memberships.map((m) => m.groupId));
  const hiddenPostIds = new Set<string>(hiddenPosts.map((h) => h.postId));

  return { blockedIds, mutedIds, followingIds, groupIds, hiddenPostIds };
}

export async function canViewPost(
  viewerId: string,
  post: {
    id: string;
    authorId: string;
    audience: SocialAudience;
    status: SocialContentStatus;
    groupId: string | null;
  },
): Promise<boolean> {
  if (post.status === "REMOVED") return false;
  if (post.authorId === viewerId) return true;
  if (post.status !== "PUBLISHED") return false;
  if (await isBlockedBetween(viewerId, post.authorId)) return false;

  if (post.audience === "ONLY_ME") return false;

  if (post.audience === "GROUP") {
    if (!post.groupId) return false;
    const [group, membership] = await Promise.all([
      prisma.communityGroup.findUnique({ where: { id: post.groupId }, select: { status: true } }),
      prisma.groupMembership.findUnique({
        where: { groupId_userId: { groupId: post.groupId, userId: viewerId } },
        select: { id: true },
      }),
    ]);
    return Boolean(group?.status === "ACTIVE" && membership);
  }

  if (post.audience === "FOLLOWERS") {
    return isFollowing(viewerId, post.authorId);
  }

  // COMMUNITY audience still respects private account setting
  const [authorProfile, authorSettings] = await Promise.all([
    prisma.socialProfile.findUnique({ where: { userId: post.authorId }, select: { isPrivate: true } }),
    prisma.socialPrivacySettings.findUnique({
      where: { userId: post.authorId },
      select: { accountPrivacy: true },
    }),
  ]);
  const isPrivateAccount = authorSettings?.accountPrivacy === "PRIVATE" || authorProfile?.isPrivate === true;
  if (isPrivateAccount) {
    return isFollowing(viewerId, post.authorId);
  }

  return true;
}

export async function canViewStory(
  viewerId: string,
  story: {
    id: string;
    authorId: string;
    audience: SocialAudience;
    status: SocialContentStatus;
    expiresAt: Date;
  },
): Promise<boolean> {
  if (story.status !== "PUBLISHED") return false;
  if (story.expiresAt <= new Date()) return false;
  if (story.authorId === viewerId) return true;
  if (await isBlockedBetween(viewerId, story.authorId)) return false;
  if (story.audience === "ONLY_ME") return false;
  if (story.audience === "FOLLOWERS") return isFollowing(viewerId, story.authorId);

  const authorSettings = await prisma.socialPrivacySettings.findUnique({
    where: { userId: story.authorId },
    select: { accountPrivacy: true },
  });
  if (authorSettings?.accountPrivacy === "PRIVATE") {
    return isFollowing(viewerId, story.authorId);
  }
  return true;
}

export async function canViewMediaFile(viewerId: string, fileId: string, isAdminUser = false): Promise<boolean> {
  if (isAdminUser) return true;

  const file = await prisma.uploadedFile.findUnique({
    where: { id: fileId },
    select: { id: true, ownerId: true, visibility: true, purpose: true },
  });
  if (!file) return false;
  if (file.ownerId === viewerId || file.visibility === "PUBLIC") return true;

  // Current member profile photographs are shared with Creator Hub.
  const avatarOwner = await prisma.memberProfile.findFirst({
    where: { avatarKey: fileId },
    select: { userId: true },
  });
  if (avatarOwner) {
    return !(await isBlockedBetween(viewerId, avatarOwner.userId));
  }

  // Check if it's a social profile cover
  const profileCover = await prisma.socialProfile.findFirst({
    where: { coverFileId: fileId },
    select: { userId: true },
  });
  if (profileCover) {
    return !(await isBlockedBetween(viewerId, profileCover.userId));
  }

  // Check if it's a community group avatar/cover
  const groupMedia = await prisma.communityGroup.findFirst({
    where: { OR: [{ avatarFileId: fileId }, { coverFileId: fileId }], status: "ACTIVE" },
    select: { id: true, privacy: true },
  });
  if (groupMedia) {
    if (groupMedia.privacy === "COMMUNITY") return true;
    const mem = await prisma.groupMembership.findUnique({
      where: { groupId_userId: { groupId: groupMedia.id, userId: viewerId } },
      select: { id: true },
    });
    return Boolean(mem);
  }

  // Check post/reel media
  const postMedia = await prisma.socialPostMedia.findFirst({
    where: { OR: [{ fileId }, { thumbnailFileId: fileId }] },
    include: {
      post: { select: { id: true, authorId: true, audience: true, status: true, groupId: true } },
    },
  });
  if (postMedia) {
    return canViewPost(viewerId, postMedia.post);
  }

  // Check story media
  const story = await prisma.socialStory.findFirst({
    where: { mediaFileId: fileId },
    select: { id: true, authorId: true, audience: true, status: true, expiresAt: true },
  });
  if (story) {
    return canViewStory(viewerId, story);
  }

  // Check chat attachment in a CREATOR_HUB conversation where viewer is participant
  const convParticipant = await prisma.conversationParticipant.findFirst({
    where: {
      userId: viewerId,
      blocked: false,
      conversation: {
        module: "CREATOR_HUB",
        messages: {
          some: { body: { contains: fileId } },
        },
      },
    },
    select: { conversationId: true },
  });
  return Boolean(convParticipant);
}

/**
 * Filter candidate @usernames according to block status and target member's allowMentions setting.
 */
export async function filterAllowedMentions(
  actorId: string,
  candidateUsernames: string[],
): Promise<Array<{ userId: string; username: string }>> {
  const normalized = Array.from(
    new Set(candidateUsernames.map((u) => u.replace(/^@/, "").trim().toLowerCase()).filter(Boolean)),
  ).slice(0, 20);
  if (normalized.length === 0) return [];

  const profiles = await prisma.socialProfile.findMany({
    where: {
      username: { in: normalized },
      user: { status: "ACTIVE", role: "MEMBER" },
    },
    select: {
      userId: true,
      username: true,
      user: {
        select: {
          socialPrivacySettings: { select: { allowMentions: true } },
        },
      },
    },
  });

  const allowed: Array<{ userId: string; username: string }> = [];
  for (const mp of profiles) {
    if (mp.userId === actorId) {
      allowed.push({ userId: mp.userId, username: mp.username });
      continue;
    }
    if (await isBlockedBetween(actorId, mp.userId)) continue;
    const rule = mp.user.socialPrivacySettings?.allowMentions ?? "FOLLOWERS";
    if (rule === "NONE") continue;
    if (rule === "FOLLOWERS") {
      const [aFollowsB, bFollowsA] = await Promise.all([
        isFollowing(actorId, mp.userId),
        isFollowing(mp.userId, actorId),
      ]);
      if (!aFollowsB && !bFollowsA) continue;
    }
    allowed.push({ userId: mp.userId, username: mp.username });
  }
  return allowed;
}

/**
 * Enforce story reply / reaction privacy settings.
 */
export async function canInteractWithStory(
  viewerId: string,
  storyAuthorId: string,
  kind: "REPLY" | "REACTION",
): Promise<boolean> {
  if (viewerId === storyAuthorId) return true;
  if (await isBlockedBetween(viewerId, storyAuthorId)) return false;
  const authorSettings = await prisma.socialPrivacySettings.findUnique({
    where: { userId: storyAuthorId },
    select: { allowStoryReplies: true, allowStoryReactions: true },
  });
  const rule =
    kind === "REPLY"
      ? (authorSettings?.allowStoryReplies ?? "FOLLOWERS")
      : (authorSettings?.allowStoryReactions ?? "FOLLOWERS");
  if (rule === "NONE") return false;
  if (rule === "FOLLOWERS") return isFollowing(viewerId, storyAuthorId);
  return true;
}
