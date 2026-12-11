import { AppError } from "@/lib/errors";
import { encodeChatMessage, messagePreviewText, parseChatMessage } from "@/lib/chat-message";
import { prisma } from "@/server/database/prisma";
import { publishUserEvent } from "@/server/redis/pubsub";
import { notify } from "@/server/services/notification-service";
import {
  assertCreatorNotRestricted,
  canViewPost,
  canViewStory,
  ensureSocialProfile,
  isBlockedBetween,
  isFollowing,
  isMutualFollowing,
} from "@/server/services/creator-hub-authz";

function directSubjectId(userA: string, userB: string) {
  return [userA, userB].sort().join(":");
}

export async function listSocialConversations(userId: string, includeArchived = false) {
  await ensureSocialProfile(userId);
  const rows = await prisma.conversation.findMany({
    where: {
      module: "CREATOR_HUB",
      participants: { some: { userId, blocked: false } },
    },
    include: {
      socialMeta: {
        include: { group: { select: { id: true, name: true, avatarFileId: true } } },
      },
      socialStates: { where: { userId } },
      participants: {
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
      },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
    take: 60,
  });

  const result = [];
  for (const conv of rows) {
    const state = conv.socialStates[0];
    if (!includeArchived && state?.archived) continue;
    if (includeArchived && !state?.archived) continue;

    const myPart = conv.participants.find((p) => p.userId === userId);
    const otherPart = conv.participants.find((p) => p.userId !== userId);
    if (conv.socialMeta?.kind === "DIRECT" && otherPart && (await isBlockedBetween(userId, otherPart.userId))) {
      continue;
    }

    const visibleAfter = [state?.clearedAt, state?.deletedAt].filter(Boolean) as Date[];
    const since = visibleAfter.length ? new Date(Math.max(...visibleAfter.map((d) => d.getTime()))) : null;
    const lastMsg = await prisma.message.findFirst({
      where: {
        conversationId: conv.id,
        hides: { none: { userId } },
        ...(since ? { createdAt: { gt: since } } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
    if (state?.deletedAt && !lastMsg) continue;

    const unreadCount = await prisma.message.count({
      where: {
        conversationId: conv.id,
        senderId: { not: userId },
        hides: { none: { userId } },
        ...(myPart?.lastReadAt ? { createdAt: { gt: myPart.lastReadAt } } : {}),
        ...(since ? { createdAt: { gt: since } } : {}),
      },
    });

    const isGroup = conv.socialMeta?.kind === "GROUP";
    const mutedUntil = state?.mutedUntil ?? null;
    const muted = Boolean(state?.muted) && (!mutedUntil || mutedUntil.getTime() > Date.now());
    const fallbackTitle = conv.participants
      .filter((p) => p.userId !== userId)
      .map((p) => p.user.socialProfile?.displayName || p.user.name)
      .slice(0, 3)
      .join(", ");

    result.push({
      id: conv.id,
      kind: isGroup ? ("GROUP" as const) : ("DIRECT" as const),
      status: conv.socialMeta?.status || "ACTIVE",
      isPendingIncomingRequest:
        conv.socialMeta?.status === "REQUEST_PENDING" && conv.socialMeta.initiatorId !== userId,
      muted,
      archived: Boolean(state?.archived),
      pinned: Boolean(state?.pinned),
      markedUnread: Boolean(state?.markedUnread),
      unreadCount: state?.markedUnread ? Math.max(unreadCount, 1) : unreadCount,
      title: isGroup
        ? conv.socialMeta?.group?.name || fallbackTitle || "Group conversation"
        : otherPart?.user.socialProfile?.displayName || otherPart?.user.name || "Member",
      subtitle: isGroup
        ? `${conv.participants.length} members`
        : `@${otherPart?.user.socialProfile?.username || otherPart?.user.id.slice(-5) || "member"}`,
      avatarUrl: isGroup
        ? conv.socialMeta?.group?.avatarFileId
          ? `/api/creator-hub/media/${conv.socialMeta.group.avatarFileId}`
          : null
        : otherPart?.user.memberProfile?.avatarKey
          ? `/api/creator-hub/media/${otherPart.user.memberProfile.avatarKey}`
          : null,
      peerUserId: isGroup ? null : otherPart?.userId ?? null,
      groupId: conv.socialMeta?.groupId ?? null,
      lastMessagePreview: lastMsg ? (lastMsg.unsentAt ? "Message unsent" : messagePreviewText(lastMsg.body)) : "No messages yet",
      lastMessageAt: (lastMsg?.createdAt ?? conv.createdAt).toISOString(),
    });
  }

  return result.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
  });
}

export async function openOrCreateDirectConversation(userId: string, targetUserId: string) {
  await assertCreatorNotRestricted(userId, "MESSAGE");
  if (userId === targetUserId) throw new AppError("Cannot message yourself.", 400, "SELF_CHAT");
  if (await isBlockedBetween(userId, targetUserId)) {
    throw new AppError("You cannot message this member.", 403, "BLOCKED");
  }

  const subjectId = directSubjectId(userId, targetUserId);
  const existing = await prisma.conversation.findUnique({
    where: {
      module_subjectType_subjectId: {
        module: "CREATOR_HUB",
        subjectType: "SOCIAL_DIRECT",
        subjectId,
      },
    },
    include: { socialMeta: true },
  });
  if (existing) return existing;

  const [mutual, followsTarget, targetPrivacy] = await Promise.all([
    isMutualFollowing(userId, targetUserId),
    isFollowing(userId, targetUserId),
    prisma.socialPrivacySettings.findUnique({
      where: { userId: targetUserId },
      select: { allowMessageRequests: true },
    }),
  ]);

  const rule = targetPrivacy?.allowMessageRequests || "MUTUALS";
  if (rule === "NONE") {
    throw new AppError("This member is not accepting new message requests.", 403, "MESSAGE_NOT_ALLOWED");
  }
  if (rule === "MUTUALS" && !mutual) {
    throw new AppError("Messaging is limited to mutual approved followers.", 403, "MESSAGE_NOT_ALLOWED");
  }
  if (rule === "FOLLOWERS" && !followsTarget && !mutual) {
    throw new AppError("Only approved followers can message this member.", 403, "MESSAGE_NOT_ALLOWED");
  }

  const initialStatus = mutual ? "ACTIVE" : "REQUEST_PENDING";

  const created = await prisma.conversation.create({
    data: {
      module: "CREATOR_HUB",
      subjectType: "SOCIAL_DIRECT",
      subjectId,
      participants: {
        create: [{ userId }, { userId: targetUserId }],
      },
      socialMeta: {
        create: {
          kind: "DIRECT",
          status: initialStatus,
          initiatorId: userId,
        },
      },
    },
    include: { socialMeta: true },
  });

  return created;
}

export async function respondMessageRequest(userId: string, conversationId: string, accept: boolean) {
  const conv = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { participants: true, socialMeta: true },
  });
  if (!conv || conv.module !== "CREATOR_HUB" || !conv.participants.some((p) => p.userId === userId)) {
    throw new AppError("Conversation not found.", 404, "NOT_FOUND");
  }
  if (conv.socialMeta?.initiatorId === userId) {
    throw new AppError("Only the recipient can respond to this message request.", 403, "FORBIDDEN");
  }
  await prisma.socialConversationMeta.update({
    where: { conversationId },
    data: { status: accept ? "ACTIVE" : "DECLINED" },
  });
  return { status: accept ? "ACTIVE" : "DECLINED" };
}

export async function getSocialConversationMessages(viewerId: string, conversationId: string, markRead = true) {
  const conv = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      participants: {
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
      },
      socialMeta: { include: { group: { select: { id: true, name: true } } } },
    },
  });
  if (!conv || conv.module !== "CREATOR_HUB") {
    throw new AppError("Conversation not found.", 404, "NOT_FOUND");
  }
  const myPart = conv.participants.find((p) => p.userId === viewerId && !p.blocked);
  if (!myPart) {
    throw new AppError("You are not a participant in this conversation.", 403, "FORBIDDEN");
  }

  const now = new Date();
  const [viewerPrivacy, state] = await Promise.all([
    prisma.socialPrivacySettings.findUnique({
      where: { userId: viewerId },
      select: { showReadReceipts: true },
    }),
    prisma.socialConversationUserState.findUnique({
      where: { conversationId_userId: { conversationId, userId: viewerId } },
    }),
  ]);
  await prisma.message.updateMany({
    where: { conversationId, senderId: { not: viewerId }, deliveredAt: null },
    data: { deliveredAt: now },
  });
  if (markRead) {
    await prisma.conversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId: viewerId } },
      data: { lastReadAt: now },
    });
    await prisma.socialConversationUserState.updateMany({
      where: { conversationId, userId: viewerId },
      data: { markedUnread: false },
    });
    if (viewerPrivacy?.showReadReceipts !== false) {
      const senderIds = conv.participants.filter((p) => p.userId !== viewerId).map((p) => p.userId);
      const senderPrivacy = await prisma.socialPrivacySettings.findMany({
        where: { userId: { in: senderIds } },
        select: { userId: true, showReadReceipts: true },
      });
      const hiddenReceipts = new Set(senderPrivacy.filter((row) => row.showReadReceipts === false).map((row) => row.userId));
      await prisma.message.updateMany({
        where: {
          conversationId,
          senderId: { not: viewerId, notIn: [...hiddenReceipts] },
          readAt: null,
        },
        data: { readAt: now },
      });
    }
  }

  const visibleAfter = [state?.clearedAt, state?.deletedAt].filter(Boolean) as Date[];
  const since = visibleAfter.length ? new Date(Math.max(...visibleAfter.map((d) => d.getTime()))) : null;
  const previousReadAt = myPart.lastReadAt;

  const rawMessages = await prisma.message.findMany({
    where: {
      conversationId,
      hides: { none: { userId: viewerId } },
      ...(since ? { createdAt: { gt: since } } : {}),
    },
    include: {
      sender: {
        select: {
          id: true,
          name: true,
          memberProfile: { select: { avatarKey: true } },
          socialProfile: { select: { username: true, displayName: true } },
        },
      },
      socialReactions: {
        select: { emoji: true, userId: true },
      },
      replyTo: {
        select: {
          id: true,
          body: true,
          unsentAt: true,
          sender: { select: { name: true, socialProfile: { select: { displayName: true } } } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
    take: 200,
  });

  // Revalidate any SHARED_CONTENT references dynamically so private/deleted posts never leak!
  const formatted = [];
  let firstUnreadId: string | null = null;
  for (const msg of rawMessages) {
    if (
      !firstUnreadId &&
      msg.senderId !== viewerId &&
      previousReadAt &&
      msg.createdAt > previousReadAt
    ) {
      firstUnreadId = msg.id;
    }
    if (msg.unsentAt) {
      formatted.push({
        id: msg.id,
        conversationId: msg.conversationId,
        senderId: msg.senderId,
        senderName: msg.sender.socialProfile?.displayName || msg.sender.name,
        senderUsername: msg.sender.socialProfile?.username || `member_${msg.senderId.slice(-5)}`,
        senderAvatarUrl: msg.sender.memberProfile?.avatarKey
          ? `/api/creator-hub/media/${msg.sender.memberProfile.avatarKey}`
          : null,
        parsed: { kind: "TEXT" as const, text: "This message was unsent." },
        reactions: [],
        createdAt: msg.createdAt.toISOString(),
        readAt: msg.readAt?.toISOString() ?? null,
        deliveredAt: msg.deliveredAt?.toISOString() ?? null,
        editedAt: null,
        unsent: true,
        forwarded: msg.forwarded,
        pinned: msg.pinned,
        replyTo: null,
      });
      continue;
    }
    const parsed = parseChatMessage(msg.body);
    let resolvedParsed = parsed;
    if (parsed.kind === "SHARED_CONTENT") {
      const post = await prisma.socialPost.findUnique({
        where: { id: parsed.shared.postId },
        select: { id: true, authorId: true, audience: true, status: true, groupId: true },
      });
      let allowed = post ? await canViewPost(viewerId, post) : false;
      if (!post) {
        const story = await prisma.socialStory.findUnique({
          where: { id: parsed.shared.postId },
          select: { id: true, authorId: true, audience: true, status: true, expiresAt: true },
        });
        allowed = story ? await canViewStory(viewerId, story) : false;
        if (story && story.expiresAt <= new Date()) allowed = false;
      }
      if (!allowed) {
        resolvedParsed = {
          kind: "SHARED_CONTENT",
          text: "Content Unavailable",
          shared: {
            postId: parsed.shared.postId,
            contentType: parsed.shared.contentType,
            creatorName: "Unavailable",
            captionPreview: "Content Unavailable — this post was removed or is restricted by privacy settings.",
            thumbnailFileId: null,
          },
        };
      }
    }

    formatted.push({
      id: msg.id,
      conversationId: msg.conversationId,
      senderId: msg.senderId,
      senderName: msg.sender.socialProfile?.displayName || msg.sender.name,
      senderUsername: msg.sender.socialProfile?.username || `member_${msg.senderId.slice(-5)}`,
      senderAvatarUrl: msg.sender.memberProfile?.avatarKey
        ? `/api/creator-hub/media/${msg.sender.memberProfile.avatarKey}`
        : null,
      parsed: resolvedParsed,
      reactions: Object.entries(
        msg.socialReactions.reduce<Record<string, { count: number; byMe: boolean }>>((acc, r) => {
          const cur = acc[r.emoji] ?? { count: 0, byMe: false };
          cur.count += 1;
          if (r.userId === viewerId) cur.byMe = true;
          acc[r.emoji] = cur;
          return acc;
        }, {}),
      ).map(([emoji, info]) => ({ emoji, count: info.count, byMe: info.byMe })),
      createdAt: msg.createdAt.toISOString(),
      readAt: msg.readAt?.toISOString() ?? null,
      deliveredAt: msg.deliveredAt?.toISOString() ?? null,
      editedAt: msg.editedAt?.toISOString() ?? null,
      unsent: false,
      forwarded: msg.forwarded,
      pinned: msg.pinned,
      replyTo: msg.replyTo
        ? {
            id: msg.replyTo.id,
            senderName: msg.replyTo.sender.socialProfile?.displayName || msg.replyTo.sender.name,
            preview: msg.replyTo.unsentAt ? "Original message is unavailable." : messagePreviewText(msg.replyTo.body),
            unavailable: Boolean(msg.replyTo.unsentAt),
          }
        : null,
    });
  }

  return {
    conversation: {
      id: conv.id,
      kind: conv.socialMeta?.kind || "DIRECT",
      status: conv.socialMeta?.status || "ACTIVE",
      groupId: conv.socialMeta?.groupId ?? null,
      groupName: conv.socialMeta?.group?.name ?? null,
      memberCount: conv.participants.length,
      peerUserId: conv.participants.find((p) => p.userId !== viewerId)?.userId ?? null,
    },
    firstUnreadId,
    messages: formatted,
  };
}

async function assertCanSend(senderId: string, conversationId: string, media = false) {
  const conv = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { participants: true, socialMeta: { include: { group: true } } },
  });
  if (!conv || conv.module !== "CREATOR_HUB") {
    throw new AppError("Conversation not found.", 404, "NOT_FOUND");
  }
  const myPart = conv.participants.find((p) => p.userId === senderId && !p.blocked);
  if (!myPart) {
    throw new AppError("You are not a participant in this conversation.", 403, "FORBIDDEN");
  }
  if (conv.socialMeta?.status === "DECLINED") {
    throw new AppError("This message request was declined.", 403, "DECLINED");
  }
  if (conv.socialMeta?.kind === "DIRECT") {
    const peer = conv.participants.find((p) => p.userId !== senderId);
    if (peer && (await isBlockedBetween(senderId, peer.userId))) {
      throw new AppError("Messaging is blocked between these members.", 403, "BLOCKED");
    }
  }
  if (conv.socialMeta?.kind === "GROUP" && conv.socialMeta.groupId) {
    const membership = await prisma.groupMembership.findUnique({
      where: { groupId_userId: { groupId: conv.socialMeta.groupId, userId: senderId } },
    });
    if (!membership) throw new AppError("You are not a member of this group.", 403, "FORBIDDEN");
    const privileged = membership.role === "OWNER" || membership.role === "ADMIN" || membership.role === "MODERATOR";
    if (conv.socialMeta.group?.whoCanSend === "ADMINS" && !privileged) {
      throw new AppError("Only group administrators can send messages in this group.", 403, "GROUP_PERMISSION");
    }
    if (media && conv.socialMeta.group?.whoCanShareMedia === "ADMINS" && !privileged) {
      throw new AppError("Only group administrators can share media in this group.", 403, "GROUP_PERMISSION");
    }
  }
  return conv;
}

async function publishConversationEvent(conversationId: string, senderId: string, kind: "chat_message" | "chat_read", id?: string) {
  const participants = await prisma.conversationParticipant.findMany({
    where: { conversationId, blocked: false },
    select: { userId: true },
  });
  for (const participant of participants) {
    if (participant.userId === senderId && kind === "chat_read") continue;
    await publishUserEvent(participant.userId, { kind, conversationId, id, senderId });
  }
}

export async function sendSocialMessage(
  senderId: string,
  conversationId: string,
  input: {
    text?: string;
    attachment?: { fileId: string; fileName: string; mimeType: string; sizeBytes: number };
    replyToId?: string | null;
    clientId?: string | null;
    voiceDurationSeconds?: number | null;
    forwarded?: boolean;
  },
) {
  await assertCreatorNotRestricted(senderId, "MESSAGE");
  const conv = await assertCanSend(senderId, conversationId, Boolean(input.attachment));

  if (input.clientId) {
    const existing = await prisma.message.findFirst({
      where: { senderId, clientId: input.clientId, conversationId },
    });
    if (existing) return existing;
  }

  if (input.replyToId) {
    const reply = await prisma.message.findFirst({
      where: { id: input.replyToId, conversationId },
      select: { id: true },
    });
    if (!reply) throw new AppError("The message you replied to is no longer available.", 404, "NOT_FOUND");
  }

  if (input.attachment) {
    const owned = await prisma.uploadedFile.findFirst({
      where: { id: input.attachment.fileId, ownerId: senderId },
      select: { id: true },
    });
    if (!owned) throw new AppError("Attachment is not available.", 403, "FORBIDDEN");
  }

  const trimmed = (input.text || "").trim();
  if (!trimmed && !input.attachment) {
    throw new AppError("Message cannot be empty.", 400, "EMPTY_MESSAGE");
  }

  const encoded = input.attachment
    ? input.attachment.mimeType.startsWith("audio/")
      ? encodeChatMessage({
          kind: "VOICE",
          text: trimmed || "Voice message",
          attachment: input.attachment,
          durationSeconds: Math.max(1, Math.round(input.voiceDurationSeconds || 1)),
        })
      : encodeChatMessage({ kind: "ATTACHMENT", text: trimmed || input.attachment.fileName, attachment: input.attachment })
    : trimmed;

  const message = await prisma.message.create({
    data: {
      conversationId,
      senderId,
      body: encoded,
      replyToId: input.replyToId || null,
      clientId: input.clientId || null,
      forwarded: Boolean(input.forwarded),
    },
  });

  await prisma.socialConversationUserState.updateMany({
    where: { conversationId, deletedAt: { not: null } },
    data: { deletedAt: null, archived: false },
  });

  const { profile } = await ensureSocialProfile(senderId);
  const recipients = conv.participants.filter((p) => p.userId !== senderId && !p.blocked);
  const states = await prisma.socialConversationUserState.findMany({
    where: { conversationId, userId: { in: recipients.map((r) => r.userId) } },
  });
  for (const r of recipients) {
    await publishUserEvent(r.userId, {
      kind: "chat_message",
      conversationId,
      id: message.id,
      senderId,
    });
    const state = states.find((row) => row.userId === r.userId);
    const muted = Boolean(state?.muted) && (!state?.mutedUntil || state.mutedUntil.getTime() > Date.now());
    if (muted) continue;
    await notify({
      userId: r.userId,
      type: "MESSAGE",
      title: `Message from ${profile.displayName}`,
      body: messagePreviewText(encoded),
      href: `/dashboard/creator-hub/messages?c=${conversationId}`,
      email: false,
    });
  }
  await publishUserEvent(senderId, { kind: "chat_message", conversationId, id: message.id, senderId });

  return message;
}

export async function shareContentToTargets(
  senderId: string,
  input: {
    postId: string;
    recipientUserIds?: string[];
    groupIds?: string[];
    conversationIds?: string[];
    message?: string;
  },
) {
  await assertCreatorNotRestricted(senderId);
  const post = await prisma.socialPost.findUnique({
    where: { id: input.postId },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          socialProfile: { select: { displayName: true } },
        },
      },
      media: { orderBy: { sortOrder: "asc" }, take: 1 },
    },
  });
  if (!post || !(await canViewPost(senderId, post))) {
    throw new AppError("You cannot share unavailable content.", 404, "NOT_FOUND");
  }

  const targetConvIds = new Set<string>(input.conversationIds ?? []);

  for (const recipientId of input.recipientUserIds ?? []) {
    if (recipientId === senderId) continue;
    const conv = await openOrCreateDirectConversation(senderId, recipientId);
    targetConvIds.add(conv.id);
  }

  for (const groupId of input.groupIds ?? []) {
    const mem = await prisma.groupMembership.findUnique({
      where: { groupId_userId: { groupId, userId: senderId } },
    });
    if (!mem) continue;
    const conv = await prisma.conversation.findUnique({
      where: {
        module_subjectType_subjectId: {
          module: "CREATOR_HUB",
          subjectType: "COMMUNITY_GROUP",
          subjectId: groupId,
        },
      },
    });
    if (conv) targetConvIds.add(conv.id);
  }

  if (targetConvIds.size === 0) {
    throw new AppError("Select at least one eligible recipient or group.", 400, "NO_TARGETS");
  }

  const firstMedia = post.media[0];
  const encoded = encodeChatMessage({
    kind: "SHARED_CONTENT",
    text: input.message?.trim() || "Shared a post",
    shared: {
      postId: post.id,
      contentType: post.kind === "REEL" ? "REEL" : "POST",
      creatorName: post.author.socialProfile?.displayName || post.author.name,
      captionPreview: post.caption.slice(0, 140),
      thumbnailFileId: firstMedia?.thumbnailFileId || (firstMedia?.mediaType === "IMAGE" ? firstMedia.fileId : null),
    },
  });

  const sentTo: string[] = [];
  for (const conversationId of targetConvIds) {
    const conv = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { participants: true },
    });
    if (!conv || !conv.participants.some((p) => p.userId === senderId && !p.blocked)) continue;
    const msg = await prisma.message.create({
      data: { conversationId, senderId, body: encoded },
    });
    sentTo.push(conversationId);
    for (const p of conv.participants) {
      if (p.userId !== senderId && !p.blocked) {
        await publishUserEvent(p.userId, {
          kind: "chat_message",
          conversationId,
          id: msg.id,
          senderId,
        });
      }
    }
  }

  if (sentTo.length > 0) {
    await prisma.socialPost.update({
      where: { id: post.id },
      data: { shareCount: { increment: sentTo.length } },
    });
  }

  return { sharedCount: sentTo.length, conversationIds: sentTo };
}

