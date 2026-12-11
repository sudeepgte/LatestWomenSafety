import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { notify } from "@/server/services/notification-service";
import {
  assertCreatorNotRestricted,
  ensureSocialProfile,
  isBlockedBetween,
  isFollowing,
} from "@/server/services/creator-hub-authz";
import type { GroupMemberRole, GroupPrivacyType } from "@prisma/client";

function slugifyGroup(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const rand = Math.random().toString(36).slice(2, 7);
  return `${base || "community"}-${rand}`;
}

async function getGroupRole(groupId: string, userId: string): Promise<GroupMemberRole | null> {
  const mem = await prisma.groupMembership.findUnique({
    where: { groupId_userId: { groupId, userId } },
    select: { role: true },
  });
  return mem?.role ?? null;
}

async function ensureGroupConversation(groupId: string, memberIds: string[]) {
  const conv = await prisma.conversation.upsert({
    where: {
      module_subjectType_subjectId: {
        module: "CREATOR_HUB",
        subjectType: "COMMUNITY_GROUP",
        subjectId: groupId,
      },
    },
    update: {},
    create: {
      module: "CREATOR_HUB",
      subjectType: "COMMUNITY_GROUP",
      subjectId: groupId,
      socialMeta: {
        create: {
          kind: "GROUP",
          groupId,
          status: "ACTIVE",
        },
      },
    },
  });

  if (memberIds.length > 0) {
    for (const userId of memberIds) {
      await prisma.conversationParticipant.upsert({
        where: { conversationId_userId: { conversationId: conv.id, userId } },
        update: { blocked: false },
        create: { conversationId: conv.id, userId },
      });
    }
  }
  return conv;
}

export async function createGroup(
  ownerId: string,
  input: {
    name: string;
    description: string;
    category: string;
    privacy: GroupPrivacyType;
    guidelines?: string | null;
    avatarFileId?: string | null;
    coverFileId?: string | null;
    inviteUserIds?: string[];
  },
) {
  await assertCreatorNotRestricted(ownerId, "GROUP");
  const slug = slugifyGroup(input.name);

  const group = await prisma.$transaction(async (tx) => {
    const created = await tx.communityGroup.create({
      data: {
        name: input.name.trim(),
        slug,
        description: input.description.trim(),
        category: input.category,
        privacy: input.privacy,
        guidelines: input.guidelines?.trim() || null,
        avatarFileId: input.avatarFileId || null,
        coverFileId: input.coverFileId || null,
        ownerId,
        memberCount: 1,
      },
    });
    await tx.groupMembership.create({
      data: { groupId: created.id, userId: ownerId, role: "OWNER" },
    });
    return created;
  });

  await ensureGroupConversation(group.id, [ownerId]);

  if (input.inviteUserIds && input.inviteUserIds.length > 0) {
    for (const inviteeId of input.inviteUserIds) {
      if (inviteeId === ownerId) continue;
      try {
        await inviteToGroup(ownerId, group.id, inviteeId);
      } catch {
        // Skip ineligible invitees without failing group creation
      }
    }
  }

  return group;
}

