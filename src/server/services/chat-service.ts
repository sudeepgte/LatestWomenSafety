import type { ModuleKey } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { encodeChatMessage, messagePreviewText, type ChatCallPayload } from "@/lib/chat-message";
import { prisma } from "@/server/database/prisma";
import { publishUserEvent } from "@/server/redis/pubsub";
import { notify } from "@/server/services/notification-service";

const SENSITIVE = new Set<ModuleKey>(["DOCTORS", "LAWYERS", "ENTREPRENEURS", "INVESTORS"]);

export type AppointmentContextItem = {
  id: string;
  startsAt: string;
  endsAt: string;
  mode: string | null;
  status: string;
  amountMinor: number;
  paymentStatus: string | null;
};

export type CommunicationAccess = {
  canMessage: boolean;
  canVoiceCall: boolean;
  canVideoCall: boolean;
  reason: string | null;
};

function computeDoctorCommunicationAccess(
  appointments: AppointmentContextItem[],
  blocked: boolean,
): CommunicationAccess {
  if (blocked) {
    return {
      canMessage: false,
      canVoiceCall: false,
      canVideoCall: false,
      reason: "Messaging has been paused for this conversation.",
    };
  }
  const eligibleForChat = appointments.some((a) =>
    ["CONFIRMED", "IN_PROGRESS", "COMPLETED", "PENDING"].includes(a.status),
  );
  const activePaidOrConfirmed = appointments.filter((a) =>
    ["CONFIRMED", "IN_PROGRESS"].includes(a.status),
  );
  const canCall = activePaidOrConfirmed.length > 0;
  const canVideo = activePaidOrConfirmed.some((a) =>
    ["VIDEO", "ONLINE", "BOTH", "IN_PERSON", "AUDIO", null].includes(a.mode),
  );

  if (!eligibleForChat) {
    return {
      canMessage: false,
      canVoiceCall: false,
      canVideoCall: false,
      reason: "Messaging and calling unlock once an appointment is confirmed.",
    };
  }
  if (!canCall) {
    return {
      canMessage: true,
      canVoiceCall: false,
      canVideoCall: false,
      reason: "Voice and video calls are available during an active confirmed consultation.",
    };
  }
  return {
    canMessage: true,
    canVoiceCall: true,
    canVideoCall: canVideo,
    reason: null,
  };
}

async function doctorPeerPairKey(conversation: {
  module: ModuleKey;
  participants: Array<{ userId: string }>;
}): Promise<string | null> {
  if (conversation.module !== "DOCTORS" || conversation.participants.length < 2) return null;
  const ids = conversation.participants.map((p) => p.userId).sort();
  return `DOCTORS:${ids[0]}:${ids[1]}`;
}

export async function openOrCreateLawyerConversation(userId: string, peerUserId: string) {
  if (userId === peerUserId) {
    throw new AppError("You cannot start a conversation with yourself.", 400, "INVALID_PARTICIPANT");
  }
  const bookings = await prisma.booking.findMany({
    where: {
      module: "LAWYERS",
      OR: [
        { providerId: userId, memberId: peerUserId },
        { providerId: peerUserId, memberId: userId },
      ],
    },
    orderBy: { startsAt: "desc" },
    take: 20,
  });

  if (bookings.length === 0) {
    throw new AppError("Book and confirm a legal consultation before messaging this lawyer.", 403, "FORBIDDEN");
  }

  const eligible = bookings.some((b) => ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(b.status));
  if (!eligible) {
    throw new AppError("Complete payment or confirmation for your legal appointment before messaging.", 403, "FORBIDDEN");
  }

  const lawyerId = bookings[0].providerId;
  const memberId = bookings[0].memberId;
  const canonicalId = `${lawyerId}:${memberId}`;

  return prisma.conversation.upsert({
    where: {
      module_subjectType_subjectId: {
        module: "LAWYERS",
        subjectType: "LAWYER_MEMBER",
        subjectId: canonicalId,
      },
    },
    create: {
      module: "LAWYERS",
      subjectType: "LAWYER_MEMBER",
      subjectId: canonicalId,
      participants: { create: [{ userId: memberId }, { userId: lawyerId }] },
    },
    update: {},
  });
}

