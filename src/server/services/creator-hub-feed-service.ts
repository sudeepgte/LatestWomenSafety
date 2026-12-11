import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { notify } from "@/server/services/notification-service";
import {
  assertCreatorNotRestricted,
  canViewPost,
  ensureSocialProfile,
  filterAllowedMentions,
  getSocialGraphContext,
  isFollowing,
} from "@/server/services/creator-hub-authz";
import type { Prisma, SocialAudience, SocialPostKind } from "@prisma/client";

const PUBLIC_AUTHOR_SELECT = {
  id: true,
  name: true,
  memberProfile: { select: { avatarKey: true } },
  socialProfile: { select: { username: true, displayName: true, isPrivate: true } },
} as const;

type HydratablePost = Prisma.SocialPostGetPayload<{
  include: {
    author: { select: typeof PUBLIC_AUTHOR_SELECT };
    media: { orderBy: { sortOrder: "asc" } };
    group: { select: { id: true; name: true; slug: true } };
  };
}>;

async function hydratePosts(viewerId: string, posts: HydratablePost[], followingIds: Set<string>) {
  if (posts.length === 0) return [];
  const postIds = posts.map((p) => p.id);
  const [likes, saves] = await Promise.all([
    prisma.socialLike.findMany({
      where: { userId: viewerId, postId: { in: postIds } },
      select: { postId: true },
    }),
    prisma.savedContent.findMany({
      where: { userId: viewerId, postId: { in: postIds } },
      select: { postId: true, collectionId: true },
    }),
  ]);

  const likedSet = new Set(likes.map((l) => l.postId));
  const savedMap = new Map(saves.map((s) => [s.postId, s.collectionId]));

  return posts.map((post) => ({
    id: post.id,
    kind: post.kind,
    caption: post.caption,
    category: post.category,
    hashtags: post.hashtags,
    mentions: post.mentions,
    audience: post.audience,
    status: post.status,
    commentsDisabled: post.commentsDisabled,
    likeCount: post.likeCount,
    commentCount: post.commentCount,
    shareCount: post.shareCount,
    saveCount: post.saveCount,
    viewCount: post.viewCount,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
    group: post.group,
    author: {
      id: post.author.id,
      displayName: post.author.socialProfile?.displayName || post.author.name,
      username: post.author.socialProfile?.username || `member_${post.author.id.slice(-5)}`,
      avatarUrl: post.author.memberProfile?.avatarKey
        ? `/api/creator-hub/media/${post.author.memberProfile.avatarKey}`
        : null,
      isPrivate: post.author.socialProfile?.isPrivate ?? true,
    },
    media: post.media.map((m) => ({
      id: m.id,
      fileId: m.fileId,
      url: `/api/creator-hub/media/${m.fileId}`,
      mediaType: m.mediaType,
      thumbnailUrl: m.thumbnailFileId ? `/api/creator-hub/media/${m.thumbnailFileId}` : null,
      durationSeconds: m.durationSeconds,
      width: m.width,
      height: m.height,
    })),
    viewerState: {
      isOwner: post.authorId === viewerId,
      isLiked: likedSet.has(post.id),
      isSaved: savedMap.has(post.id),
      savedCollectionId: savedMap.get(post.id) ?? null,
      isFollowingAuthor: followingIds.has(post.authorId),
    },
  }));
}