export async function listGroups(viewerId: string, opts: { filter?: string; q?: string; category?: string }) {
  await ensureSocialProfile(viewerId);
  const q = opts.q?.trim();
  const category = opts.category && opts.category !== "ALL" ? opts.category : undefined;

  const [myMemberships, myInvites, myJoinReqs, allGroups, myCount, discoverCount] = await Promise.all([
    prisma.groupMembership.findMany({
      where: { userId: viewerId },
      select: { groupId: true, role: true },
    }),
    prisma.groupInvitation.findMany({
      where: { inviteeId: viewerId, status: "PENDING" },
      include: {
        group: { select: { id: true, name: true, category: true, privacy: true, memberCount: true } },
        inviter: {
          select: {
            id: true,
            name: true,
            socialProfile: { select: { displayName: true, username: true } },
          },
        },
      },
    }),
    prisma.groupJoinRequest.findMany({
      where: { userId: viewerId, status: "PENDING" },
      select: { groupId: true },
    }),
    prisma.communityGroup.findMany({
      where: {
        status: "ACTIVE",
        ...(category ? { category } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
        ...(opts.filter === "my"
          ? { members: { some: { userId: viewerId } } }
          : {
              OR: [
                { privacy: { in: ["COMMUNITY", "PRIVATE"] } },
                { members: { some: { userId: viewerId } } },
              ],
            }),
      },
      orderBy: [{ memberCount: "desc" }, { createdAt: "desc" }],
      take: 40,
    }),
    prisma.communityGroup.count({
      where: { status: "ACTIVE", members: { some: { userId: viewerId } } },
    }),
    prisma.communityGroup.count({
      where: {
        status: "ACTIVE",
        OR: [
          { privacy: { in: ["COMMUNITY", "PRIVATE"] } },
          { members: { some: { userId: viewerId } } },
        ],
      },
    }),
  ]);

  const roleMap = new Map(myMemberships.map((m) => [m.groupId, m.role]));
  const reqSet = new Set(myJoinReqs.map((r) => r.groupId));

  return {
    counts: { my: myCount, discover: discoverCount },
    groups: allGroups.map((g) => ({
      id: g.id,
      name: g.name,
      slug: g.slug,
      description: g.description,
      category: g.category,
      privacy: g.privacy,
      memberCount: g.memberCount,
      avatarUrl: g.avatarFileId ? `/api/creator-hub/media/${g.avatarFileId}` : null,
      coverUrl: g.coverFileId ? `/api/creator-hub/media/${g.coverFileId}` : null,
      myRole: roleMap.get(g.id) ?? null,
      isMember: roleMap.has(g.id),
      hasPendingRequest: reqSet.has(g.id),
    })),
    invitations: myInvites.map((inv) => ({
      id: inv.id,
      group: inv.group,
      inviterName: inv.inviter.socialProfile?.displayName || inv.inviter.name,
      createdAt: inv.createdAt.toISOString(),
    })),
  };
}

export async function getGroupDetail(viewerId: string, groupId: string) {
  await ensureSocialProfile(viewerId);
  const group = await prisma.communityGroup.findUnique({
    where: { id: groupId },
  });
  if (!group || group.status === "REMOVED") {
    throw new AppError("Community group not found.", 404, "NOT_FOUND");
  }

  const membership = await prisma.groupMembership.findUnique({
    where: { groupId_userId: { groupId, userId: viewerId } },
  });

  if (group.privacy === "INVITE_ONLY" && !membership) {
    const invited = await prisma.groupInvitation.findUnique({
      where: { groupId_inviteeId: { groupId, inviteeId: viewerId } },
    });
    if (!invited || invited.status !== "PENDING") {
      throw new AppError("This invite-only group is private.", 403, "FORBIDDEN");
    }
  }

  const isMember = Boolean(membership);
  const isAdminOrMod = Boolean(membership && ["OWNER", "ADMIN", "MODERATOR"].includes(membership.role));
  const canViewPosts = isMember || group.privacy === "COMMUNITY";

  const [members, joinRequests, posts, conv, pendingReq] = await Promise.all([
    isMember || group.privacy === "COMMUNITY"
      ? prisma.groupMembership.findMany({
          where: { groupId },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                memberProfile: { select: { avatarKey: true } },
                socialProfile: { select: { username: true, displayName: true } },
              },
            },
          },
          orderBy: { joinedAt: "asc" },
          take: 100,
        })
      : Promise.resolve([]),
    isAdminOrMod
      ? prisma.groupJoinRequest.findMany({
          where: { groupId, status: "PENDING" },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                memberProfile: { select: { avatarKey: true } },
                socialProfile: { select: { username: true, displayName: true } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    canViewPosts
      ? prisma.socialPost.findMany({
          where: { groupId, status: "PUBLISHED" },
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
          orderBy: { createdAt: "desc" },
          take: 30,
        })
      : Promise.resolve([]),
    isMember ? ensureGroupConversation(groupId, [viewerId]) : Promise.resolve(null),
    !isMember
      ? prisma.groupJoinRequest.findUnique({ where: { groupId_userId: { groupId, userId: viewerId } } })
      : Promise.resolve(null),
  ]);

  const postIds = posts.map((p) => p.id);
  const [likes, saves] = await Promise.all([
    prisma.socialLike.findMany({ where: { userId: viewerId, postId: { in: postIds } }, select: { postId: true } }),
    prisma.savedContent.findMany({ where: { userId: viewerId, postId: { in: postIds } }, select: { postId: true } }),
  ]);
  const likedSet = new Set(likes.map((l) => l.postId));
  const savedSet = new Set(saves.map((s) => s.postId));

  return {
    group: {
      id: group.id,
      name: group.name,
      slug: group.slug,
      description: group.description,
      category: group.category,
      privacy: group.privacy,
      guidelines: group.guidelines,
      pinnedAnnouncement: group.pinnedAnnouncement,
      status: group.status,
      memberCount: group.memberCount,
      ownerId: group.ownerId,
      avatarUrl: group.avatarFileId ? `/api/creator-hub/media/${group.avatarFileId}` : null,
      coverUrl: group.coverFileId ? `/api/creator-hub/media/${group.coverFileId}` : null,
      myRole: membership?.role ?? null,
      isMember,
      hasPendingRequest: pendingReq?.status === "PENDING",
      conversationId: conv?.id ?? null,
    },
    members: members.map((m) => ({
      userId: m.userId,
      role: m.role,
      joinedAt: m.joinedAt.toISOString(),
      displayName: m.user.socialProfile?.displayName || m.user.name,
      username: m.user.socialProfile?.username || `member_${m.userId.slice(-5)}`,
      avatarUrl: m.user.memberProfile?.avatarKey
        ? `/api/creator-hub/media/${m.user.memberProfile.avatarKey}`
        : null,
    })),
    joinRequests: joinRequests.map((r) => ({
      id: r.id,
      userId: r.userId,
      note: r.note,
      createdAt: r.createdAt.toISOString(),
      displayName: r.user.socialProfile?.displayName || r.user.name,
      username: r.user.socialProfile?.username || `member_${r.userId.slice(-5)}`,
    })),
    posts: posts.map((p) => ({
      id: p.id,
      kind: p.kind,
      caption: p.caption,
      category: p.category,
      hashtags: p.hashtags,
      audience: p.audience,
      status: p.status,
      commentsDisabled: p.commentsDisabled,
      likeCount: p.likeCount,
      commentCount: p.commentCount,
      shareCount: p.shareCount,
      saveCount: p.saveCount,
      createdAt: p.createdAt.toISOString(),
      group: p.group,
      author: {
        id: p.author.id,
        displayName: p.author.socialProfile?.displayName || p.author.name,
        username: p.author.socialProfile?.username || `member_${p.author.id.slice(-5)}`,
        avatarUrl: p.author.memberProfile?.avatarKey
          ? `/api/creator-hub/media/${p.author.memberProfile.avatarKey}`
          : null,
      },
      media: p.media.map((m) => ({
        id: m.id,
        fileId: m.fileId,
        url: `/api/creator-hub/media/${m.fileId}`,
        mediaType: m.mediaType,
      })),
      viewerState: {
        isOwner: p.authorId === viewerId,
        isLiked: likedSet.has(p.id),
        isSaved: savedSet.has(p.id),
        isFollowingAuthor: false,
      },
    })),
  };
}

export async function updateGroup(
  actorId: string,
  groupId: string,
  input: {
    name?: string;
    description?: string;
    category?: string;
    privacy?: GroupPrivacyType;
    guidelines?: string | null;
    pinnedAnnouncement?: string | null;
    avatarFileId?: string | null;
    coverFileId?: string | null;
  },
) {
  const role = await getGroupRole(groupId, actorId);
  if (!role || !["OWNER", "ADMIN"].includes(role)) {
    throw new AppError("Only group administrators can update group details.", 403, "FORBIDDEN");
  }
  const updated = await prisma.communityGroup.update({
    where: { id: groupId },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.privacy !== undefined ? { privacy: input.privacy } : {}),
      ...(input.guidelines !== undefined ? { guidelines: input.guidelines } : {}),
      ...(input.pinnedAnnouncement !== undefined ? { pinnedAnnouncement: input.pinnedAnnouncement } : {}),
      ...(input.avatarFileId !== undefined ? { avatarFileId: input.avatarFileId } : {}),
      ...(input.coverFileId !== undefined ? { coverFileId: input.coverFileId } : {}),
    },
  });

  if (input.pinnedAnnouncement) {
    const members = await prisma.groupMembership.findMany({
      where: { groupId, userId: { not: actorId } },
      select: { userId: true },
      take: 100,
    });
    for (const m of members) {
      await notify({
        userId: m.userId,
        type: "GENERAL",
        title: `Announcement in ${updated.name}`,
        body: input.pinnedAnnouncement.slice(0, 180),
        href: `/dashboard/creator-hub/groups/${groupId}`,
        email: false,
      });
    }
  }

  return updated;
}