export async function openOrCreateDoctorConversation(userId: string, peerUserId: string) {
  if (userId === peerUserId) {
    throw new AppError("You cannot start a conversation with yourself.", 400, "INVALID_PARTICIPANT");
  }
  const bookings = await prisma.booking.findMany({
    where: {
      module: "DOCTORS",
      OR: [
        { providerId: userId, memberId: peerUserId },
        { providerId: peerUserId, memberId: userId },
      ],
    },
    orderBy: { startsAt: "desc" },
    take: 20,
  });

  if (bookings.length === 0) {
    // Check if this is an authorized LAWYERS consultation
    const lawyerBooking = await prisma.booking.findFirst({
      where: {
        module: "LAWYERS",
        OR: [
          { providerId: userId, memberId: peerUserId },
          { providerId: peerUserId, memberId: userId },
        ],
      },
    });
    if (lawyerBooking) {
      return openOrCreateLawyerConversation(userId, peerUserId);
    }
    throw new AppError("No authorized consultation exists with this user.", 403, "FORBIDDEN");
  }

  const eligible = bookings.some((b) =>
    ["CONFIRMED", "IN_PROGRESS", "COMPLETED", "PENDING"].includes(b.status),
  );
  if (!eligible) {
    throw new AppError("Complete payment or confirmation for an appointment before messaging.", 403, "FORBIDDEN");
  }

  const doctorId = bookings[0].providerId;
  const memberId = bookings[0].memberId;
  const canonicalId = `${doctorId}:${memberId}`;

  return prisma.conversation.upsert({
    where: {
      module_subjectType_subjectId: {
        module: "DOCTORS",
        subjectType: "DOCTOR_MEMBER",
        subjectId: canonicalId,
      },
    },
    create: {
      module: "DOCTORS",
      subjectType: "DOCTOR_MEMBER",
      subjectId: canonicalId,
      participants: { create: [{ userId: memberId }, { userId: doctorId }] },
    },
    update: {},
  });
}

