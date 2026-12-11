import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const bravo = await prisma.user.findUnique({ where: { email: "qa.chat.bravo@fightdfear.test" }, select: { id: true } });
const groups = await prisma.communityGroup.findMany({
  where: { name: "QA Chat Circle" },
  select: {
    id: true,
    name: true,
    memberCount: true,
    members: { select: { userId: true, role: true } },
    invitations: { select: { inviteeId: true, status: true } },
  },
  orderBy: { createdAt: "desc" },
  take: 8,
});
const conversations = await prisma.conversation.findMany({
  where: { subjectType: "COMMUNITY_GROUP", participants: { some: { userId: bravo.id } } },
  select: { id: true, subjectId: true, participants: { select: { userId: true } } },
});
console.log(JSON.stringify({ groups, conversations }, null, 2));
await prisma.$disconnect();
