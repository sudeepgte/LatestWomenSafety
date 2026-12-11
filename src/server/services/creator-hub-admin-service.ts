import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";
import { notify, notifyAdmins } from "@/server/services/notification-service";
import type {
  Prisma,
  ReportCategory,
  ReportStatus,
  ReportTargetType,
  SocialModerationActionType,
} from "@prisma/client";

export async function submitReport(
  reporterId: string,
  input: {
    targetType: ReportTargetType;
    targetId: string;
    category: ReportCategory;
    explanation?: string | null;
  },
) {
  let targetAuthorId: string | null = null;
  let evidenceSnapshot: Prisma.InputJsonValue | undefined;

  if (input.targetType === "POST" || input.targetType === "REEL") {
    const post = await prisma.socialPost.findUnique({
      where: { id: input.targetId },
      select: { id: true, authorId: true, caption: true, category: true, kind: true },
    });
    if (!post) throw new AppError("Reported content not found.", 404, "NOT_FOUND");
    targetAuthorId = post.authorId;
    evidenceSnapshot = {
      kind: post.kind,
      category: post.category,
      captionPreview: post.caption.slice(0, 300),
    };
  } else if (input.targetType === "STORY") {
    const story = await prisma.socialStory.findUnique({
      where: { id: input.targetId },
      select: { id: true, authorId: true, caption: true, textContent: true, mediaType: true },
    });
    if (!story) throw new AppError("Reported story not found.", 404, "NOT_FOUND");
    targetAuthorId = story.authorId;
    evidenceSnapshot = {
      mediaType: story.mediaType,
      textPreview: (story.caption || story.textContent || "").slice(0, 200),
    };
  } else if (input.targetType === "COMMENT") {
    const comment = await prisma.socialComment.findUnique({
      where: { id: input.targetId },
      select: { id: true, authorId: true, body: true, postId: true },
    });
    if (!comment) throw new AppError("Reported comment not found.", 404, "NOT_FOUND");
    targetAuthorId = comment.authorId;
    evidenceSnapshot = { postId: comment.postId, bodyPreview: comment.body.slice(0, 300) };
  } else if (input.targetType === "MESSAGE") {
    const msg = await prisma.message.findUnique({
      where: { id: input.targetId },
      include: { conversation: { include: { participants: true } } },
    });
    if (!msg || !msg.conversation.participants.some((p) => p.userId === reporterId)) {
      throw new AppError("Reported message not found.", 404, "NOT_FOUND");
    }
    targetAuthorId = msg.senderId;
    evidenceSnapshot = { conversationId: msg.conversationId, bodyPreview: msg.body.slice(0, 300) };
  } else if (input.targetType === "GROUP") {
    const grp = await prisma.communityGroup.findUnique({
      where: { id: input.targetId },
      select: { id: true, ownerId: true, name: true, description: true },
    });
    if (!grp) throw new AppError("Reported group not found.", 404, "NOT_FOUND");
    targetAuthorId = grp.ownerId;
    evidenceSnapshot = { name: grp.name, descriptionPreview: grp.description.slice(0, 250) };
  } else if (input.targetType === "MEMBER") {
    const user = await prisma.user.findUnique({
      where: { id: input.targetId },
      select: { id: true, name: true, socialProfile: { select: { username: true, bio: true } } },
    });
    if (!user) throw new AppError("Reported member not found.", 404, "NOT_FOUND");
    targetAuthorId = user.id;
    evidenceSnapshot = {
      username: user.socialProfile?.username || null,
      bioPreview: user.socialProfile?.bio?.slice(0, 200) || null,
    };
  }

  if (targetAuthorId === reporterId) {
    throw new AppError("You cannot report your own content or profile.", 400, "SELF_REPORT");
  }

  const report = await prisma.contentReport.create({
    data: {
      reporterId,
      targetType: input.targetType,
      targetId: input.targetId,
      targetAuthorId,
      category: input.category,
      explanation: input.explanation?.trim() || null,
      evidenceSnapshot,
      status: "OPEN",
    },
  });

  await notifyAdmins({
    type: "GENERAL",
    title: `Creator Hub Report: ${input.targetType}`,
    body: `Category: ${input.category}. Review in Admin Creator Hub Moderation Queue.`,
    href: "/admin/creator-hub-reports",
  });

  return report;
}