export async function setConversationState(
  userId: string,
  conversationId: string,
  state: {
    muted?: boolean;
    archived?: boolean;
    pinned?: boolean;
    markedUnread?: boolean;
    muteHours?: number | null;
    clear?: boolean;
    deleteForMe?: boolean;
  },
) {
  const part = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
  });
  if (!part) throw new AppError("Conversation not found.", 404, "NOT_FOUND");

  const mutedUntil =
    state.muteHours && state.muteHours > 0 ? new Date(Date.now() + state.muteHours * 60 * 60 * 1000) : state.muted === false ? null : undefined;

  return prisma.socialConversationUserState.upsert({
    where: { conversationId_userId: { conversationId, userId } },
    update: {
      ...(state.muted !== undefined ? { muted: state.muted } : {}),
      ...(state.muteHours ? { muted: true } : {}),
      ...(mutedUntil !== undefined ? { mutedUntil } : {}),
      ...(state.archived !== undefined ? { archived: state.archived } : {}),
      ...(state.pinned !== undefined ? { pinned: state.pinned } : {}),
      ...(state.markedUnread !== undefined ? { markedUnread: state.markedUnread } : {}),
      ...(state.clear ? { clearedAt: new Date() } : {}),
      ...(state.deleteForMe ? { deletedAt: new Date(), archived: false } : {}),
    },
    create: {
      conversationId,
      userId,
      muted: state.muted ?? Boolean(state.muteHours),
      archived: state.archived ?? false,
      pinned: state.pinned ?? false,
      markedUnread: state.markedUnread ?? false,
      mutedUntil: state.muteHours ? new Date(Date.now() + state.muteHours * 60 * 60 * 1000) : null,
      clearedAt: state.clear ? new Date() : null,
      deletedAt: state.deleteForMe ? new Date() : null,
    },
  });
}

