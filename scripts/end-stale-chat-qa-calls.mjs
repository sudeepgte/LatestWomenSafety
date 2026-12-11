import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const users = await prisma.user.findMany({
  where: { email: { startsWith: "qa.chat." } },
  select: { id: true },
});
const ids = users.map((user) => user.id);
const result = await prisma.socialCallSession.updateMany({
  where: {
    status: { in: ["RINGING", "CONNECTING", "CONNECTED"] },
    OR: [{ callerId: { in: ids } }, { calleeId: { in: ids } }],
  },
  data: { status: "ENDED", endedAt: new Date() },
});
console.log(result);
await prisma.$disconnect();
