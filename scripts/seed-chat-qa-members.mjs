import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const { hash } = bcrypt;

const prisma = new PrismaClient();
const passwordHash = await hash("DemoPass123!", 12);
const members = [
  { email: "qa.chat.alpha@fightdfear.test", name: "Chat QA Alpha", username: "chat_qa_alpha" },
  { email: "qa.chat.bravo@fightdfear.test", name: "Chat QA Bravo", username: "chat_qa_bravo" },
  { email: "qa.chat.charlie@fightdfear.test", name: "Chat QA Charlie", username: "chat_qa_charlie" },
];

const created = [];
for (const member of members) {
  const user = await prisma.user.upsert({
    where: { email: member.email },
    update: { passwordHash, status: "ACTIVE", emailVerified: true, role: "MEMBER", name: member.name },
    create: {
      email: member.email,
      passwordHash,
      name: member.name,
      role: "MEMBER",
      status: "ACTIVE",
      emailVerified: true,
      isDemo: true,
    },
  });
  await prisma.memberProfile.upsert({
    where: { userId: user.id },
    update: {},
    create: { userId: user.id, city: "Bengaluru" },
  });
  await prisma.socialProfile.upsert({
    where: { userId: user.id },
    update: { displayName: member.name, username: member.username },
    create: { userId: user.id, username: member.username, displayName: member.name, isPrivate: false },
  });
  await prisma.socialPrivacySettings.upsert({
    where: { userId: user.id },
    update: { allowMessageRequests: "COMMUNITY", allowCalls: "COMMUNITY", allowGroupInvites: "COMMUNITY" },
    create: {
      userId: user.id,
      allowMessageRequests: "COMMUNITY",
      allowCalls: "COMMUNITY",
      allowGroupInvites: "COMMUNITY",
      accountPrivacy: "COMMUNITY",
    },
  });
  created.push(user);
}

for (const follower of created) {
  for (const following of created) {
    if (follower.id === following.id) continue;
    await prisma.followRelationship.upsert({
      where: { followerId_followingId: { followerId: follower.id, followingId: following.id } },
      update: {},
      create: { followerId: follower.id, followingId: following.id },
    });
  }
}

console.log(created.map((user) => ({ id: user.id, email: user.email })));
await prisma.$disconnect();
