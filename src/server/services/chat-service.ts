import type { ModuleKey } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { notify } from "@/server/services/notification-service";

const SENSITIVE = new Set<ModuleKey>(["DOCTORS", "LAWYERS", "ENTREPRENEURS", "INVESTORS"]);

export async function listConversations(userId: string) {
  return prisma.conversation.findMany({
    where: { participants: { some: { userId } } },
    include: {
      participants: { include: { user: { select: { id: true, name: true, role: true } } } },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getConversation(userId: string, conversationId: string) {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, participants: { some: { userId } } },
    include: {
      participants: { include: { user: { select: { id: true, name: true } } } },
      messages: { orderBy: { createdAt: "asc" }, take: 200 },
    },
  });
  if (!conversation) throw new AppError("Conversation not found.", 404, "NOT_FOUND");
  await prisma.conversationParticipant.update({
    where: { conversationId_userId: { conversationId, userId } },
    data: { lastReadAt: new Date() },
  });
  await prisma.message.updateMany({
    where: { conversationId, senderId: { not: userId }, readAt: null },
    data: { readAt: new Date() },
  });
  return conversation;
}

export async function sendMessage(userId: string, conversationId: string, body: string) {
  const trimmed = body.trim();
  if (trimmed.length < 1 || trimmed.length > 2000) throw new AppError("Write a message under 2,000 characters.", 400, "VALIDATION_ERROR");
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    include: { conversation: { include: { participants: true } } },
  });
  if (!participant) throw new AppError("Conversation not found.", 404, "NOT_FOUND");
  if (participant.blocked || participant.conversation.participants.some((item) => item.blocked)) {
    throw new AppError("Messages are turned off for this conversation.", 403, "BLOCKED");
  }
  const message = await prisma.message.create({ data: { conversationId, senderId: userId, body: trimmed } });
  const preview = SENSITIVE.has(participant.conversation.module) ? "You have a new message." : trimmed.slice(0, 80);
  for (const other of participant.conversation.participants) {
    if (other.userId === userId) continue;
    await notify({
      userId: other.userId,
      type: "MESSAGE",
      title: "New message",
      body: preview,
      href: `/messages/${conversationId}`,
      email: false,
    });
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