export async function toggleMessageReaction(userId: string, messageId: string, emoji: string) {
  const msg = await prisma.message.findUnique({
    where: { id: messageId },
    include: { conversation: { include: { participants: true } } },
  });
  if (!msg || msg.conversation.module !== "CREATOR_HUB") {
    throw new AppError("Message not found.", 404, "NOT_FOUND");
  }
  if (!msg.conversation.participants.some((p) => p.userId === userId && !p.blocked)) {
    throw new AppError("You are not a participant in this conversation.", 403, "FORBIDDEN");
  }

  const existing = await prisma.socialMessageReaction.findUnique({
    where: { messageId_userId_emoji: { messageId, userId, emoji } },
  });
  if (existing) {
    await prisma.socialMessageReaction.delete({ where: { id: existing.id } });
    await publishConversationEvent(msg.conversationId, userId, "chat_message", messageId);
    return { added: false, emoji };
  }
  await prisma.socialMessageReaction.deleteMany({ where: { messageId, userId } });
  await prisma.socialMessageReaction.create({ data: { messageId, userId, emoji } });
  await publishConversationEvent(msg.conversationId, userId, "chat_message", messageId);
  return { added: true, emoji };
}

async function requireParticipantMessage(userId: string, messageId: string) {
  const msg = await prisma.message.findUnique({
    where: { id: messageId },
    include: { conversation: { include: { participants: true, socialMeta: true } } },
  });
  if (!msg || msg.conversation.module !== "CREATOR_HUB") {
    throw new AppError("Message not found.", 404, "NOT_FOUND");
  }
  if (!msg.conversation.participants.some((p) => p.userId === userId && !p.blocked)) {
    throw new AppError("You are not a participant in this conversation.", 403, "FORBIDDEN");
  }
  return msg;
}