export async function requestJoinGroup(userId: string, groupId: string, note?: string) {
  await assertCreatorNotRestricted(userId);
  const group = await prisma.communityGroup.findUnique({ where: { id: groupId } });
  if (!group || group.status !== "ACTIVE") throw new AppError("Group not found.", 404, "NOT_FOUND");
  if (group.privacy === "INVITE_ONLY") {
    throw new AppError("This group is invite-only.", 403, "INVITE_ONLY");
  }

  const existing = await prisma.groupMembership.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
  if (existing) return { joined: true, status: "MEMBER" as const };

  if (group.privacy === "COMMUNITY") {
    await prisma.$transaction([
      prisma.groupMembership.create({ data: { groupId, userId, role: "MEMBER" } }),
      prisma.communityGroup.update({ where: { id: groupId }, data: { memberCount: { increment: 1 } } }),
    ]);
    await ensureGroupConversation(groupId, [userId]);
    return { joined: true, status: "MEMBER" as const };
  }

  await prisma.groupJoinRequest.upsert({
    where: { groupId_userId: { groupId, userId } },
    update: { status: "PENDING", note: note?.trim() || null },
    create: { groupId, userId, status: "PENDING", note: note?.trim() || null },
  });

  const { profile } = await ensureSocialProfile(userId);
  await notify({
    userId: group.ownerId,
    type: "GENERAL",
    title: `Join request for ${group.name}`,
    body: `${profile.displayName} requested to join ${group.name}.`,
    href: `/dashboard/creator-hub/groups/${groupId}`,
    email: false,
  });

  return { joined: false, status: "PENDING" as const };
}

