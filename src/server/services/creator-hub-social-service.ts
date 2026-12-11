import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { notify } from "@/server/services/notification-service";
import {
  assertCreatorNotRestricted,
  canInteractWithStory,
  canViewPost,
  canViewStory,
  ensureSocialProfile,
  filterAllowedMentions,
  getSocialGraphContext,
  isBlockedBetween,
  isFollowing,
} from "@/server/services/creator-hub-authz";
import type { Prisma, SocialAudience } from "@prisma/client";

export async function getProfileByUsername(viewerId: string, usernameOrMe: string) {
  const { profile: viewerProfile } = await ensureSocialProfile(viewerId);

  const targetProfile =
    usernameOrMe === "me"
      ? viewerProfile
      : await prisma.socialProfile.findUnique({ where: { username: usernameOrMe.toLowerCase() } });

  if (!targetProfile) {
    throw new AppError("Member profile not found.", 404, "NOT_FOUND");
  }

  const targetUserId = targetProfile.userId;
  const isOwner = targetUserId === viewerId;

  if (!isOwner && (await isBlockedBetween(viewerId, targetUserId))) {
    throw new AppError("Profile unavailable.", 404, "NOT_FOUND");
  }

  const [userRow, settings, followersCount, followingCount, relOut, relIn, reqOut, muteRow] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, name: true, memberProfile: { select: { avatarKey: true } } },
      }),
      prisma.socialPrivacySettings.findUnique({ where: { userId: targetUserId } }),
      prisma.followRelationship.count({ where: { followingId: targetUserId } }),
      prisma.followRelationship.count({ where: { followerId: targetUserId } }),
      isOwner
        ? Promise.resolve(null)
        : prisma.followRelationship.findUnique({
            where: { followerId_followingId: { followerId: viewerId, followingId: targetUserId } },
          }),
      isOwner
        ? Promise.resolve(null)
        : prisma.followRelationship.findUnique({
            where: { followerId_followingId: { followerId: targetUserId, followingId: viewerId } },
          }),
      isOwner
        ? Promise.resolve(null)
        : prisma.followRequest.findUnique({
            where: { requesterId_targetId: { requesterId: viewerId, targetId: targetUserId } },
          }),
      isOwner
        ? Promise.resolve(null)
        : prisma.memberMute.findUnique({
            where: { muterId_mutedId: { muterId: viewerId, mutedId: targetUserId } },
            select: { mutedId: true },
          }),
    ]);

  const isFollowingTarget = Boolean(relOut);
  const isFollowedByTarget = Boolean(relIn);
  const hasPendingRequest = reqOut?.status === "PENDING";
  const isPrivateAccount = settings?.accountPrivacy === "PRIVATE" || targetProfile.isPrivate;
  const canViewContent = isOwner || !isPrivateAccount || isFollowingTarget;
  const statAudiences: SocialAudience[] = isOwner
    ? ["COMMUNITY", "FOLLOWERS", "ONLY_ME", "GROUP"]
    : isFollowingTarget || isPrivateAccount
      ? ["COMMUNITY", "FOLLOWERS"]
      : ["COMMUNITY"];
  const [postCount, reelCount, activeStoryCount] = await Promise.all([
    prisma.socialPost.count({
      where: { authorId: targetUserId, status: "PUBLISHED", kind: { not: "REEL" }, audience: { in: statAudiences } },
    }),
    prisma.socialPost.count({
      where: { authorId: targetUserId, status: "PUBLISHED", kind: "REEL", audience: { in: statAudiences } },
    }),
    canViewContent
      ? prisma.socialStory.count({
          where: {
            authorId: targetUserId,
            status: "PUBLISHED",
            expiresAt: { gt: new Date() },
            audience: { in: statAudiences },
          },
        })
      : Promise.resolve(0),
  ]);

  let followState: "SELF" | "FOLLOWING" | "REQUESTED" | "FOLLOW_BACK" | "FOLLOW" = "FOLLOW";
  if (isOwner) followState = "SELF";
  else if (isFollowingTarget) followState = "FOLLOWING";
  else if (hasPendingRequest) followState = "REQUESTED";
  else if (isFollowedByTarget) followState = "FOLLOW_BACK";

  let posts: Array<Record<string, unknown>> = [];
  let reels: Array<Record<string, unknown>> = [];

  if (canViewContent) {
    const graph = await getSocialGraphContext(viewerId);
    const visibleAudiences: SocialAudience[] = isOwner
      ? ["COMMUNITY", "FOLLOWERS", "ONLY_ME", "GROUP"]
      : isFollowingTarget
        ? ["COMMUNITY", "FOLLOWERS"]
        : ["COMMUNITY"];

    const rawPosts = await prisma.socialPost.findMany({
      where: {
        authorId: targetUserId,
        status: "PUBLISHED",
        audience: { in: visibleAudiences },
      },
      include: {
        media: { orderBy: { sortOrder: "asc" } },
        group: { select: { id: true, name: true, slug: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
    });

    const postIds = rawPosts.map((p) => p.id);
    const [likes, saves] = await Promise.all([
      prisma.socialLike.findMany({ where: { userId: viewerId, postId: { in: postIds } }, select: { postId: true } }),
      prisma.savedContent.findMany({ where: { userId: viewerId, postId: { in: postIds } }, select: { postId: true } }),
    ]);
    const likedSet = new Set(likes.map((l) => l.postId));
    const savedSet = new Set(saves.map((s) => s.postId));

    const mapItem = (p: (typeof rawPosts)[number]) => ({
      id: p.id,
      kind: p.kind,
      caption: p.caption,
      category: p.category,
      hashtags: p.hashtags,
      mentions: p.mentions,
      audience: p.audience,
      status: p.status,
      commentsDisabled: p.commentsDisabled,
      likeCount: p.likeCount,
      commentCount: p.commentCount,
      shareCount: p.shareCount,
      saveCount: p.saveCount,
      viewCount: p.viewCount,
      createdAt: p.createdAt.toISOString(),
      group: p.group,
      author: {
        id: targetUserId,
        displayName: targetProfile.displayName,
        username: targetProfile.username,
        avatarUrl: userRow?.memberProfile?.avatarKey
          ? `/api/creator-hub/media/${userRow.memberProfile.avatarKey}`
          : null,
        isPrivate: isPrivateAccount,
      },
      media: p.media.map((m) => ({
        id: m.id,
        fileId: m.fileId,
        url: `/api/creator-hub/media/${m.fileId}`,
        mediaType: m.mediaType,
        thumbnailUrl: m.thumbnailFileId ? `/api/creator-hub/media/${m.thumbnailFileId}` : null,
      })),
      viewerState: {
        isOwner,
        isLiked: likedSet.has(p.id),
        isSaved: savedSet.has(p.id),
        isFollowingAuthor: graph.followingIds.has(targetUserId),
      },
    });

    const mapped = rawPosts.map(mapItem);
    posts = mapped.filter((p) => p.kind !== "REEL");
    reels = mapped.filter((p) => p.kind === "REEL");
  }

  return {
    profile: {
      userId: targetUserId,
      username: targetProfile.username,
      displayName: targetProfile.displayName,
      bio: targetProfile.bio,
      interests: Array.isArray(targetProfile.interestsJson)
        ? targetProfile.interestsJson.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        : [],
      avatarUrl: userRow?.memberProfile?.avatarKey
        ? `/api/creator-hub/media/${userRow.memberProfile.avatarKey}`
        : null,
      coverUrl: targetProfile.coverFileId ? `/api/creator-hub/media/${targetProfile.coverFileId}` : null,
      isPrivate: isPrivateAccount,
      followersCount,
      followingCount,
      postCount,
      reelCount,
      hasActiveStory: activeStoryCount > 0,
      isMuted: Boolean(muteRow),
      isOwner,
      followState,
      canViewContent,
      canMessage:
        !isOwner &&
        ((isFollowingTarget && isFollowedByTarget) ||
          settings?.allowMessageRequests === "COMMUNITY" ||
          (settings?.allowMessageRequests === "FOLLOWERS" && isFollowingTarget)),
    },
    posts,
    reels,
  };
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function rewriteHandleText(text: string, from: string, to: string) {
  const re = new RegExp(`(^|[^A-Za-z0-9_.-])@${escapeRegExp(from)}(?![A-Za-z0-9_.-])`, "gi");
  return text.replace(re, `$1@${to}`);
}

function rewriteMentionList(list: string[], from: string, to: string) {
  return list.map((item) => (item.replace(/^@/, "").toLowerCase() === from ? to : item));
}

async function rewriteHandleReferences(from: string, to: string) {
  if (!from || from === to) return;
  const mentionWhere = { mentions: { has: from } };
  const handle = `@${from}`;

  const [posts, comments, stories] = await Promise.all([
    prisma.socialPost.findMany({
      where: { OR: [mentionWhere, { caption: { contains: handle, mode: "insensitive" } }] },
      select: { id: true, mentions: true, caption: true },
      take: 400,
    }),
    prisma.socialComment.findMany({
      where: { OR: [mentionWhere, { body: { contains: handle, mode: "insensitive" } }] },
      select: { id: true, mentions: true, body: true },
      take: 400,
    }),
    prisma.socialStory.findMany({
      where: {
        OR: [
          mentionWhere,
          { caption: { contains: handle, mode: "insensitive" } },
          { textContent: { contains: handle, mode: "insensitive" } },
        ],
      },
      select: { id: true, mentions: true, caption: true, textContent: true },
      take: 200,
    }),
  ]);

  if (posts.length + comments.length + stories.length === 0) return;
  await prisma.$transaction(async (tx) => {
    for (const post of posts) {
      await tx.socialPost.update({
        where: { id: post.id },
        data: {
          mentions: rewriteMentionList(post.mentions, from, to),
          caption: rewriteHandleText(post.caption, from, to),
        },
      });
    }
    for (const comment of comments) {
      await tx.socialComment.update({
        where: { id: comment.id },
        data: {
          mentions: rewriteMentionList(comment.mentions, from, to),
          body: rewriteHandleText(comment.body, from, to),
        },
      });
    }
    for (const story of stories) {
      await tx.socialStory.update({
        where: { id: story.id },
        data: {
          mentions: rewriteMentionList(story.mentions, from, to),
          ...(story.caption ? { caption: rewriteHandleText(story.caption, from, to) } : {}),
          ...(story.textContent ? { textContent: rewriteHandleText(story.textContent, from, to) } : {}),
        },
      });
    }
  });
}

function uniqueInterests(interests: string[] | undefined) {
  if (!interests) return undefined;
  const seen = new Set<string>();
  const next: string[] = [];
  for (const raw of interests) {
    const value = raw.trim();
    const key = value.toLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    next.push(value);
    if (next.length >= 12) break;
  }
  return next;
}

export async function checkUsernameAvailability(userId: string, username: string) {
  const normalized = username.trim().toLowerCase();
  const taken = await prisma.socialProfile.findFirst({
    where: { username: normalized, userId: { not: userId } },
    select: { id: true },
  });
  return { available: !taken, username: normalized };
}

export async function updateMyProfile(
  userId: string,
  input: {
    username: string;
    displayName: string;
    bio?: string | null;
    coverFileId?: string | null;
    avatarFileId?: string | null;
    interests?: string[];
  },
) {
  const { profile: current } = await ensureSocialProfile(userId);
  const normalizedUsername = input.username.toLowerCase();
  const taken = await prisma.socialProfile.findFirst({
    where: { username: normalizedUsername, userId: { not: userId } },
    select: { id: true },
  });
  if (taken) {
    throw new AppError("This username is already taken.", 409, "USERNAME_TAKEN");
  }

  if (input.coverFileId) {
    const file = await prisma.uploadedFile.findUnique({
      where: { id: input.coverFileId },
      select: { ownerId: true },
    });
    if (!file || file.ownerId !== userId) {
      throw new AppError("Invalid cover image.", 403, "FORBIDDEN");
    }
  }

  if (input.avatarFileId) {
    const file = await prisma.uploadedFile.findUnique({
      where: { id: input.avatarFileId },
      select: { ownerId: true, mimeType: true, purpose: true },
    });
    if (!file || file.ownerId !== userId) {
      throw new AppError("Invalid profile photo.", 403, "FORBIDDEN");
    }
    if (!file.mimeType.startsWith("image/")) {
      throw new AppError("Profile photo must be an image.", 400, "INVALID_FILE");
    }
    if (file.purpose !== "avatar" && file.purpose !== "creator_hub_avatar") {
      throw new AppError("Invalid profile photo.", 400, "INVALID_FILE");
    }
    await prisma.uploadedFile.update({
      where: { id: input.avatarFileId },
      data: { visibility: "PUBLIC" },
    });
    await prisma.memberProfile.upsert({
      where: { userId },
      update: { avatarKey: input.avatarFileId },
      create: { userId, avatarKey: input.avatarFileId },
    });
  } else if (input.avatarFileId === null) {
    await prisma.memberProfile.updateMany({
      where: { userId },
      data: { avatarKey: null },
    });
  }

  if (current.username !== normalizedUsername) {
    await rewriteHandleReferences(current.username, normalizedUsername);
  }

  const interests = uniqueInterests(input.interests);
  const updated = await prisma.socialProfile.update({
    where: { userId },
    data: {
      username: normalizedUsername,
      displayName: input.displayName,
      bio: input.bio ?? null,
      ...(input.coverFileId !== undefined ? { coverFileId: input.coverFileId } : {}),
      ...(interests !== undefined ? { interestsJson: interests } : {}),
    },
  });
  const member = await prisma.memberProfile.findUnique({
    where: { userId },
    select: { avatarKey: true },
  });
  return {
    ...updated,
    avatarUrl: member?.avatarKey ? `/api/creator-hub/media/${member.avatarKey}` : null,
  };
}

export async function getPrivacySettings(userId: string) {
  const { settings } = await ensureSocialProfile(userId);
  return settings;
}

export async function updatePrivacySettings(
  userId: string,
  input: {
    accountPrivacy: "PRIVATE" | "COMMUNITY";
    defaultPostAudience: SocialAudience;
    defaultReelAudience: SocialAudience;
    defaultStoryAudience: SocialAudience;
    allowMessageRequests: "MUTUALS" | "FOLLOWERS" | "COMMUNITY" | "NONE";
    allowComments: "EVERYONE" | "FOLLOWERS" | "NONE";
    allowGroupInvites: "FOLLOWERS" | "COMMUNITY" | "NONE";
    allowMentions: "FOLLOWERS" | "COMMUNITY" | "NONE";
    allowStoryReplies?: "FOLLOWERS" | "COMMUNITY" | "NONE";
    allowStoryReactions?: "FOLLOWERS" | "COMMUNITY" | "NONE";
    allowCalls?: "MUTUALS" | "FOLLOWERS" | "COMMUNITY" | "NONE";
    showActivityStatus?: boolean;
    showReadReceipts?: boolean;
  },
) {
  await ensureSocialProfile(userId);
  const [settings] = await prisma.$transaction([
    prisma.socialPrivacySettings.update({
      where: { userId },
      data: input,
    }),
    prisma.socialProfile.update({
      where: { userId },
      data: { isPrivate: input.accountPrivacy === "PRIVATE" },
    }),
  ]);
  return settings;
}

// ============================================================================
// FOLLOW & FOLLOW REQUESTS
// ============================================================================

export async function sendFollowRequest(requesterId: string, targetId: string) {
  await assertCreatorNotRestricted(requesterId);
  if (requesterId === targetId) {
    throw new AppError("You cannot follow yourself.", 400, "SELF_FOLLOW");
  }
  if (await isBlockedBetween(requesterId, targetId)) {
    throw new AppError("You cannot follow this member.", 403, "BLOCKED");
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: targetId },
    select: { id: true, role: true, status: true },
  });
  if (!targetUser || targetUser.role !== "MEMBER" || targetUser.status !== "ACTIVE") {
    throw new AppError("Member not found.", 404, "NOT_FOUND");
  }

  const already = await prisma.followRelationship.findUnique({
    where: { followerId_followingId: { followerId: requesterId, followingId: targetId } },
  });
  if (already) {
    return { status: "FOLLOWING" as const };
  }

  const existingReq = await prisma.followRequest.findUnique({
    where: { requesterId_targetId: { requesterId, targetId } },
  });
  if (existingReq?.status === "PENDING") {
    return { status: "REQUESTED" as const, requestId: existingReq.id };
  }

  const reqRow = await prisma.followRequest.upsert({
    where: { requesterId_targetId: { requesterId, targetId } },
    update: { status: "PENDING" },
    create: { requesterId, targetId, status: "PENDING" },
  });

  const { profile } = await ensureSocialProfile(requesterId);
  await notify({
    userId: targetId,
    type: "GENERAL",
    title: "New follow request",
    body: `${profile.displayName} (@${profile.username}) requested to follow you.`,
    href: "/dashboard/creator-hub/requests",
    email: false,
  });

  return { status: "REQUESTED" as const, requestId: reqRow.id };
}

export async function cancelFollowRequest(requesterId: string, targetId: string) {
  const existing = await prisma.followRequest.findUnique({
    where: { requesterId_targetId: { requesterId, targetId } },
  });
  if (!existing || existing.status !== "PENDING") {
    throw new AppError("No pending follow request found.", 404, "NOT_FOUND");
  }
  await prisma.followRequest.update({
    where: { id: existing.id },
    data: { status: "CANCELLED" },
  });
  return { status: "FOLLOW" as const };
}

export async function respondFollowRequest(targetId: string, requestId: string, decision: "ACCEPT" | "REJECT") {
  const reqRow = await prisma.followRequest.findUnique({ where: { id: requestId } });
  if (!reqRow || reqRow.targetId !== targetId) {
    throw new AppError("Follow request not found.", 404, "NOT_FOUND");
  }
  if (reqRow.status !== "PENDING") {
    throw new AppError("Follow request has already been processed.", 409, "ALREADY_PROCESSED");
  }

  if (decision === "REJECT") {
    await prisma.followRequest.update({ where: { id: requestId }, data: { status: "REJECTED" } });
    return { status: "REJECTED" as const };
  }

  if (await isBlockedBetween(reqRow.requesterId, targetId)) {
    throw new AppError("Cannot accept follow request due to a block.", 403, "BLOCKED");
  }

  await prisma.$transaction([
    prisma.followRequest.update({ where: { id: requestId }, data: { status: "ACCEPTED" } }),
    prisma.followRelationship.upsert({
      where: { followerId_followingId: { followerId: reqRow.requesterId, followingId: targetId } },
      update: {},
      create: { followerId: reqRow.requesterId, followingId: targetId },
    }),
  ]);

  const { profile: targetProfile } = await ensureSocialProfile(targetId);
  await notify({
    userId: reqRow.requesterId,
    type: "GENERAL",
    title: "Follow request accepted",
    body: `${targetProfile.displayName} (@${targetProfile.username}) accepted your follow request.`,
    href: `/dashboard/creator-hub/profile/${targetProfile.username}`,
    email: false,
  });

  return { status: "ACCEPTED" as const };
}

export async function unfollowUser(followerId: string, targetId: string) {
  await prisma.followRelationship.deleteMany({
    where: { followerId, followingId: targetId },
  });
  return { status: "FOLLOW" as const };
}

export async function removeFollower(userId: string, followerId: string) {
  await prisma.followRelationship.deleteMany({
    where: { followerId, followingId: userId },
  });
  return { removed: true };
}

export async function listFollowRequests(userId: string) {
  await ensureSocialProfile(userId);
  const [incoming, outgoing] = await Promise.all([
    prisma.followRequest.findMany({
      where: { targetId: userId, status: "PENDING" },
      include: {
        requester: {
          select: {
            id: true,
            name: true,
            memberProfile: { select: { avatarKey: true } },
            socialProfile: { select: { username: true, displayName: true, bio: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.followRequest.findMany({
      where: { requesterId: userId, status: "PENDING" },
      include: {
        target: {
          select: {
            id: true,
            name: true,
            memberProfile: { select: { avatarKey: true } },
            socialProfile: { select: { username: true, displayName: true, bio: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return {
    incoming: incoming.map((r) => ({
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      user: {
        id: r.requester.id,
        displayName: r.requester.socialProfile?.displayName || r.requester.name,
        username: r.requester.socialProfile?.username || `member_${r.requester.id.slice(-5)}`,
        bio: r.requester.socialProfile?.bio || null,
        avatarUrl: r.requester.memberProfile?.avatarKey
          ? `/api/creator-hub/media/${r.requester.memberProfile.avatarKey}`
          : null,
      },
    })),
    outgoing: outgoing.map((r) => ({
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      user: {
        id: r.target.id,
        displayName: r.target.socialProfile?.displayName || r.target.name,
        username: r.target.socialProfile?.username || `member_${r.target.id.slice(-5)}`,
        bio: r.target.socialProfile?.bio || null,
        avatarUrl: r.target.memberProfile?.avatarKey
          ? `/api/creator-hub/media/${r.target.memberProfile.avatarKey}`
          : null,
      },
    })),
  };
}

export async function listFollowersAndFollowing(viewerId: string, targetUserId: string) {
  if (viewerId !== targetUserId) {
    if (await isBlockedBetween(viewerId, targetUserId)) {
      throw new AppError("Profile unavailable.", 404, "NOT_FOUND");
    }
    const settings = await prisma.socialPrivacySettings.findUnique({ where: { userId: targetUserId } });
    if (settings?.accountPrivacy === "PRIVATE" && !(await isFollowing(viewerId, targetUserId))) {
      throw new AppError("Only approved followers can view this list.", 403, "FORBIDDEN");
    }
  }

  const [followers, following, viewerFollowing, viewerPending] = await Promise.all([
    prisma.followRelationship.findMany({
      where: { followingId: targetUserId },
      include: {
        follower: {
          select: {
            id: true,
            name: true,
            memberProfile: { select: { avatarKey: true } },
            socialProfile: { select: { username: true, displayName: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.followRelationship.findMany({
      where: { followerId: targetUserId },
      include: {
        following: {
          select: {
            id: true,
            name: true,
            memberProfile: { select: { avatarKey: true } },
            socialProfile: { select: { username: true, displayName: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.followRelationship.findMany({
      where: { followerId: viewerId },
      select: { followingId: true },
    }),
    prisma.followRequest.findMany({
      where: { requesterId: viewerId, status: "PENDING" },
      select: { targetId: true },
    }),
  ]);

  const viewerFollowingSet = new Set(viewerFollowing.map((r) => r.followingId));
  const viewerPendingSet = new Set(viewerPending.map((r) => r.targetId));
  const resolveState = (id: string) =>
    id === viewerId
      ? ("SELF" as const)
      : viewerFollowingSet.has(id)
        ? ("FOLLOWING" as const)
        : viewerPendingSet.has(id)
          ? ("REQUESTED" as const)
          : ("FOLLOW" as const);

  return {
    followers: followers.map((f) => ({
      id: f.follower.id,
      displayName: f.follower.socialProfile?.displayName || f.follower.name,
      username: f.follower.socialProfile?.username || `member_${f.follower.id.slice(-5)}`,
      avatarUrl: f.follower.memberProfile?.avatarKey
        ? `/api/creator-hub/media/${f.follower.memberProfile.avatarKey}`
        : null,
      followState: resolveState(f.follower.id),
    })),
    following: following.map((f) => ({
      id: f.following.id,
      displayName: f.following.socialProfile?.displayName || f.following.name,
      username: f.following.socialProfile?.username || `member_${f.following.id.slice(-5)}`,
      avatarUrl: f.following.memberProfile?.avatarKey
        ? `/api/creator-hub/media/${f.following.memberProfile.avatarKey}`
        : null,
      followState: resolveState(f.following.id),
    })),
  };
}

export async function getSuggestedMembers(
  viewerId: string,
  opts?: { q?: string; limit?: number },
) {
  await ensureSocialProfile(viewerId);
  const graph = await getSocialGraphContext(viewerId);
  const excluded = [viewerId, ...graph.blockedIds, ...graph.followingIds];
  const q = opts?.q?.trim();
  const limit = Math.min(Math.max(opts?.limit ?? 8, 1), 30);

  const [profiles, pendingSent] = await Promise.all([
    prisma.socialProfile.findMany({
      where: {
        userId: { notIn: excluded },
        user: {
          role: "MEMBER",
          status: "ACTIVE",
          email: { not: { startsWith: "ch.member." } },
        },
        ...(q
          ? {
              OR: [
                { username: { contains: q, mode: "insensitive" } },
                { displayName: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        user: {
          select: {
            id: true,
            memberProfile: { select: { avatarKey: true } },
            _count: { select: { followerRelationships: true } },
          },
        },
      },
      take: limit,
    }),
    prisma.followRequest.findMany({
      where: { requesterId: viewerId, status: "PENDING" },
      select: { targetId: true },
    }),
  ]);

  const requestedSet = new Set(pendingSent.map((p) => p.targetId));

  return profiles.map((p) => ({
    userId: p.userId,
    username: p.username,
    displayName: p.displayName,
    bio: p.bio,
    followersCount: p.user._count.followerRelationships,
    avatarUrl: p.user.memberProfile?.avatarKey
      ? `/api/creator-hub/media/${p.user.memberProfile.avatarKey}`
      : null,
    followState: requestedSet.has(p.userId) ? ("REQUESTED" as const) : ("FOLLOW" as const),
  }));
}

// ============================================================================
// STORIES (24-HOUR EXPIRING)
// ============================================================================

export async function createStory(
  userId: string,
  input: {
    mediaFileId?: string | null;
    mediaType: "IMAGE" | "VIDEO" | "TEXT";
    caption?: string | null;
    textContent?: string | null;
    bgTheme: string;
    hashtags?: string[];
    mentions?: string[];
    styleMetadata?: Prisma.InputJsonValue | null;
    audience: "COMMUNITY" | "FOLLOWERS" | "ONLY_ME";
  },
) {
  const { profile: authorProfile } = await ensureSocialProfile(userId);
  await assertCreatorNotRestricted(userId, "STORY");
  if (input.mediaType !== "TEXT" && !input.mediaFileId) {
    throw new AppError("Select an image or video for your story.", 400, "MEDIA_REQUIRED");
  }
  if (input.mediaType === "TEXT" && !input.textContent?.trim()) {
    throw new AppError("Enter text for your story.", 400, "TEXT_REQUIRED");
  }
  if (input.mediaFileId) {
    const file = await prisma.uploadedFile.findUnique({
      where: { id: input.mediaFileId },
      select: { ownerId: true },
    });
    if (!file || file.ownerId !== userId) {
      throw new AppError("Invalid story media file.", 403, "FORBIDDEN");
    }
  }

  // Extract & normalize hashtags from explicit list, caption, textContent, and stickers
  const stickerList = Array.isArray((input.styleMetadata as { stickers?: unknown } | null)?.stickers)
    ? ((input.styleMetadata as { stickers: Array<{ type?: string; value?: string }> }).stickers ?? [])
    : [];
  const extractedTags = [
    ...(input.hashtags ?? []),
    ...(input.caption?.match(/#([a-zA-Z0-9_]+)/g) ?? []),
    ...(input.textContent?.match(/#([a-zA-Z0-9_]+)/g) ?? []),
    ...stickerList.filter((s) => s.type === "HASHTAG" && s.value).map((s) => s.value as string),
  ];
  const normalizedHashtags = Array.from(
    new Set(extractedTags.map((h) => h.replace(/^#/, "").trim().toLowerCase()).filter(Boolean)),
  ).slice(0, 20);

  // Extract & verify @mentions against active non-blocked member profiles
  const extractedMentions = [
    ...(input.mentions ?? []),
    ...(input.caption?.match(/@([a-zA-Z0-9_.]+)/g) ?? []),
    ...(input.textContent?.match(/@([a-zA-Z0-9_.]+)/g) ?? []),
    ...stickerList.filter((s) => s.type === "MENTION" && s.value).map((s) => s.value as string),
  ];
  const verifiedMentionUsers = await filterAllowedMentions(userId, extractedMentions);
  const normalizedMentions = verifiedMentionUsers.map((m) => m.username);

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const story = await prisma.socialStory.create({
    data: {
      authorId: userId,
      mediaFileId: input.mediaFileId || null,
      mediaType: input.mediaType,
      caption: input.caption?.trim() || null,
      textContent: input.textContent?.trim() || null,
      bgTheme: input.bgTheme,
      hashtags: normalizedHashtags,
      mentions: normalizedMentions,
      styleMetadata: input.styleMetadata ?? undefined,
      audience: input.audience,
      status: "PUBLISHED",
      expiresAt,
    },
  });

  // Notify mentioned members only if they are authorized to view this story
  for (const mp of verifiedMentionUsers) {
    if (mp.userId === userId) continue;
    if (await canViewStory(mp.userId, story)) {
      await notify({
        userId: mp.userId,
        type: "GENERAL",
        title: "Story mention",
        body: `${authorProfile.displayName} mentioned you in a story.`,
        href: "/dashboard/creator-hub/stories",
        email: false,
      });
    }
  }

  return story;
}

export async function listActiveStories(viewerId: string) {
  await ensureSocialProfile(viewerId);
  const graph = await getSocialGraphContext(viewerId);
  const now = new Date();
  const excludedAuthors = Array.from(new Set([...graph.blockedIds, ...graph.mutedIds]));
  const followingArr = Array.from(graph.followingIds);

  const stories = await prisma.socialStory.findMany({
    where: {
      status: "PUBLISHED",
      expiresAt: { gt: now },
      ...(excludedAuthors.length > 0 ? { authorId: { notIn: excludedAuthors } } : {}),
      OR: [
        { authorId: viewerId },
        { authorId: { in: followingArr }, audience: { in: ["FOLLOWERS", "COMMUNITY"] } },
        {
          audience: "COMMUNITY",
          author: { socialPrivacySettings: { accountPrivacy: "COMMUNITY" } },
        },
      ],
    },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          memberProfile: { select: { avatarKey: true } },
          socialProfile: { select: { username: true, displayName: true } },
          socialPrivacySettings: {
            select: { allowStoryReplies: true, allowStoryReactions: true },
          },
        },
      },
      views: { where: { viewerId }, select: { viewedAt: true } },
      reactions: { where: { userId: viewerId }, select: { emoji: true } },
      _count: { select: { views: true, reactions: true } },
    },
    orderBy: { createdAt: "asc" },
    take: 100,
  });

  // Group by author
  const byAuthor = new Map<
    string,
    {
      author: { id: string; displayName: string; username: string; avatarUrl: string | null };
      hasUnseen: boolean;
      stories: Array<{
        id: string;
        mediaType: string;
        mediaUrl: string | null;
        caption: string | null;
        textContent: string | null;
        bgTheme: string;
        hashtags: string[];
        mentions: string[];
        styleMetadata: Prisma.JsonValue | null;
        audience: string;
        expiresAt: string;
        createdAt: string;
        isOwner: boolean;
        seen: boolean;
        myReaction: string | null;
        canReact: boolean;
        canReply: boolean;
        viewsCount?: number;
        reactionsCount?: number;
      }>;
    }
  >();

  for (const s of stories) {
    const seen = s.views.length > 0 || s.authorId === viewerId;
    let bucket = byAuthor.get(s.authorId);
    if (!bucket) {
      bucket = {
        author: {
          id: s.author.id,
          displayName: s.author.socialProfile?.displayName || s.author.name,
          username: s.author.socialProfile?.username || `member_${s.author.id.slice(-5)}`,
          avatarUrl: s.author.memberProfile?.avatarKey
            ? `/api/creator-hub/media/${s.author.memberProfile.avatarKey}`
            : null,
        },
        hasUnseen: false,
        stories: [],
      };
      byAuthor.set(s.authorId, bucket);
    }
    if (!seen) bucket.hasUnseen = true;
    const isOwner = s.authorId === viewerId;
    const isFollowerOfAuthor = isOwner || graph.followingIds.has(s.authorId);
    const reactRule = s.author.socialPrivacySettings?.allowStoryReactions ?? "FOLLOWERS";
    const replyRule = s.author.socialPrivacySettings?.allowStoryReplies ?? "FOLLOWERS";
    const canReact =
      isOwner || reactRule === "COMMUNITY" || (reactRule === "FOLLOWERS" && isFollowerOfAuthor);
    const canReply =
      isOwner || replyRule === "COMMUNITY" || (replyRule === "FOLLOWERS" && isFollowerOfAuthor);

    bucket.stories.push({
      id: s.id,
      mediaType: s.mediaType,
      mediaUrl: s.mediaFileId ? `/api/creator-hub/media/${s.mediaFileId}` : null,
      caption: s.caption,
      textContent: s.textContent,
      bgTheme: s.bgTheme,
      hashtags: s.hashtags,
      mentions: s.mentions,
      styleMetadata: s.styleMetadata ?? null,
      audience: s.audience,
      expiresAt: s.expiresAt.toISOString(),
      createdAt: s.createdAt.toISOString(),
      isOwner,
      seen,
      myReaction: s.reactions[0]?.emoji ?? null,
      canReact,
      canReply,
      ...(isOwner
        ? { viewsCount: s._count.views, reactionsCount: s._count.reactions }
        : {}),
    });
  }

  return Array.from(byAuthor.values()).sort((a, b) => {
    if (a.author.id === viewerId) return -1;
    if (b.author.id === viewerId) return 1;
    return Number(b.hasUnseen) - Number(a.hasUnseen);
  });
}

export async function viewStory(viewerId: string, storyId: string) {
  const story = await prisma.socialStory.findUnique({ where: { id: storyId } });
  if (!story || !(await canViewStory(viewerId, story))) {
    throw new AppError("Story has expired or is unavailable.", 404, "STORY_UNAVAILABLE");
  }
  if (story.authorId !== viewerId) {
    await prisma.socialStoryView.upsert({
      where: { storyId_viewerId: { storyId, viewerId } },
      update: {},
      create: { storyId, viewerId },
    });
  }
  return { viewed: true };
}

export async function reactToStory(userId: string, storyId: string, emoji: string) {
  await assertCreatorNotRestricted(userId);
  const story = await prisma.socialStory.findUnique({ where: { id: storyId } });
  if (!story || !(await canViewStory(userId, story))) {
    throw new AppError("Story has expired or is unavailable.", 404, "STORY_UNAVAILABLE");
  }
  if (!(await canInteractWithStory(userId, story.authorId, "REACTION"))) {
    throw new AppError("Story reactions are restricted by this member.", 403, "REACTION_RESTRICTED");
  }
  const cleanEmoji = emoji.trim();
  if (!cleanEmoji) {
    await prisma.socialStoryReaction.deleteMany({ where: { storyId, userId } });
    return { emoji: null };
  }

  const existing = await prisma.socialStoryReaction.findUnique({
    where: { storyId_userId: { storyId, userId } },
    select: { emoji: true },
  });

  await prisma.socialStoryReaction.upsert({
    where: { storyId_userId: { storyId, userId } },
    update: { emoji: cleanEmoji },
    create: { storyId, userId, emoji: cleanEmoji },
  });
  if (story.authorId !== userId && existing?.emoji !== cleanEmoji) {
    const { profile } = await ensureSocialProfile(userId);
    await notify({
      userId: story.authorId,
      type: "GENERAL",
      title: "Story reaction",
      body: `${profile.displayName} reacted ${cleanEmoji} to your story.`,
      href: "/dashboard/creator-hub/stories",
      email: false,
    });
  }
  return { emoji: cleanEmoji };
}

export async function deleteStory(userId: string, storyId: string) {
  const story = await prisma.socialStory.findUnique({ where: { id: storyId } });
  if (!story) throw new AppError("Story not found.", 404, "NOT_FOUND");
  if (story.authorId !== userId) throw new AppError("You can only delete your own story.", 403, "FORBIDDEN");
  await prisma.socialStory.update({ where: { id: storyId }, data: { status: "REMOVED" } });
  return { deleted: true };
}

export async function getStoryViewers(userId: string, storyId: string) {
  const story = await prisma.socialStory.findUnique({ where: { id: storyId } });
  if (!story || story.status === "REMOVED" || story.expiresAt <= new Date()) {
    throw new AppError("Story has expired or is unavailable.", 404, "STORY_UNAVAILABLE");
  }
  if (story.authorId !== userId) {
    throw new AppError("Only the story owner can view the viewer list.", 403, "FORBIDDEN");
  }

  const [views, reactions] = await Promise.all([
    prisma.socialStoryView.findMany({
      where: { storyId },
      include: {
        viewer: {
          select: {
            id: true,
            name: true,
            memberProfile: { select: { avatarKey: true } },
            socialProfile: { select: { username: true, displayName: true } },
          },
        },
      },
      orderBy: { viewedAt: "desc" },
    }),
    prisma.socialStoryReaction.findMany({ where: { storyId }, select: { userId: true, emoji: true } }),
  ]);
  const reactionMap = new Map(reactions.map((r) => [r.userId, r.emoji]));

  return {
    totalViews: views.length,
    viewers: views.map((v) => ({
      userId: v.viewer.id,
      displayName: v.viewer.socialProfile?.displayName || v.viewer.name,
      username: v.viewer.socialProfile?.username || `member_${v.viewer.id.slice(-5)}`,
      avatarUrl: v.viewer.memberProfile?.avatarKey
        ? `/api/creator-hub/media/${v.viewer.memberProfile.avatarKey}`
        : null,
      viewedAt: v.viewedAt.toISOString(),
      emoji: reactionMap.get(v.viewer.id) ?? null,
    })),
  };
}

// ============================================================================
// SAVED CONTENT & COLLECTIONS
// ============================================================================

export async function toggleSaveContent(userId: string, postId: string, collectionId?: string | null) {
  const post = await prisma.socialPost.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, audience: true, status: true, groupId: true },
  });
  if (!post || !(await canViewPost(userId, post))) {
    throw new AppError("Content unavailable.", 404, "NOT_FOUND");
  }

  if (collectionId) {
    const col = await prisma.savedCollection.findUnique({ where: { id: collectionId } });
    if (!col || col.ownerId !== userId) {
      throw new AppError("Collection not found.", 404, "NOT_FOUND");
    }
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.savedContent.findUnique({
      where: { userId_postId: { userId, postId } },
    });
    if (existing) {
      await tx.savedContent.delete({ where: { id: existing.id } });
      const updated = await tx.socialPost.update({
        where: { id: postId },
        data: { saveCount: { decrement: 1 } },
        select: { saveCount: true },
      });
      return { saved: false, saveCount: Math.max(0, updated.saveCount) };
    }
    await tx.savedContent.create({
      data: { userId, postId, collectionId: collectionId || null },
    });
    const updated = await tx.socialPost.update({
      where: { id: postId },
      data: { saveCount: { increment: 1 } },
      select: { saveCount: true },
    });
    return { saved: true, saveCount: updated.saveCount };
  });
}

export async function listSavedContent(userId: string, opts: { type?: string; collectionId?: string }) {
  const [collections, items] = await Promise.all([
    prisma.savedCollection.findMany({
      where: { ownerId: userId },
      include: { _count: { select: { items: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.savedContent.findMany({
      where: {
        userId,
        ...(opts.collectionId ? { collectionId: opts.collectionId } : {}),
      },
      include: {
        post: {
          include: {
            author: {
              select: {
                id: true,
                name: true,
                memberProfile: { select: { avatarKey: true } },
                socialProfile: { select: { username: true, displayName: true, isPrivate: true } },
              },
            },
            media: { orderBy: { sortOrder: "asc" } },
            group: { select: { id: true, name: true, slug: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const likedRows = await prisma.socialLike.findMany({
    where: { userId, postId: { in: items.map((item) => item.post.id) } },
    select: { postId: true },
  });
  const likedSet = new Set(likedRows.map((row) => row.postId));

  const visibleItems = [];
  for (const item of items) {
    if (item.post.status === "REMOVED") continue;
    if (opts.type === "REELS" && item.post.kind !== "REEL") continue;
    if (opts.type === "POSTS" && item.post.kind === "REEL") continue;
    const allowed = await canViewPost(userId, item.post);
    if (!allowed) continue;
    visibleItems.push({
      savedId: item.id,
      collectionId: item.collectionId,
      savedAt: item.createdAt.toISOString(),
      post: {
        id: item.post.id,
        kind: item.post.kind,
        caption: item.post.caption,
        category: item.post.category,
        hashtags: item.post.hashtags,
        mentions: item.post.mentions,
        audience: item.post.audience,
        status: item.post.status,
        commentsDisabled: item.post.commentsDisabled,
        likeCount: item.post.likeCount,
        commentCount: item.post.commentCount,
        shareCount: item.post.shareCount,
        saveCount: item.post.saveCount,
        viewCount: item.post.viewCount,
        createdAt: item.post.createdAt.toISOString(),
        group: item.post.group,
        author: {
          id: item.post.author.id,
          displayName: item.post.author.socialProfile?.displayName || item.post.author.name,
          username: item.post.author.socialProfile?.username || `member_${item.post.author.id.slice(-5)}`,
          avatarUrl: item.post.author.memberProfile?.avatarKey
            ? `/api/creator-hub/media/${item.post.author.memberProfile.avatarKey}`
            : null,
          isPrivate: item.post.author.socialProfile?.isPrivate ?? false,
        },
        media: item.post.media.map((m) => ({
          id: m.id,
          fileId: m.fileId,
          url: `/api/creator-hub/media/${m.fileId}`,
          mediaType: m.mediaType,
          thumbnailUrl: m.thumbnailFileId ? `/api/creator-hub/media/${m.thumbnailFileId}` : null,
        })),
        viewerState: {
          isOwner: item.post.authorId === userId,
          isLiked: likedSet.has(item.post.id),
          isSaved: true,
          isFollowingAuthor: false,
        },
      },
    });
  }

  return {
    collections: collections.map((c) => ({
      id: c.id,
      name: c.name,
      itemCount: c._count.items,
    })),
    items: visibleItems,
  };
}

export async function createCollection(userId: string, name: string) {
  const existing = await prisma.savedCollection.findUnique({
    where: { ownerId_name: { ownerId: userId, name: name.trim() } },
  });
  if (existing) throw new AppError("A collection with this name already exists.", 409, "DUPLICATE");
  return prisma.savedCollection.create({ data: { ownerId: userId, name: name.trim() } });
}

export async function renameCollection(userId: string, id: string, name: string) {
  const col = await prisma.savedCollection.findUnique({ where: { id } });
  if (!col || col.ownerId !== userId) throw new AppError("Collection not found.", 404, "NOT_FOUND");
  return prisma.savedCollection.update({ where: { id }, data: { name: name.trim() } });
}

export async function deleteCollection(userId: string, id: string) {
  const col = await prisma.savedCollection.findUnique({ where: { id } });
  if (!col || col.ownerId !== userId) throw new AppError("Collection not found.", 404, "NOT_FOUND");
  await prisma.savedCollection.delete({ where: { id } });
  return { deleted: true };
}

export async function moveSavedItem(userId: string, savedId: string, collectionId: string | null) {
  const item = await prisma.savedContent.findUnique({ where: { id: savedId } });
  if (!item || item.userId !== userId) throw new AppError("Saved item not found.", 404, "NOT_FOUND");
  if (collectionId) {
    const col = await prisma.savedCollection.findUnique({ where: { id: collectionId } });
    if (!col || col.ownerId !== userId) throw new AppError("Collection not found.", 404, "NOT_FOUND");
  }
  return prisma.savedContent.update({ where: { id: savedId }, data: { collectionId } });
}

// ============================================================================
// BLOCKING & MUTING
// ============================================================================

export async function blockMember(blockerId: string, blockedId: string) {
  if (blockerId === blockedId) throw new AppError("You cannot block yourself.", 400, "SELF_BLOCK");
  await prisma.$transaction([
    prisma.memberBlock.upsert({
      where: { blockerId_blockedId: { blockerId, blockedId } },
      update: {},
      create: { blockerId, blockedId },
    }),
    prisma.followRelationship.deleteMany({
      where: {
        OR: [
          { followerId: blockerId, followingId: blockedId },
          { followerId: blockedId, followingId: blockerId },
        ],
      },
    }),
    prisma.followRequest.updateMany({
      where: {
        status: "PENDING",
        OR: [
          { requesterId: blockerId, targetId: blockedId },
          { requesterId: blockedId, targetId: blockerId },
        ],
      },
      data: { status: "CANCELLED" },
    }),
    prisma.groupInvitation.updateMany({
      where: {
        status: "PENDING",
        OR: [
          { inviterId: blockerId, inviteeId: blockedId },
          { inviterId: blockedId, inviteeId: blockerId },
        ],
      },
      data: { status: "CANCELLED" },
    }),
  ]);
  return { blocked: true };
}

export async function unblockMember(blockerId: string, blockedId: string) {
  await prisma.memberBlock.deleteMany({ where: { blockerId, blockedId } });
  return { blocked: false };
}

export async function muteMember(muterId: string, mutedId: string) {
  if (muterId === mutedId) throw new AppError("You cannot mute yourself.", 400, "SELF_MUTE");
  await prisma.memberMute.upsert({
    where: { muterId_mutedId: { muterId, mutedId } },
    update: {},
    create: { muterId, mutedId },
  });
  return { muted: true };
}

export async function unmuteMember(muterId: string, mutedId: string) {
  await prisma.memberMute.deleteMany({ where: { muterId, mutedId } });
  return { muted: false };
}

export async function listBlockedAndMuted(userId: string) {
  const [blocks, mutes] = await Promise.all([
    prisma.memberBlock.findMany({
      where: { blockerId: userId },
      include: {
        blocked: {
          select: {
            id: true,
            name: true,
            memberProfile: { select: { avatarKey: true } },
            socialProfile: { select: { username: true, displayName: true } },
          },
        },
      },
    }),
    prisma.memberMute.findMany({
      where: { muterId: userId },
      include: {
        muted: {
          select: {
            id: true,
            name: true,
            memberProfile: { select: { avatarKey: true } },
            socialProfile: { select: { username: true, displayName: true } },
          },
        },
      },
    }),
  ]);

  return {
    blocked: blocks.map((b) => ({
      userId: b.blocked.id,
      displayName: b.blocked.socialProfile?.displayName || b.blocked.name,
      username: b.blocked.socialProfile?.username || `member_${b.blocked.id.slice(-5)}`,
      avatarUrl: b.blocked.memberProfile?.avatarKey
        ? `/api/creator-hub/media/${b.blocked.memberProfile.avatarKey}`
        : null,
    })),
    muted: mutes.map((m) => ({
      userId: m.muted.id,
      displayName: m.muted.socialProfile?.displayName || m.muted.name,
      username: m.muted.socialProfile?.username || `member_${m.muted.id.slice(-5)}`,
      avatarUrl: m.muted.memberProfile?.avatarKey
        ? `/api/creator-hub/media/${m.muted.memberProfile.avatarKey}`
        : null,
    })),
  };
}
