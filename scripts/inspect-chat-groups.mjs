import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const ids = ["cmxh7kxyk000pus0k1qszz7lr", "cmxh7kzc0000yus0kh7aejtwm", "cmxh7k2h3000aus0ky59z0w99"];
const groups = await prisma.communityGroup.findMany({
  where: { id: { in: ids } },
  select: { id: true, name: true },
});
const messages = await prisma.message.findMany({
  where: { conversationId: { in: ["cmxh7kxz2000sus0k32ox41n9", "cmxh7kzcf0011us0kto2bpcsh", "cmxh7k2h7000dus0kt472c0zj"] } },
  select: { conversationId: true, body: true, createdAt: true },
  orderBy: { createdAt: "desc" },
});
console.log(JSON.stringify({ groups, messages }, null, 2));
await prisma.$disconnect();