export async function respondJoinRequest(
  actorId: string,
  groupId: string,
  requestId: string,
  decision: "ACCEPT" | "REJECT",
) {
  const role = await getGroupRole(groupId, actorId);
  if (!role || !["OWNER", "ADMIN"].includes(role)) {
    throw new AppError("Only group administrators can review join requests.", 403, "FORBIDDEN");
  }
  const reqRow = await prisma.groupJoinRequest.findUnique({
    where: { id: requestId },
    include: { group: true },
  });
  if (!reqRow || reqRow.groupId !== groupId || reqRow.status !== "PENDING") {
    throw new AppError("Join request not found.", 404, "NOT_FOUND");
  }

  if (decision === "REJECT") {
    await prisma.groupJoinRequest.update({ where: { id: requestId }, data: { status: "REJECTED" } });
    return { status: "REJECTED" as const };
  }

  await prisma.$transaction([
    prisma.groupJoinRequest.update({ where: { id: requestId }, data: { status: "ACCEPTED" } }),
    prisma.groupMembership.upsert({
      where: { groupId_userId: { groupId, userId: reqRow.userId } },
      update: {},
      create: { groupId, userId: reqRow.userId, role: "MEMBER" },
    }),
    prisma.communityGroup.update({ where: { id: groupId }, data: { memberCount: { increment: 1 } } }),
  ]);

  await ensureGroupConversation(groupId, [reqRow.userId]);
  await notify({
    userId: reqRow.userId,
    type: "GENERAL",
    title: `Welcome to ${reqRow.group.name}`,
    body: `Your request to join ${reqRow.group.name} was approved.`,
    href: `/dashboard/creator-hub/groups/${groupId}`,
    email: false,
  });

  return { status: "ACCEPTED" as const };
}

export async function inviteToGroup(actorId: string, groupId: string, inviteeId: string) {
  const role = await getGroupRole(groupId, actorId);
  if (!role || !["OWNER", "ADMIN", "MODERATOR"].includes(role)) {
    throw new AppError("You do not have permission to invite members to this group.", 403, "FORBIDDEN");
  }
  if (await isBlockedBetween(actorId, inviteeId)) {
    throw new AppError("Cannot invite this member.", 403, "BLOCKED");
  }
  const inviteeSettings = await prisma.socialPrivacySettings.findUnique({
    where: { userId: inviteeId },
    select: { allowGroupInvites: true },
  });
  if (inviteeSettings?.allowGroupInvites === "NONE") {
    throw new AppError("This member has disabled group invitations.", 403, "FORBIDDEN");
  }
  if (inviteeSettings?.allowGroupInvites === "FOLLOWERS" && !(await isFollowing(actorId, inviteeId))) {
    throw new AppError("Only followers can invite this member to groups.", 403, "FORBIDDEN");
  }

  const already = await prisma.groupMembership.findUnique({
    where: { groupId_userId: { groupId, userId: inviteeId } },
  });
  if (already) return { alreadyMember: true };

  const group = await prisma.communityGroup.findUnique({ where: { id: groupId }, select: { name: true } });
  const inv = await prisma.groupInvitation.upsert({
    where: { groupId_inviteeId: { groupId, inviteeId } },
    update: { inviterId: actorId, status: "PENDING" },
    create: { groupId, inviterId: actorId, inviteeId, status: "PENDING" },
  });

  const { profile } = await ensureSocialProfile(actorId);
  await notify({
    userId: inviteeId,
    type: "GENERAL",
    title: `Group invitation: ${group?.name || "Community Group"}`,
    body: `${profile.displayName} invited you to join ${group?.name || "a community group"}.`,
    href: "/dashboard/creator-hub/groups",
    email: false,
  });

  return inv;
}

