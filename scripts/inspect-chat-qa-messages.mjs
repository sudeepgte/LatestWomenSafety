import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const alpha = await prisma.user.findUnique({ where: { email: "qa.chat.alpha@fightdfear.test" }, select: { id: true } });
const messages = await prisma.message.findMany({
  where: { senderId: alpha.id },
  orderBy: { createdAt: "desc" },
  take: 30,
  select: { conversationId: true, body: true, createdAt: true, unsentAt: true, editedAt: true },
});
const calls = await prisma.socialCallSession.findMany({
  where: { OR: [{ callerId: alpha.id }, { calleeId: alpha.id }] },
  orderBy: { createdAt: "desc" },
  take: 12,
  select: { id: true, callType: true, status: true, createdAt: true, startedAt: true, endedAt: true, durationSeconds: true },
});
console.log(JSON.stringify({ messages, calls }, null, 2));
await prisma.$disconnect();
