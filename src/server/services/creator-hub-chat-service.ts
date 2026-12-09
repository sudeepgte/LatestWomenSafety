import { AppError } from "@/lib/errors";
import { encodeChatMessage, messagePreviewText, parseChatMessage } from "@/lib/chat-message";
import { prisma } from "@/server/database/prisma";
import { publishUserEvent } from "@/server/redis/pubsub";
import { notify } from "@/server/services/notification-service";
import {
  assertCreatorNotRestricted,
  canViewPost,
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

    const myPart = conv.participants.find((p) => p.userId === userId);
    const otherPart = conv.participants.find((p) => p.userId !== userId);
    if (conv.socialMeta?.kind === "DIRECT" && otherPart && (await isBlockedBetween(userId, otherPart.userId))) {
      continue;
    }

    const unreadCount = await prisma.message.count({
      where: {
        conversationId: conv.id,
        senderId: { not: userId },
        ...(myPart?.lastReadAt ? { createdAt: { gt: myPart.lastReadAt } } : {}),
      },
    });

    const lastMsg = conv.messages[0] ?? null;
    const isGroup = conv.socialMeta?.kind === "GROUP";

    result.push({
      id: conv.id,
      kind: isGroup ? ("GROUP" as const) : ("DIRECT" as const),
      status: conv.socialMeta?.status || "ACTIVE",
      isPendingIncomingRequest:
        conv.socialMeta?.status === "REQUEST_PENDING" && conv.socialMeta.initiatorId !== userId,
      muted: Boolean(state?.muted),
      archived: Boolean(state?.archived),
      unreadCount,
      title: isGroup
        ? conv.socialMeta?.group?.name || "Community Chat"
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
      lastMessagePreview: lastMsg ? messagePreviewText(lastMsg.body) : "No messages yet",
      lastMessageAt: (lastMsg?.createdAt ?? conv.createdAt).toISOString(),
    });
  }

  return result.sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
}

export async function openOrCreateDirectConversation(userId: string, targetUserId: string) {
  await assertCreatorNotRestricted(userId);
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

export async function getSocialConversationMessages(viewerId: string, conversationId: string) {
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
  await Promise.all([
    prisma.conversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId: viewerId } },
      data: { lastReadAt: now },
    }),
    prisma.message.updateMany({
      where: { conversationId, senderId: { not: viewerId }, readAt: null },
      data: { readAt: now },
    }),
  ]);

  const rawMessages = await prisma.message.findMany({
    where: { conversationId },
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
    },
    orderBy: { createdAt: "asc" },
    take: 150,
  });

  // Revalidate any SHARED_CONTENT references dynamically so private/deleted posts never leak!
  const formatted = [];
  for (const msg of rawMessages) {
    const parsed = parseChatMessage(msg.body);
    let resolvedParsed = parsed;
    if (parsed.kind === "SHARED_CONTENT") {
      const post = await prisma.socialPost.findUnique({
        where: { id: parsed.shared.postId },
        select: { id: true, authorId: true, audience: true, status: true, groupId: true },
      });
      const allowed = post ? await canViewPost(viewerId, post) : false;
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
    });
  }

  return {
    conversation: {
      id: conv.id,
      kind: conv.socialMeta?.kind || "DIRECT",
      status: conv.socialMeta?.status || "ACTIVE",
      groupId: conv.socialMeta?.groupId ?? null,
      groupName: conv.socialMeta?.group?.name ?? null,
    },
    messages: formatted,
  };
}

export async function sendSocialMessage(
  senderId: string,
  conversationId: string,
  input: {
    text?: string;
    attachment?: { fileId: string; fileName: string; mimeType: string; sizeBytes: number };
  },
) {
  await assertCreatorNotRestricted(senderId);
  const conv = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { participants: true, socialMeta: true },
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

  const trimmed = (input.text || "").trim();
  if (!trimmed && !input.attachment) {
    throw new AppError("Message cannot be empty.", 400, "EMPTY_MESSAGE");
  }

  const encoded = input.attachment
    ? encodeChatMessage({ kind: "ATTACHMENT", text: trimmed || input.attachment.fileName, attachment: input.attachment })
    : trimmed;

  const message = await prisma.message.create({
    data: { conversationId, senderId, body: encoded },
  });

  const { profile } = await ensureSocialProfile(senderId);
  const recipients = conv.participants.filter((p) => p.userId !== senderId && !p.blocked);
  for (const r of recipients) {
    await publishUserEvent(r.userId, {
      kind: "chat_message",
      conversationId,
      id: message.id,
      senderId,
    });
    await notify({
      userId: r.userId,
      type: "MESSAGE",
      title: `Message from ${profile.displayName}`,
      body: messagePreviewText(encoded),
      href: `/dashboard/creator-hub/messages?c=${conversationId}`,
      email: false,
    });
  }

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
  state: { muted?: boolean; archived?: boolean },
) {
  const part = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
  });
  if (!part) throw new AppError("Conversation not found.", 404, "NOT_FOUND");

  return prisma.socialConversationUserState.upsert({
    where: { conversationId_userId: { conversationId, userId } },
    update: state,
    create: {
      conversationId,
      userId,
      muted: state.muted ?? false,
      archived: state.archived ?? false,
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
    return { added: false, emoji };
  }
  await prisma.socialMessageReaction.create({ data: { messageId, userId, emoji } });
  return { added: true, emoji };
}