export async function editSocialMessage(userId: string, messageId: string, text: string) {
  const msg = await requireParticipantMessage(userId, messageId);
  if (msg.senderId !== userId) throw new AppError("You can only edit your own messages.", 403, "FORBIDDEN");
  if (msg.unsentAt) throw new AppError("This message can no longer be edited.", 400, "UNSENT");
  const parsed = parseChatMessage(msg.body);
  if (parsed.kind !== "TEXT") throw new AppError("Only text messages can be edited.", 400, "NOT_EDITABLE");
  const ageMs = Date.now() - msg.createdAt.getTime();
  if (ageMs > 24 * 60 * 60 * 1000) {
    throw new AppError("Messages can be edited within 24 hours.", 400, "EDIT_WINDOW");
  }
  const next = text.trim();
  if (!next) throw new AppError("Message cannot be empty.", 400, "EMPTY_MESSAGE");
  const updated = await prisma.message.update({
    where: { id: messageId },
    data: { body: next, editedAt: new Date() },
  });
  await publishConversationEvent(msg.conversationId, userId, "chat_message", messageId);
  return updated;
}

export async function hideSocialMessage(userId: string, messageId: string) {
  const msg = await requireParticipantMessage(userId, messageId);
  await prisma.socialMessageHide.upsert({
    where: { messageId_userId: { messageId, userId } },
    update: {},
    create: { messageId, userId },
  });
  return { hidden: true, conversationId: msg.conversationId };
}

