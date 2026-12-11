import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const cols = await prisma.$queryRawUnsafe(`
  SELECT table_name, column_name
  FROM information_schema.columns
  WHERE table_name IN ('Message','SocialConversationUserState','SocialPrivacySettings','CommunityGroup','SocialCallSession','SocialMessageHide','SocialMessageReaction')
  ORDER BY table_name, column_name
`);
console.log(JSON.stringify(cols, null, 2));
const tables = await prisma.$queryRawUnsafe(`
  SELECT table_name FROM information_schema.tables
  WHERE table_schema='public' AND (table_name LIKE 'Social%' OR table_name IN ('Message','CommunityGroup'))
  ORDER BY table_name
`);
console.log(JSON.stringify(tables));
await prisma.$disconnect();