export async function respondGroupInvite(userId: string, inviteId: string, decision: "ACCEPT" | "REJECT") {
  const inv = await prisma.groupInvitation.findUnique({ where: { id: inviteId } });
  if (!inv || inv.inviteeId !== userId || inv.status !== "PENDING") {
    throw new AppError("Invitation not found.", 404, "NOT_FOUND");
  }
  if (decision === "REJECT") {
    await prisma.groupInvitation.update({ where: { id: inviteId }, data: { status: "REJECTED" } });
    return { status: "REJECTED" as const };
  }
  await prisma.$transaction([
    prisma.groupInvitation.update({ where: { id: inviteId }, data: { status: "ACCEPTED" } }),
    prisma.groupMembership.upsert({
      where: { groupId_userId: { groupId: inv.groupId, userId } },
      update: {},
      create: { groupId: inv.groupId, userId, role: "MEMBER" },
    }),
    prisma.communityGroup.update({ where: { id: inv.groupId }, data: { memberCount: { increment: 1 } } }),
  ]);
  await ensureGroupConversation(inv.groupId, [userId]);
  return { status: "ACCEPTED" as const, groupId: inv.groupId };
}

export async function leaveGroup(userId: string, groupId: string) {
  const membership = await prisma.groupMembership.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
  if (!membership) throw new AppError("You are not a member of this group.", 404, "NOT_FOUND");
  if (membership.role === "OWNER") {
    throw new AppError("Transfer ownership before leaving or archive the group.", 400, "OWNER_CANNOT_LEAVE");
  }
  await prisma.$transaction([
    prisma.groupMembership.delete({ where: { id: membership.id } }),
    prisma.communityGroup.update({ where: { id: groupId }, data: { memberCount: { decrement: 1 } } }),
  ]);
  return { left: true };
}

export async function updateGroupMemberRole(
  actorId: string,
  groupId: string,
  targetUserId: string,
  newRole: "ADMIN" | "MODERATOR" | "MEMBER",
) {
  const actorRole = await getGroupRole(groupId, actorId);
  if (actorRole !== "OWNER" && actorRole !== "ADMIN") {
    throw new AppError("Only group owners or admins can manage roles.", 403, "FORBIDDEN");
  }
  const target = await prisma.groupMembership.findUnique({
    where: { groupId_userId: { groupId, userId: targetUserId } },
  });
  if (!target) throw new AppError("Member not found in group.", 404, "NOT_FOUND");
  if (target.role === "OWNER") throw new AppError("Cannot demote the group owner.", 400, "FORBIDDEN");

  return prisma.groupMembership.update({
    where: { id: target.id },
    data: { role: newRole },
  });
}

export async function removeGroupMember(actorId: string, groupId: string, targetUserId: string) {
  const actorRole = await getGroupRole(groupId, actorId);
  if (!actorRole || !["OWNER", "ADMIN"].includes(actorRole)) {
    throw new AppError("Only group administrators can remove members.", 403, "FORBIDDEN");
  }
  const target = await prisma.groupMembership.findUnique({
    where: { groupId_userId: { groupId, userId: targetUserId } },
  });
  if (!target) throw new AppError("Member not found in group.", 404, "NOT_FOUND");
  if (target.role === "OWNER") throw new AppError("Cannot remove the group owner.", 400, "FORBIDDEN");

  await prisma.$transaction([
    prisma.groupMembership.delete({ where: { id: target.id } }),
    prisma.communityGroup.update({ where: { id: groupId }, data: { memberCount: { decrement: 1 } } }),
  ]);
  return { removed: true };
}

export async function archiveGroup(actorId: string, groupId: string) {
  const role = await getGroupRole(groupId, actorId);
  if (role !== "OWNER") {
    throw new AppError("Only the group owner can archive this group.", 403, "FORBIDDEN");
  }
  return prisma.communityGroup.update({
    where: { id: groupId },
    data: { status: "ARCHIVED" },
  });
}