export async function unsendSocialMessage(userId: string, messageId: string) {
  const msg = await requireParticipantMessage(userId, messageId);
  if (msg.senderId !== userId) throw new AppError("You can only unsend your own messages.", 403, "FORBIDDEN");
  if (msg.unsentAt) return { unsent: true };
  await prisma.message.update({
    where: { id: messageId },
    data: { unsentAt: new Date(), body: "This message was unsent." },
  });
  await publishConversationEvent(msg.conversationId, userId, "chat_message", messageId);
  return { unsent: true };
}

export async function pinSocialMessage(userId: string, messageId: string, pinned: boolean) {
  const msg = await requireParticipantMessage(userId, messageId);
  if (msg.conversation.socialMeta?.kind === "GROUP" && msg.conversation.socialMeta.groupId) {
    const group = await prisma.communityGroup.findUnique({
      where: { id: msg.conversation.socialMeta.groupId },
      select: { whoCanPin: true },
    });
    const membership = await prisma.groupMembership.findUnique({
      where: { groupId_userId: { groupId: msg.conversation.socialMeta.groupId, userId } },
    });
    const privileged = membership && ["OWNER", "ADMIN", "MODERATOR"].includes(membership.role);
    if (group?.whoCanPin === "ADMINS" && !privileged) {
      throw new AppError("Only group administrators can pin messages.", 403, "GROUP_PERMISSION");
    }
  }
  await prisma.message.update({ where: { id: messageId }, data: { pinned } });
  await publishConversationEvent(msg.conversationId, userId, "chat_message", messageId);
  return { pinned };
}