function buildFeedVisibilityWhere(
  viewerId: string,
  graph: Awaited<ReturnType<typeof getSocialGraphContext>>,
  filter: string,
): Prisma.SocialPostWhereInput {
  const excludedAuthors = Array.from(new Set([...graph.blockedIds, ...graph.mutedIds]));
  const excludedPosts = Array.from(graph.hiddenPostIds);
  const followingArr = Array.from(graph.followingIds);
  const groupArr = Array.from(graph.groupIds);

  const base: Prisma.SocialPostWhereInput = {
    status: "PUBLISHED",
    ...(excludedAuthors.length > 0 ? { authorId: { notIn: excludedAuthors } } : {}),
    ...(excludedPosts.length > 0 ? { id: { notIn: excludedPosts } } : {}),
  };

  if (filter === "following") {
    return {
      ...base,
      OR: [
        { authorId: viewerId },
        {
          authorId: { in: followingArr },
          audience: { in: ["FOLLOWERS", "COMMUNITY"] },
        },
      ],
    };
  }

  if (filter === "communities") {
    return {
      ...base,
      audience: "GROUP",
      groupId: { in: groupArr },
      group: { status: "ACTIVE" },
    };
  }

  // for_you & latest: own posts + followed users' FOLLOWERS/COMMUNITY + public-account COMMUNITY + joined GROUP posts
  return {
    ...base,
    OR: [
      { authorId: viewerId },
      {
        authorId: { in: followingArr },
        audience: { in: ["FOLLOWERS", "COMMUNITY"] },
      },
      {
        audience: "COMMUNITY",
        author: {
          socialPrivacySettings: { accountPrivacy: "COMMUNITY" },
        },
      },
      {
        audience: "GROUP",
        groupId: { in: groupArr },
        group: { status: "ACTIVE" },
      },
    ],
  };
}