export async function listConversations(userId: string) {
  const raw = await prisma.conversation.findMany({
    where: { participants: { some: { userId } } },
    include: {
      participants: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              role: true,
              doctorProfile: { select: { specialization: true, professionalData: true } },
              memberProfile: { select: { avatarKey: true } },
            },
          },
        },
      },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
  });

  // Count unread messages per conversation
  const unreadRows = await prisma.message.groupBy({
    by: ["conversationId"],
    where: {
      conversationId: { in: raw.map((c) => c.id) },
      senderId: { not: userId },
      readAt: null,
    },
    _count: { _all: true },
  });
  const unreadByConv = new Map(unreadRows.map((r) => [r.conversationId, r._count._all]));

  // Deduplicate DOCTORS conversations per unique (doctorId, memberId) pair
  const grouped = new Map<string, typeof raw>();
  for (const conv of raw) {
    const pairKey = await doctorPeerPairKey(conv);
    const key = pairKey || conv.id;
    const list = grouped.get(key) || [];
    list.push(conv);
    grouped.set(key, list);
  }

  // Load DOCTORS bookings for all peer pairs in one batch
  const peerIds = new Set<string>();
  for (const convs of grouped.values()) {
    const rep = convs[0];
    if (rep.module === "DOCTORS") {
      for (const p of rep.participants) {
        if (p.userId !== userId) peerIds.add(p.userId);
      }
    }
  }

  const doctorBookings = peerIds.size
    ? await prisma.booking.findMany({
        where: {
          module: "DOCTORS",
          OR: [
            { providerId: userId, memberId: { in: [...peerIds] } },
            { memberId: userId, providerId: { in: [...peerIds] } },
          ],
        },
        include: { paymentOrder: { select: { status: true } } },
        orderBy: { startsAt: "desc" },
      })
    : [];

  const result = [];
  for (const convs of grouped.values()) {
    // Prefer canonical DOCTOR_MEMBER conversation as representative
    const canonical =
      convs.find((c) => c.subjectType === "DOCTOR_MEMBER") || convs[0];
    const others = canonical.participants.filter((p) => p.user.id !== userId);
    const peer = others[0]?.user;
    const unreadCount = convs.reduce((sum, c) => sum + (unreadByConv.get(c.id) || 0), 0);

    const latestMessage = convs
      .map((c) => c.messages[0])
      .filter((m): m is NonNullable<typeof m> => Boolean(m))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] || null;

    const peerId = peer?.id || "";
    const relatedBookings: AppointmentContextItem[] =
      canonical.module === "DOCTORS" && peerId
        ? doctorBookings
            .filter(
              (b) =>
                (b.providerId === userId && b.memberId === peerId) ||
                (b.memberId === userId && b.providerId === peerId),
            )
            .map((b) => ({
              id: b.id,
              startsAt: b.startsAt.toISOString(),
              endsAt: b.endsAt.toISOString(),
              mode: b.mode,
              status: b.status,
              amountMinor: b.amountMinor,
              paymentStatus: b.paymentOrder?.status || null,
            }))
        : [];

    const anyBlocked = convs.some((c) => c.participants.some((p) => p.blocked));
    const access =
      canonical.module === "DOCTORS"
        ? computeDoctorCommunicationAccess(relatedBookings, anyBlocked)
        : { canMessage: !anyBlocked, canVoiceCall: false, canVideoCall: false, reason: null };

    const docPd = peer?.doctorProfile?.professionalData as { personal?: { avatarFileId?: string } } | null | undefined;
    const avatarFileId =
      peer?.role === "DOCTOR"
        ? docPd?.personal?.avatarFileId || null
        : peer?.memberProfile?.avatarKey || null;

    result.push({
      id: canonical.id,
      module: canonical.module,
      subjectType: canonical.subjectType,
      subjectId: canonical.subjectId,
      createdAt: canonical.createdAt.toISOString(),
      siblingIds: convs.map((c) => c.id),
      participants: canonical.participants.map((p) => ({
        userId: p.userId,
        blocked: p.blocked,
        lastReadAt: p.lastReadAt ? p.lastReadAt.toISOString() : null,
        user: {
          id: p.user.id,
          name: p.user.name,
          role: p.user.role,
        },
      })),
      peer: peer
        ? {
            id: peer.id,
            name: peer.name,
            role: peer.role,
            avatarFileId,
            subtitle:
              peer.role === "DOCTOR"
                ? peer.doctorProfile?.specialization || "Doctor"
                : "Patient",
          }
        : null,
      unreadCount,
      latestMessage: latestMessage
        ? {
            id: latestMessage.id,
            body: latestMessage.body,
            preview: messagePreviewText(latestMessage.body),
            senderId: latestMessage.senderId,
            createdAt: latestMessage.createdAt.toISOString(),
            readAt: latestMessage.readAt ? latestMessage.readAt.toISOString() : null,
          }
        : null,
      messages: latestMessage ? [latestMessage] : [],
      appointments: relatedBookings,
      communicationAccess: access,
    });
  }

  result.sort((a, b) => {
    const ta = a.latestMessage ? new Date(a.latestMessage.createdAt).getTime() : new Date(a.createdAt).getTime();
    const tb = b.latestMessage ? new Date(b.latestMessage.createdAt).getTime() : new Date(b.createdAt).getTime();
    return tb - ta;
  });

  return result;
}