export async function forwardSocialMessage(userId: string, messageId: string, conversationIds: string[]) {
  const msg = await requireParticipantMessage(userId, messageId);
  if (msg.unsentAt) throw new AppError("This message is no longer available to forward.", 400, "UNSENT");
  const parsed = parseChatMessage(msg.body);
  const sent: string[] = [];
  for (const conversationId of conversationIds.slice(0, 12)) {
    await assertCanSend(userId, conversationId, parsed.kind === "ATTACHMENT" || parsed.kind === "VOICE");
    if (parsed.kind === "SHARED_CONTENT") {
      const post = await prisma.socialPost.findUnique({
        where: { id: parsed.shared.postId },
        select: { id: true, authorId: true, audience: true, status: true, groupId: true },
      });
      const recipients = await prisma.conversationParticipant.findMany({
        where: { conversationId, blocked: false },
        select: { userId: true },
      });
      for (const recipient of recipients) {
        if (!post || !(await canViewPost(recipient.userId, post))) {
          throw new AppError("This content cannot be forwarded to one of the selected conversations.", 403, "FORBIDDEN");
        }
      }
    }
    const created = await prisma.message.create({
      data: {
        conversationId,
        senderId: userId,
        body: msg.body,
        forwarded: true,
      },
    });
    sent.push(created.id);
    await publishConversationEvent(conversationId, userId, "chat_message", created.id);
  }
  return { forwardedCount: sent.length };
}