export async function getFeed(
  viewerId: string,
  opts: { filter?: string; category?: string; cursor?: string | null; limit?: number; onlyKind?: SocialPostKind },
) {
  await ensureSocialProfile(viewerId);
  const graph = await getSocialGraphContext(viewerId);
  const filter = opts.filter || "for_you";
  const limit = Math.min(Math.max(opts.limit ?? 12, 1), 30);

  const where: Prisma.SocialPostWhereInput = {
    ...buildFeedVisibilityWhere(viewerId, graph, filter),
    ...(opts.category && opts.category !== "ALL" ? { category: opts.category } : {}),
    ...(opts.onlyKind ? { kind: opts.onlyKind } : {}),
  };

  const rows = await prisma.socialPost.findMany({
    where,
    include: {
      author: { select: PUBLIC_AUTHOR_SELECT },
      media: { orderBy: { sortOrder: "asc" } },
      group: { select: { id: true, name: true, slug: true } },
    },
    orderBy:
      filter === "for_you"
        ? [{ likeCount: "desc" }, { createdAt: "desc" }]
        : [{ createdAt: "desc" }],
    take: limit + 1,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? pageRows[pageRows.length - 1]?.id ?? null : null;

  return {
    items: await hydratePosts(viewerId, pageRows, graph.followingIds),
    nextCursor,
  };
}

export async function getPostById(viewerId: string, postId: string) {
  await ensureSocialProfile(viewerId);
  const post = await prisma.socialPost.findUnique({
    where: { id: postId },
    include: {
      author: { select: PUBLIC_AUTHOR_SELECT },
      media: { orderBy: { sortOrder: "asc" } },
      group: { select: { id: true, name: true, slug: true } },
    },
  });
  if (!post) throw new AppError("Content unavailable.", 404, "NOT_FOUND");
  const allowed = await canViewPost(viewerId, post);
  if (!allowed) throw new AppError("You do not have permission to view this content.", 403, "FORBIDDEN");

  const graph = await getSocialGraphContext(viewerId);
  const [hydrated] = await hydratePosts(viewerId, [post], graph.followingIds);
  return hydrated;
}

export async function getMyContent(viewerId: string, status?: string) {
  await ensureSocialProfile(viewerId);
  const graph = await getSocialGraphContext(viewerId);
  const rows = await prisma.socialPost.findMany({
    where: {
      authorId: viewerId,
      status:
        status === "DRAFT" || status === "ARCHIVED" || status === "PUBLISHED"
          ? status
          : status === "ALL"
            ? { in: ["DRAFT", "PUBLISHED", "ARCHIVED", "HIDDEN"] }
            : { not: "REMOVED" },
    },
    include: {
      author: { select: PUBLIC_AUTHOR_SELECT },
      media: { orderBy: { sortOrder: "asc" } },
      group: { select: { id: true, name: true, slug: true } },
    },
    orderBy: { createdAt: "desc" },
    take: status === "ALL" ? 200 : 60,
  });
  const hydrated = await hydratePosts(viewerId, rows, graph.followingIds);
  if (status !== "ALL") return hydrated;
  return hydrated.map((item, index) => ({
    ...item,
    moderationNote: rows[index]?.moderationNote ?? null,
  }));
}

export async function createPost(
  userId: string,
  input: {
    kind: SocialPostKind;
    caption: string;
    category: string;
    hashtags?: string[];
    mentions?: string[];
    audience: SocialAudience;
    status: "DRAFT" | "PUBLISHED";
    groupId?: string | null;
    commentsDisabled?: boolean;
    media?: Array<{
      fileId: string;
      mediaType: "IMAGE" | "VIDEO";
      thumbnailFileId?: string | null;
      durationSeconds?: number | null;
      width?: number | null;
      height?: number | null;
    }>;
  },
) {
  await assertCreatorNotRestricted(userId, input.kind === "REEL" ? "REEL" : "POST");

  const mediaList = input.media ?? [];
  if (!input.caption.trim() && mediaList.length === 0) {
    throw new AppError("Add text or media before publishing.", 400, "EMPTY_POST");
  }
  if (input.kind === "REEL" && !mediaList.some((m) => m.mediaType === "VIDEO")) {
    throw new AppError("Reels require a video attachment.", 400, "VIDEO_REQUIRED");
  }

  let resolvedAudience = input.audience;
  let resolvedKind = input.kind;
  if (input.groupId) {
    const membership = await prisma.groupMembership.findUnique({
      where: { groupId_userId: { groupId: input.groupId, userId } },
      include: { group: { select: { status: true, name: true } } },
    });
    if (!membership || membership.group.status !== "ACTIVE") {
      throw new AppError("You must be an active member of this group to post.", 403, "FORBIDDEN");
    }
    resolvedAudience = "GROUP";
    if (resolvedKind !== "REEL") resolvedKind = "GROUP_POST";
  } else if (resolvedAudience === "GROUP") {
    throw new AppError("Select a community group for group-only posts.", 400, "GROUP_REQUIRED");
  }

  // Verify ownership of uploaded media files
  if (mediaList.length > 0) {
    const fileIds = mediaList.flatMap((m) => [m.fileId, ...(m.thumbnailFileId ? [m.thumbnailFileId] : [])]);
    const ownedCount = await prisma.uploadedFile.count({
      where: { id: { in: fileIds }, ownerId: userId },
    });
    if (ownedCount !== new Set(fileIds).size) {
      throw new AppError("Invalid or unauthorized media attachment.", 403, "FORBIDDEN");
    }
  }

  const normalizedHashtags = Array.from(
    new Set(
      (input.hashtags ?? [])
        .map((h) => h.replace(/^#/, "").trim().toLowerCase())
        .filter(Boolean),
    ),
  );

  const extractedMentions = [
    ...(input.mentions ?? []),
    ...(input.caption.match(/@([a-zA-Z0-9_.]+)/g) ?? []),
  ];
  const allowedMentionUsers = await filterAllowedMentions(userId, extractedMentions);
  const normalizedMentions = allowedMentionUsers.map((m) => m.username);

  const created = await prisma.socialPost.create({
    data: {
      authorId: userId,
      kind: resolvedKind,
      caption: input.caption.trim(),
      category: input.category,
      hashtags: normalizedHashtags,
      mentions: normalizedMentions,
      audience: resolvedAudience,
      status: input.status,
      groupId: input.groupId || null,
      commentsDisabled: Boolean(input.commentsDisabled),
      media: {
        create: mediaList.map((m, idx) => ({
          fileId: m.fileId,
          mediaType: m.mediaType,
          thumbnailFileId: m.thumbnailFileId || null,
          durationSeconds: m.durationSeconds ?? null,
          width: m.width ?? null,
          height: m.height ?? null,
          sortOrder: idx,
        })),
      },
    },
    include: {
      author: { select: PUBLIC_AUTHOR_SELECT },
      media: { orderBy: { sortOrder: "asc" } },
      group: { select: { id: true, name: true, slug: true } },
    },
  });

  // Notify eligible mentioned members if published and authorized to view
  if (created.status === "PUBLISHED" && allowedMentionUsers.length > 0) {
    for (const mp of allowedMentionUsers) {
      if (mp.userId === userId) continue;
      if (!(await canViewPost(mp.userId, created))) continue;
      await notify({
        userId: mp.userId,
        type: "GENERAL",
        title: "You were mentioned in Creator Hub",
        body: `${created.author.socialProfile?.displayName || created.author.name} mentioned you in a post.`,
        href: `/dashboard/creator-hub?post=${created.id}`,
        email: false,
      });
    }
  }

  const graph = await getSocialGraphContext(userId);
  const [hydrated] = await hydratePosts(userId, [created], graph.followingIds);
  return hydrated;
}

export async function updatePost(
  userId: string,
  postId: string,
  input: {
    caption?: string;
    category?: string;
    hashtags?: string[];
    mentions?: string[];
    audience?: SocialAudience;
    status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    commentsDisabled?: boolean;
    media?: Array<{
      fileId: string;
      mediaType: "IMAGE" | "VIDEO";
      thumbnailFileId?: string | null;
      durationSeconds?: number | null;
      width?: number | null;
      height?: number | null;
    }>;
  },
) {
  const existing = await prisma.socialPost.findUnique({ where: { id: postId } });
  if (!existing || existing.status === "REMOVED") {
    throw new AppError("Post not found.", 404, "NOT_FOUND");
  }
  if (existing.authorId !== userId) {
    throw new AppError("You can only edit your own content.", 403, "FORBIDDEN");
  }
  if (existing.status === "HIDDEN") {
    throw new AppError(
      "This content was restricted by an administrator and cannot be changed.",
      403,
      "MODERATED",
    );
  }
  if (input.status === "PUBLISHED" && existing.status !== "PUBLISHED") {
    await assertCreatorNotRestricted(userId, existing.kind === "REEL" ? "REEL" : "POST");
  }

  let nextMentions: string[] | undefined;
  if (input.mentions !== undefined || input.caption !== undefined) {
    const caption = input.caption ?? existing.caption;
    const extracted = [
      ...(input.mentions ?? existing.mentions),
      ...(caption.match(/@([a-zA-Z0-9_.]+)/g) ?? []),
    ];
    const allowed = await filterAllowedMentions(userId, extracted);
    nextMentions = allowed.map((item) => item.username);
  }

  if (input.media) {
    const fileIds = input.media.flatMap((item) => [
      item.fileId,
      ...(item.thumbnailFileId ? [item.thumbnailFileId] : []),
    ]);
    if (fileIds.length > 0) {
      const ownedCount = await prisma.uploadedFile.count({
        where: { id: { in: fileIds }, ownerId: userId },
      });
      if (ownedCount !== new Set(fileIds).size) {
        throw new AppError("Invalid or unauthorized media attachment.", 403, "FORBIDDEN");
      }
    }
    if (existing.kind === "REEL" && !input.media.some((item) => item.mediaType === "VIDEO")) {
      throw new AppError("Reels require a video attachment.", 400, "VIDEO_REQUIRED");
    }
    await prisma.socialPostMedia.deleteMany({ where: { postId } });
    if (input.media.length > 0) {
      await prisma.socialPostMedia.createMany({
        data: input.media.map((item, index) => ({
          postId,
          fileId: item.fileId,
          mediaType: item.mediaType,
          thumbnailFileId: item.thumbnailFileId || null,
          durationSeconds: item.durationSeconds ?? null,
          width: item.width ?? null,
          height: item.height ?? null,
          sortOrder: index,
        })),
      });
    }
  }

  const nextKind =
    input.media && existing.kind !== "REEL" && existing.kind !== "GROUP_POST"
      ? input.media.some((item) => item.mediaType === "VIDEO")
        ? "VIDEO"
        : input.media.length > 1
          ? "MULTI_IMAGE"
          : input.media.length === 1
            ? "IMAGE"
            : "TEXT"
      : undefined;

  const updated = await prisma.socialPost.update({
    where: { id: postId },
    data: {
      ...(input.caption !== undefined ? { caption: input.caption.trim() } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.hashtags !== undefined
        ? {
            hashtags: Array.from(
              new Set(input.hashtags.map((h) => h.replace(/^#/, "").trim().toLowerCase()).filter(Boolean)),
            ),
          }
        : {}),
      ...(nextMentions !== undefined ? { mentions: nextMentions } : {}),
      ...(input.audience !== undefined && !existing.groupId ? { audience: input.audience } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.commentsDisabled !== undefined ? { commentsDisabled: input.commentsDisabled } : {}),
      ...(nextKind ? { kind: nextKind } : {}),
    },
    include: {
      author: { select: PUBLIC_AUTHOR_SELECT },
      media: { orderBy: { sortOrder: "asc" } },
      group: { select: { id: true, name: true, slug: true } },
    },
  });

  const graph = await getSocialGraphContext(userId);
  const [hydrated] = await hydratePosts(userId, [updated], graph.followingIds);
  return hydrated;
}

export async function deletePost(userId: string, postId: string) {
  const existing = await prisma.socialPost.findUnique({ where: { id: postId } });
  if (!existing) throw new AppError("Post not found.", 404, "NOT_FOUND");

  let canModerateGroup = false;
  if (existing.groupId) {
    const mem = await prisma.groupMembership.findUnique({
      where: { groupId_userId: { groupId: existing.groupId, userId } },
      select: { role: true },
    });
    canModerateGroup = Boolean(mem && ["OWNER", "ADMIN", "MODERATOR"].includes(mem.role));
  }

  if (existing.authorId !== userId && !canModerateGroup) {
    throw new AppError("You are not authorized to delete this content.", 403, "FORBIDDEN");
  }

  await prisma.socialPost.update({
    where: { id: postId },
    data: { status: "REMOVED" },
  });
  return { deleted: true, id: postId };
}

export async function hidePostForUser(userId: string, postId: string) {
  await prisma.socialHiddenPost.upsert({
    where: { userId_postId: { userId, postId } },
    update: {},
    create: { userId, postId },
  });
  return { hidden: true };
}

export async function togglePostLike(userId: string, postId: string) {
  await assertCreatorNotRestricted(userId);
  const post = await prisma.socialPost.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, audience: true, status: true, groupId: true, kind: true },
  });
  if (!post || !(await canViewPost(userId, post))) {
    throw new AppError("Content unavailable.", 404, "NOT_FOUND");
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.socialLike.findUnique({
      where: { postId_userId: { postId, userId } },
    });
    if (existing) {
      await tx.socialLike.delete({ where: { id: existing.id } });
      const updated = await tx.socialPost.update({
        where: { id: postId },
        data: { likeCount: { decrement: 1 } },
        select: { likeCount: true },
      });
      return { liked: false, likeCount: Math.max(0, updated.likeCount) };
    }
    await tx.socialLike.create({ data: { postId, userId } });
    const updated = await tx.socialPost.update({
      where: { id: postId },
      data: { likeCount: { increment: 1 } },
      select: { likeCount: true },
    });
    return { liked: true, likeCount: updated.likeCount };
  });

  if (result.liked && post.authorId !== userId) {
    const { profile } = await ensureSocialProfile(userId);
    await notify({
      userId: post.authorId,
      type: "GENERAL",
      title: post.kind === "REEL" ? "New like on your reel" : "New like on your post",
      body: `${profile.displayName} liked your ${post.kind === "REEL" ? "reel" : "post"}.`,
      href: post.kind === "REEL" ? `/dashboard/creator-hub/reels?reel=${post.id}` : `/dashboard/creator-hub?post=${post.id}`,
      email: false,
    });
  }

  return result;
}

export async function listComments(viewerId: string, postId: string, cursor?: string | null) {
  const post = await prisma.socialPost.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, audience: true, status: true, groupId: true },
  });
  if (!post || !(await canViewPost(viewerId, post))) {
    throw new AppError("Content unavailable.", 404, "NOT_FOUND");
  }

  const graph = await getSocialGraphContext(viewerId);
  const blockedArr = Array.from(graph.blockedIds);

  const comments = await prisma.socialComment.findMany({
    where: {
      postId,
      parentId: null,
      isDeleted: false,
      ...(blockedArr.length > 0 ? { authorId: { notIn: blockedArr } } : {}),
    },
    include: {
      author: { select: PUBLIC_AUTHOR_SELECT },
      replies: {
        where: {
          isDeleted: false,
          ...(blockedArr.length > 0 ? { authorId: { notIn: blockedArr } } : {}),
        },
        include: { author: { select: PUBLIC_AUTHOR_SELECT } },
        orderBy: { createdAt: "asc" },
        take: 25,
      },
    },
    orderBy: { createdAt: "desc" },
    take: 21,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const hasMore = comments.length > 20;
  const page = hasMore ? comments.slice(0, 20) : comments;
  const allIds = page.flatMap((c) => [c.id, ...c.replies.map((r) => r.id)]);
  const myLikes = await prisma.socialCommentLike.findMany({
    where: { userId: viewerId, commentId: { in: allIds } },
    select: { commentId: true },
  });
  const likedSet = new Set(myLikes.map((l) => l.commentId));

  const formatComment = (c: (typeof page)[number] | (typeof page)[number]["replies"][number]) => ({
    id: c.id,
    postId: c.postId,
    parentId: c.parentId,
    body: c.body,
    mentions: c.mentions,
    likeCount: c.likeCount,
    isLiked: likedSet.has(c.id),
    isOwner: c.authorId === viewerId,
    canModerate: c.authorId === viewerId || post.authorId === viewerId,
    createdAt: c.createdAt.toISOString(),
    author: {
      id: c.author.id,
      displayName: c.author.socialProfile?.displayName || c.author.name,
      username: c.author.socialProfile?.username || `member_${c.author.id.slice(-5)}`,
      avatarUrl: c.author.memberProfile?.avatarKey
        ? `/api/creator-hub/media/${c.author.memberProfile.avatarKey}`
        : null,
    },
  });

  return {
    items: page.map((c) => ({
      ...formatComment(c),
      replies: c.replies.map(formatComment),
    })),
    nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null,
  };
}

export async function createComment(
  userId: string,
  postId: string,
  input: { body: string; parentId?: string | null; mentions?: string[] },
) {
  await assertCreatorNotRestricted(userId, "COMMENT");
  const post = await prisma.socialPost.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, audience: true, status: true, groupId: true, commentsDisabled: true, kind: true },
  });
  if (!post || !(await canViewPost(userId, post))) {
    throw new AppError("Content unavailable.", 404, "NOT_FOUND");
  }
  if (post.commentsDisabled) {
    throw new AppError("Comments are disabled on this content.", 403, "COMMENTS_DISABLED");
  }

  // Enforce author's comment privacy setting
  if (post.authorId !== userId) {
    const authorPrivacy = await prisma.socialPrivacySettings.findUnique({
      where: { userId: post.authorId },
      select: { allowComments: true },
    });
    if (authorPrivacy?.allowComments === "NONE") {
      throw new AppError("This member has turned off comments.", 403, "COMMENTS_DISABLED");
    }
    if (authorPrivacy?.allowComments === "FOLLOWERS" && !(await isFollowing(userId, post.authorId))) {
      throw new AppError("Only approved followers can comment on this member's content.", 403, "FORBIDDEN");
    }
  }

  if (input.parentId) {
    const parent = await prisma.socialComment.findUnique({
      where: { id: input.parentId },
      select: { id: true, postId: true, isDeleted: true, authorId: true },
    });
    if (!parent || parent.postId !== postId || parent.isDeleted) {
      throw new AppError("Parent comment not found.", 404, "NOT_FOUND");
    }
  }

  const created = await prisma.$transaction(async (tx) => {
    const comment = await tx.socialComment.create({
      data: {
        postId,
        authorId: userId,
        parentId: input.parentId || null,
        body: input.body.trim(),
        mentions: input.mentions ?? [],
      },
      include: { author: { select: PUBLIC_AUTHOR_SELECT } },
    });
    await tx.socialPost.update({
      where: { id: postId },
      data: { commentCount: { increment: 1 } },
    });
    return comment;
  });

  const { profile } = await ensureSocialProfile(userId);
  if (post.authorId !== userId) {
    await notify({
      userId: post.authorId,
      type: "GENERAL",
      title: input.parentId ? "New reply on your content" : "New comment on your content",
      body: `${profile.displayName} commented on your ${post.kind === "REEL" ? "reel" : "post"}.`,
      href: `/dashboard/creator-hub?post=${post.id}`,
      email: false,
    });
  }

  return {
    id: created.id,
    postId: created.postId,
    parentId: created.parentId,
    body: created.body,
    mentions: created.mentions,
    likeCount: 0,
    isLiked: false,
    isOwner: true,
    canModerate: true,
    createdAt: created.createdAt.toISOString(),
    author: {
      id: created.author.id,
      displayName: created.author.socialProfile?.displayName || created.author.name,
      username: created.author.socialProfile?.username || `member_${created.author.id.slice(-5)}`,
      avatarUrl: created.author.memberProfile?.avatarKey
        ? `/api/creator-hub/media/${created.author.memberProfile.avatarKey}`
        : null,
    },
    replies: [],
  };
}

