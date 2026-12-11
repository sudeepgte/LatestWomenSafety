import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const messages = await prisma.message.findMany({
  where: { conversationId: "cmxh7lsqf001eus0k11n33mao" },
  select: { id: true, senderId: true, body: true, createdAt: true, unsentAt: true },
});
const state = await prisma.socialConversationUserState.findMany({
  where: { conversationId: "cmxh7lsqf001eus0k11n33mao" },
});
const participant = await prisma.conversationParticipant.findMany({
  where: { conversationId: "cmxh7lsqf001eus0k11n33mao" },
});
console.log(JSON.stringify({ messages, state, participant }, null, 2));
await prisma.$disconnect();