export async function getAdminCreatorHubOverview() {
  const [totalPosts, totalReels, activeStories, totalGroups, openReports, restrictedAccounts, recentActions] =
    await Promise.all([
      prisma.socialPost.count({ where: { kind: { not: "REEL" }, status: "PUBLISHED" } }),
      prisma.socialPost.count({ where: { kind: "REEL", status: "PUBLISHED" } }),
      prisma.socialStory.count({ where: { status: "PUBLISHED", expiresAt: { gt: new Date() } } }),
      prisma.communityGroup.count({ where: { status: "ACTIVE" } }),
      prisma.contentReport.count({ where: { status: { in: ["OPEN", "UNDER_REVIEW"] } } }),
      prisma.socialProfile.count({ where: { creatorRestricted: true } }),
      prisma.socialModerationAction.count(),
    ]);

  return {
    totalPosts,
    totalReels,
    activeStories,
    totalGroups,
    openReports,
    restrictedAccounts,
    recentActions,
  };
}

export async function listAdminReports(opts: { status?: string; targetType?: string }) {
  const reports = await prisma.contentReport.findMany({
    where: {
      ...(opts.status && opts.status !== "ALL" ? { status: opts.status as ReportStatus } : {}),
      ...(opts.targetType && opts.targetType !== "ALL" ? { targetType: opts.targetType as ReportTargetType } : {}),
    },
    include: {
      reporter: { select: { id: true, name: true, socialProfile: { select: { username: true } } } },
      reviewedBy: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return reports;
}

export async function listAdminContent(opts: { type?: string; status?: string; q?: string }) {
  const q = opts.q?.trim();
  const posts = await prisma.socialPost.findMany({
    where: {
      ...(opts.type === "REEL" ? { kind: "REEL" } : opts.type === "POST" ? { kind: { not: "REEL" } } : {}),
      ...(opts.status && opts.status !== "ALL" ? { status: opts.status as "PUBLISHED" | "HIDDEN" | "REMOVED" } : {}),
      ...(q ? { caption: { contains: q, mode: "insensitive" } } : {}),
    },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          socialProfile: { select: { username: true, displayName: true } },
        },
      },
      group: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 80,
  });
  return posts;
}

export async function listAdminGroups(opts: { status?: string; q?: string }) {
  const q = opts.q?.trim();
  return prisma.communityGroup.findMany({
    where: {
      ...(opts.status && opts.status !== "ALL" ? { status: opts.status } : {}),
      ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
    },
    include: {
      owner: { select: { id: true, name: true, socialProfile: { select: { username: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 80,
  });
}

export async function listAdminRestrictedMembers() {
  const rows = await prisma.socialProfile.findMany({
    where: { creatorRestricted: true },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          memberProfile: { select: { avatarKey: true } },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });
  return rows.map((row) => ({
    ...row,
    avatarUrl: row.user.memberProfile?.avatarKey
      ? `/api/creator-hub/media/${row.user.memberProfile.avatarKey}`
      : null,
  }));
}

export async function listAdminModerationHistory() {
  return prisma.socialModerationAction.findMany({
    include: {
      admin: { select: { id: true, name: true } },
      report: { select: { id: true, category: true, targetType: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function performModerationAction(
  adminId: string,
  input: {
    reportId?: string | null;
    targetType: ReportTargetType;
    targetId: string;
    targetUserId?: string | null;
    action: SocialModerationActionType;
    reason: string;
    durationDays?: number;
  },
) {
  let affectedUserId = input.targetUserId || null;

  await prisma.$transaction(async (tx) => {
    if (input.action === "HIDE_CONTENT" || input.action === "REMOVE_CONTENT") {
      const nextStatus = input.action === "HIDE_CONTENT" ? "HIDDEN" : "REMOVED";
      if (input.targetType === "POST" || input.targetType === "REEL") {
        const p = await tx.socialPost.update({
          where: { id: input.targetId },
          data: { status: nextStatus, moderationNote: input.reason },
        });
        affectedUserId = affectedUserId || p.authorId;
      } else if (input.targetType === "STORY") {
        const s = await tx.socialStory.update({
          where: { id: input.targetId },
          data: { status: nextStatus },
        });
        affectedUserId = affectedUserId || s.authorId;
      } else if (input.targetType === "COMMENT") {
        const c = await tx.socialComment.update({
          where: { id: input.targetId },
          data: { isDeleted: true },
        });
        affectedUserId = affectedUserId || c.authorId;
      }
    } else if (input.action === "RESTORE_CONTENT") {
      if (input.targetType === "POST" || input.targetType === "REEL") {
        const p = await tx.socialPost.update({
          where: { id: input.targetId },
          data: { status: "PUBLISHED", moderationNote: null },
        });
        affectedUserId = affectedUserId || p.authorId;
      } else if (input.targetType === "STORY") {
        const s = await tx.socialStory.update({
          where: { id: input.targetId },
          data: { status: "PUBLISHED" },
        });
        affectedUserId = affectedUserId || s.authorId;
      }
    } else if (input.action === "RESTRICT_CREATOR_HUB" || input.action === "SUSPEND_SOCIAL_ACTIVITY") {
      const userId = affectedUserId || input.targetId;
      affectedUserId = userId;
      const until = input.durationDays
        ? new Date(Date.now() + input.durationDays * 24 * 60 * 60 * 1000)
        : null;
      await tx.socialProfile.updateMany({
        where: { userId },
        data: {
          creatorRestricted: true,
          restrictedReason: input.reason,
          restrictedUntil: until,
        },
      });
    } else if (input.action === "UNRESTRICT_MEMBER") {
      const userId = affectedUserId || input.targetId;
      affectedUserId = userId;
      await tx.socialProfile.updateMany({
        where: { userId },
        data: {
          creatorRestricted: false,
          restrictedReason: null,
          restrictedUntil: null,
        },
      });
    } else if (input.action === "ARCHIVE_GROUP" || input.action === "DELETE_GROUP") {
      const g = await tx.communityGroup.update({
        where: { id: input.targetId },
        data: { status: input.action === "ARCHIVE_GROUP" ? "ARCHIVED" : "REMOVED" },
      });
      affectedUserId = affectedUserId || g.ownerId;
    }

    if (input.reportId) {
      await tx.contentReport.update({
        where: { id: input.reportId },
        data: {
          status: input.action === "DISMISS_REPORT" ? "DISMISSED" : "ACTION_TAKEN",
          reviewedById: adminId,
          resolutionNote: input.reason,
        },
      });
    }

    await tx.socialModerationAction.create({
      data: {
        adminId,
        reportId: input.reportId || null,
        targetType: input.targetType,
        targetId: input.targetId,
        targetUserId: affectedUserId,
        action: input.action,
        reason: input.reason,
      },
    });
  });

  await audit({
    actorId: adminId,
    action: `CREATOR_HUB_${input.action}`,
    resourceType: input.targetType,
    resourceId: input.targetId,
    reason: input.reason,
    metadata: { reportId: input.reportId, targetUserId: affectedUserId },
  });

  if (affectedUserId && input.action !== "DISMISS_REPORT") {
    await notify({
      userId: affectedUserId,
      type: "GENERAL",
      title: "Creator Hub Moderation Notice",
      body: `Action: ${input.action.replaceAll("_", " ")}. Reason: ${input.reason}`,
      href: "/dashboard/creator-hub/settings",
      email: false,
    });
  }

  return { ok: true };
}