export async function updateComment(userId: string, commentId: string, body: string) {
  const existing = await prisma.socialComment.findUnique({ where: { id: commentId } });
  if (!existing || existing.isDeleted) throw new AppError("Comment not found.", 404, "NOT_FOUND");
  if (existing.authorId !== userId) throw new AppError("You can only edit your own comments.", 403, "FORBIDDEN");

  const updated = await prisma.socialComment.update({
    where: { id: commentId },
    data: { body: body.trim() },
  });
  return { id: updated.id, body: updated.body, updatedAt: updated.updatedAt.toISOString() };
}

export async function deleteComment(userId: string, commentId: string) {
  const existing = await prisma.socialComment.findUnique({
    where: { id: commentId },
    include: { post: { select: { authorId: true } } },
  });
  if (!existing || existing.isDeleted) throw new AppError("Comment not found.", 404, "NOT_FOUND");
  if (existing.authorId !== userId && existing.post.authorId !== userId) {
    throw new AppError("You are not authorized to delete this comment.", 403, "FORBIDDEN");
  }

  await prisma.$transaction(async (tx) => {
    await tx.socialComment.update({ where: { id: commentId }, data: { isDeleted: true } });
    await tx.socialPost.update({
      where: { id: existing.postId },
      data: { commentCount: { decrement: 1 } },
    });
  });
  return { deleted: true };
}