export async function searchConversationMessages(userId: string, conversationId: string, query: string) {
  const conv = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
  });
  if (!conv || conv.blocked) throw new AppError("Conversation not found.", 404, "NOT_FOUND");
  const q = query.trim();
  if (q.length < 1) return [];
  const rows = await prisma.message.findMany({
    where: {
      conversationId,
      unsentAt: null,
      hides: { none: { userId } },
      body: { contains: q, mode: "insensitive" },
    },
    include: {
      sender: { select: { name: true, socialProfile: { select: { displayName: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  return rows.map((row) => ({
    id: row.id,
    senderName: row.sender.socialProfile?.displayName || row.sender.name,
    createdAt: row.createdAt.toISOString(),
    preview: messagePreviewText(row.body).slice(0, 140),
  }));
}

export async function getConversationDetails(userId: string, conversationId: string) {
  const conv = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      participants: {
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
      },
      socialMeta: { include: { group: true } },
      socialStates: { where: { userId } },
    },
  });
  if (!conv || !conv.participants.some((p) => p.userId === userId && !p.blocked)) {
    throw new AppError("Conversation not found.", 404, "NOT_FOUND");
  }
  const state = conv.socialStates[0];
  const messages = await prisma.message.findMany({
    where: {
      conversationId,
      unsentAt: null,
      hides: { none: { userId } },
      ...(state?.clearedAt ? { createdAt: { gt: state.clearedAt } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  const media = [];
  const links: Array<{ id: string; url: string; createdAt: string }> = [];
  for (const message of messages) {
    const parsed = parseChatMessage(message.body);
    if (parsed.kind === "ATTACHMENT" || parsed.kind === "VOICE") {
      media.push({
        id: message.id,
        kind: parsed.attachment.mimeType.startsWith("image/")
          ? "PHOTO"
          : parsed.attachment.mimeType.startsWith("video/")
            ? "VIDEO"
            : parsed.kind === "VOICE"
              ? "VOICE"
              : "FILE",
        fileId: parsed.attachment.fileId,
        fileName: parsed.attachment.fileName,
        url: `/api/creator-hub/media/${parsed.attachment.fileId}`,
        createdAt: message.createdAt.toISOString(),
      });
    }
    if (parsed.kind === "SHARED_CONTENT") {
      const post = await prisma.socialPost.findUnique({
        where: { id: parsed.shared.postId },
        select: { id: true, authorId: true, audience: true, status: true, groupId: true },
      });
      if (post && (await canViewPost(userId, post))) {
        media.push({
          id: message.id,
          kind: parsed.shared.contentType,
          fileId: parsed.shared.thumbnailFileId || parsed.shared.postId,
          fileName: parsed.shared.captionPreview,
          url: parsed.shared.thumbnailFileId ? `/api/creator-hub/media/${parsed.shared.thumbnailFileId}` : null,
          postId: parsed.shared.postId,
          createdAt: message.createdAt.toISOString(),
        });
      }
    }
    const found = message.body.match(/https?:\/\/[^\s]+/g) || [];
    for (const url of found) links.push({ id: message.id, url, createdAt: message.createdAt.toISOString() });
  }

  const peer = conv.participants.find((p) => p.userId !== userId);
  const membership = conv.socialMeta?.groupId
    ? await prisma.groupMembership.findUnique({
        where: { groupId_userId: { groupId: conv.socialMeta.groupId, userId } },
      })
    : null;

  return {
    id: conv.id,
    kind: conv.socialMeta?.kind || "DIRECT",
    muted: Boolean(state?.muted),
    pinned: Boolean(state?.pinned),
    peer: peer
      ? {
          userId: peer.userId,
          displayName: peer.user.socialProfile?.displayName || peer.user.name,
          username: peer.user.socialProfile?.username || null,
          avatarUrl: peer.user.memberProfile?.avatarKey ? `/api/creator-hub/media/${peer.user.memberProfile.avatarKey}` : null,
        }
      : null,
    group: conv.socialMeta?.group
      ? {
          id: conv.socialMeta.group.id,
          name: conv.socialMeta.group.name,
          description: conv.socialMeta.group.description,
          memberCount: conv.participants.length,
          avatarUrl: conv.socialMeta.group.avatarFileId
            ? `/api/creator-hub/media/${conv.socialMeta.group.avatarFileId}`
            : null,
          role: membership?.role || "MEMBER",
          whoCanSend: conv.socialMeta.group.whoCanSend,
          whoCanInvite: conv.socialMeta.group.whoCanInvite,
          whoCanEdit: conv.socialMeta.group.whoCanEdit,
          whoCanShareMedia: conv.socialMeta.group.whoCanShareMedia,
          whoCanCall: conv.socialMeta.group.whoCanCall,
        }
      : null,
    members: conv.participants.map((p) => ({
      userId: p.userId,
      displayName: p.user.socialProfile?.displayName || p.user.name,
      username: p.user.socialProfile?.username || null,
      avatarUrl: p.user.memberProfile?.avatarKey ? `/api/creator-hub/media/${p.user.memberProfile.avatarKey}` : null,
    })),
    media,
    links,
  };
}

export async function listMessageRecipients(userId: string, query: string) {
  const q = query.trim();
  const blocked = await prisma.memberBlock.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
  });
  const blockedIds = new Set(blocked.map((row) => (row.blockerId === userId ? row.blockedId : row.blockerId)));
  const profiles = await prisma.socialProfile.findMany({
    where: {
      userId: { not: userId },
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
      user: { select: { id: true, name: true, memberProfile: { select: { avatarKey: true } } } },
    },
    take: 20,
  });
  return profiles
    .filter((profile) => !blockedIds.has(profile.userId))
    .map((profile) => ({
      userId: profile.userId,
      displayName: profile.displayName || profile.user.name,
      username: profile.username,
      avatarUrl: profile.user.memberProfile?.avatarKey
        ? `/api/creator-hub/media/${profile.user.memberProfile.avatarKey}`
        : null,
    }));
}

export async function shareStoryToConversation(senderId: string, conversationId: string, storyId: string) {
  await assertCanSend(senderId, conversationId);
  const story = await prisma.socialStory.findUnique({
    where: { id: storyId },
    include: { author: { select: { name: true, socialProfile: { select: { displayName: true } } } } },
  });
  if (!story) throw new AppError("Story not found.", 404, "NOT_FOUND");
  if (!(await canViewStory(senderId, story))) {
    throw new AppError("This story is unavailable.", 403, "FORBIDDEN");
  }
  const encoded = encodeChatMessage({
    kind: "SHARED_CONTENT",
    text: "Shared a story",
    shared: {
      postId: story.id,
      contentType: "STORY",
      creatorName: story.author.socialProfile?.displayName || story.author.name,
      captionPreview: story.expiresAt <= new Date() ? "This story has expired." : "Story",
      thumbnailFileId: story.mediaFileId,
    },
  });
  return sendSocialMessage(senderId, conversationId, { text: encoded });
}

