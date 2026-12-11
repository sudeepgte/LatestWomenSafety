import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const states = await prisma.socialConversationUserState.findMany({
  where: { conversationId: "cmxh78pyu003gus2g22aneodb" },
});
const conversation = await prisma.conversation.findUnique({
  where: { id: "cmxh78pyu003gus2g22aneodb" },
  include: { participants: true, socialMeta: true },
});
console.log(JSON.stringify({ states, conversation }, null, 2));
await prisma.$disconnect();