async function resolveSiblingConversationIds(userId: string, conversationId: string) {
  const base = await prisma.conversation.findFirst({
    where: { id: conversationId, participants: { some: { userId } } },
    include: { participants: true },
  });
  if (!base) throw new AppError("Conversation not found.", 404, "NOT_FOUND");
  if (base.module !== "DOCTORS" || base.participants.length < 2) {
    return { base, siblingIds: [base.id] };
  }
  const pIds = base.participants.map((p) => p.userId);
  const siblings = await prisma.conversation.findMany({
    where: {
      module: "DOCTORS",
      AND: pIds.map((pid) => ({ participants: { some: { userId: pid } } })),
    },
    select: { id: true },
  });
  return { base, siblingIds: siblings.map((s) => s.id) };
}

export async function getConversation(
  userId: string,
  conversationId: string,
  options?: { before?: string | null; limit?: number },
) {
  const { base, siblingIds } = await resolveSiblingConversationIds(userId, conversationId);
  const limit = Math.min(Math.max(options?.limit ?? 60, 10), 200);
  const beforeDate = options?.before ? new Date(options.before) : null;

  const [conversation, totalCount, rawMessages] = await Promise.all([
    prisma.conversation.findUniqueOrThrow({
      where: { id: base.id },
      include: {
        participants: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                role: true,
                doctorProfile: { select: { specialization: true, clinicName: true, professionalData: true } },
                memberProfile: { select: { avatarKey: true } },
              },
            },
          },
        },
      },
    }),
    prisma.message.count({ where: { conversationId: { in: siblingIds } } }),
    prisma.message.findMany({
      where: {
        conversationId: { in: siblingIds },
        ...(beforeDate && !Number.isNaN(beforeDate.getTime()) ? { createdAt: { lt: beforeDate } } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
  ]);

  const messages = [...rawMessages].reverse();

  // Mark unread messages as read across sibling threads
  const now = new Date();
  const updated = await prisma.message.updateMany({
    where: { conversationId: { in: siblingIds }, senderId: { not: userId }, readAt: null },
    data: { readAt: now },
  });
  await prisma.conversationParticipant.updateMany({
    where: { conversationId: { in: siblingIds }, userId },
    data: { lastReadAt: now },
  });

  if (updated.count > 0) {
    for (const p of conversation.participants) {
      if (p.userId !== userId) {
        await publishUserEvent(p.userId, {
          kind: "chat_read",
          module: conversation.module,
          conversationId: conversation.id,
          senderId: userId,
          payload: { readAt: now.toISOString() },
        });
      }
    }
  }

  const peer = conversation.participants.find((p) => p.userId !== userId)?.user || null;
  const appointments: AppointmentContextItem[] =
    conversation.module === "DOCTORS" && peer
      ? (
          await prisma.booking.findMany({
            where: {
              module: "DOCTORS",
              OR: [
                { providerId: userId, memberId: peer.id },
                { memberId: userId, providerId: peer.id },
              ],
            },
            include: { paymentOrder: { select: { status: true } } },
            orderBy: { startsAt: "desc" },
          })
        ).map((b) => ({
          id: b.id,
          startsAt: b.startsAt.toISOString(),
          endsAt: b.endsAt.toISOString(),
          mode: b.mode,
          status: b.status,
          amountMinor: b.amountMinor,
          paymentStatus: b.paymentOrder?.status || null,
        }))
      : [];

  const anyBlocked = conversation.participants.some((p) => p.blocked);
  const communicationAccess =
    conversation.module === "DOCTORS"
      ? computeDoctorCommunicationAccess(appointments, anyBlocked)
      : { canMessage: !anyBlocked, canVoiceCall: false, canVideoCall: false, reason: null };

  return {
    ...conversation,
    messages,
    hasMore: totalCount > messages.length && !beforeDate,
    appointments,
    communicationAccess,
  };
}

export async function sendMessage(userId: string, conversationId: string, body: string) {
  const trimmed = body.trim();
  if (trimmed.length < 1 || trimmed.length > 4000) {
    throw new AppError("Write a message under 4,000 characters.", 400, "VALIDATION_ERROR");
  }
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    include: { conversation: { include: { participants: true } } },
  });
  if (!participant) throw new AppError("Conversation not found.", 404, "NOT_FOUND");
  if (participant.blocked || participant.conversation.participants.some((item) => item.blocked)) {
    throw new AppError("Messages are turned off for this conversation.", 403, "BLOCKED");
  }

  if (participant.conversation.module === "DOCTORS") {
    const peer = participant.conversation.participants.find((p) => p.userId !== userId);
    if (peer) {
      const hasBooking = await prisma.booking.findFirst({
        where: {
          module: "DOCTORS",
          status: { in: ["CONFIRMED", "IN_PROGRESS", "COMPLETED", "PENDING"] },
          OR: [
            { providerId: userId, memberId: peer.userId },
            { memberId: userId, providerId: peer.userId },
          ],
        },
        select: { id: true },
      });
      if (!hasBooking) {
        throw new AppError("Messaging is available only for confirmed consultations.", 403, "FORBIDDEN");
      }
    }
  }

  const message = await prisma.message.create({
    data: { conversationId, senderId: userId, body: trimmed },
  });

  const preview = SENSITIVE.has(participant.conversation.module)
    ? "You have a new message."
    : messagePreviewText(trimmed).slice(0, 80);

  for (const p of participant.conversation.participants) {
    await publishUserEvent(p.userId, {
      kind: "chat_message",
      module: participant.conversation.module,
      conversationId,
      id: message.id,
      senderId: userId,
      payload: {
        id: message.id,
        conversationId,
        senderId: message.senderId,
        body: message.body,
        createdAt: message.createdAt.toISOString(),
        readAt: null,
      },
    });
    if (p.userId !== userId) {
      await notify({
        userId: p.userId,
        type: "MESSAGE",
        title: "New message",
        body: preview,
        href: `/messages/${conversationId}`,
        email: false,
      });
    }
  }
  return message;
}

