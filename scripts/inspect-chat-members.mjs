import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const users = await prisma.user.findMany({
  where: { role: "MEMBER", status: "ACTIVE" },
  select: {
    id: true,
    email: true,
    name: true,
    socialProfile: { select: { username: true, displayName: true } },
  },
  take: 30,
});
console.log(JSON.stringify(users, null, 2));
const convs = await prisma.conversation.findMany({
  where: { module: "CREATOR_HUB" },
  select: {
    id: true,
    subjectType: true,
    subjectId: true,
    socialMeta: { select: { kind: true, groupId: true, status: true } },
    participants: { select: { userId: true } },
    _count: { select: { messages: true } },
  },
  take: 40,
});
console.log(JSON.stringify(convs, null, 2));
await prisma.$disconnect();