export async function toggleCommentLike(userId: string, commentId: string) {
  const comment = await prisma.socialComment.findUnique({
    where: { id: commentId },
    include: { post: { select: { id: true, authorId: true, audience: true, status: true, groupId: true } } },
  });
  if (!comment || comment.isDeleted || !(await canViewPost(userId, comment.post))) {
    throw new AppError("Comment not found.", 404, "NOT_FOUND");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.socialCommentLike.findUnique({
      where: { commentId_userId: { commentId, userId } },
    });
    if (existing) {
      await tx.socialCommentLike.delete({ where: { commentId_userId: { commentId, userId } } });
      const updated = await tx.socialComment.update({
        where: { id: commentId },
        data: { likeCount: { decrement: 1 } },
        select: { likeCount: true },
      });
      return { liked: false, likeCount: Math.max(0, updated.likeCount) };
    }
    await tx.socialCommentLike.create({ data: { commentId, userId } });
    const updated = await tx.socialComment.update({
      where: { id: commentId },
      data: { likeCount: { increment: 1 } },
      select: { likeCount: true },
    });
    return { liked: true, likeCount: updated.likeCount };
  });
}

export async function getExploreData(
  viewerId: string,
  opts: { q?: string; category?: string },
) {
  await ensureSocialProfile(viewerId);
  const graph = await getSocialGraphContext(viewerId);
  const q = opts.q?.trim() || "";
  const category = opts.category && opts.category !== "ALL" ? opts.category : undefined;
  const blockedArr = Array.from(graph.blockedIds);

  const visibleBase = buildFeedVisibilityWhere(viewerId, graph, "for_you");

  const [posts, reels, members, groups] = await Promise.all([
    prisma.socialPost.findMany({
      where: {
        ...visibleBase,
        kind: { not: "REEL" },
        ...(category ? { category } : {}),
        ...(q
          ? {
              OR: [
                { caption: { contains: q, mode: "insensitive" } },
                { hashtags: { has: q.replace(/^#/, "").toLowerCase() } },
              ],
            }
          : {}),
      },
      include: {
        author: { select: PUBLIC_AUTHOR_SELECT },
        media: { orderBy: { sortOrder: "asc" } },
        group: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ likeCount: "desc" }, { createdAt: "desc" }],
      take: 18,
    }),
    prisma.socialPost.findMany({
      where: {
        ...visibleBase,
        kind: "REEL",
        ...(category ? { category } : {}),
        ...(q
          ? {
              OR: [
                { caption: { contains: q, mode: "insensitive" } },
                { hashtags: { has: q.replace(/^#/, "").toLowerCase() } },
              ],
            }
          : {}),
      },
      include: {
        author: { select: PUBLIC_AUTHOR_SELECT },
        media: { orderBy: { sortOrder: "asc" } },
        group: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ likeCount: "desc" }, { createdAt: "desc" }],
      take: 12,
    }),
    prisma.socialProfile.findMany({
      where: {
        userId: { notIn: [viewerId, ...blockedArr] },
        user: { role: "MEMBER", status: "ACTIVE" },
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
            _count: { select: { followerRelationships: true, socialPosts: true } },
          },
        },
      },
      take: 12,
    }),
    prisma.communityGroup.findMany({
      where: {
        status: "ACTIVE",
        privacy: { in: ["COMMUNITY", "PRIVATE"] },
        ...(category ? { category } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { memberCount: "desc" },
      take: 12,
    }),
  ]);

  // Compute trending hashtags from visible posts
  const tagCounts = new Map<string, number>();
  for (const p of [...posts, ...reels]) {
    for (const tag of p.hashtags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }
  const trendingHashtags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([tag, count]) => ({ tag, count }));

  return {
    posts: await hydratePosts(viewerId, posts, graph.followingIds),
    reels: await hydratePosts(viewerId, reels, graph.followingIds),
    members: members.map((m) => ({
      userId: m.userId,
      username: m.username,
      displayName: m.displayName,
      bio: m.bio,
      isPrivate: m.isPrivate,
      avatarUrl: m.user.memberProfile?.avatarKey
        ? `/api/creator-hub/media/${m.user.memberProfile.avatarKey}`
        : null,
      followersCount: m.user._count.followerRelationships,
      isFollowing: graph.followingIds.has(m.userId),
    })),
    groups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      slug: g.slug,
      description: g.description,
      category: g.category,
      privacy: g.privacy,
      memberCount: g.memberCount,
      isMember: graph.groupIds.has(g.id),
    })),
    trendingHashtags,
  };
}