export async function recordCallEvent(userId: string, conversationId: string, call: ChatCallPayload) {
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    include: { conversation: { include: { participants: true } } },
  });
  if (!participant) throw new AppError("Conversation not found.", 404, "NOT_FOUND");

  const labelType = call.callType === "VIDEO" ? "Video call" : "Voice call";
  const text =
    call.outcome === "COMPLETED"
      ? `${labelType} completed${call.durationSeconds ? ` (${Math.floor(call.durationSeconds / 60)}m ${call.durationSeconds % 60}s)` : ""}`
      : call.outcome === "MISSED"
        ? `Missed ${labelType.toLowerCase()}`
        : call.outcome === "DECLINED"
          ? `${labelType} declined`
          : `${labelType} failed to connect`;

  const body = encodeChatMessage({ kind: "CALL", text, call });
  const message = await prisma.message.create({
    data: { conversationId, senderId: userId, body },
  });

  for (const p of participant.conversation.participants) {
    await publishUserEvent(p.userId, {
      kind: "chat_message",
      module: participant.conversation.module,
      conversationId,
      id: message.id,
      senderId: userId,
      payload: {
        id: message.id,
        conversationId,
        senderId: message.senderId,
        body: message.body,
        createdAt: message.createdAt.toISOString(),
        readAt: null,
      },
    });
    if (p.userId !== userId && call.outcome === "MISSED") {
      await notify({
        userId: p.userId,
        type: "GENERAL",
        title: `Missed ${labelType.toLowerCase()}`,
        body: `You missed a ${labelType.toLowerCase()}. Open Messages to view or reply.`,
        href: `/messages/${conversationId}`,
        email: false,
      });
    }
  }
  return message;
}

export async function setBlocked(userId: string, conversationId: string, blocked: boolean) {
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
  });
  if (!participant) throw new AppError("Conversation not found.", 404, "NOT_FOUND");
  return prisma.conversationParticipant.update({
    where: { conversationId_userId: { conversationId, userId } },
    data: { blocked },
  });
}
