import pg from "pg";
import { PrismaClient } from "@prisma/client";

const url = process.env.DATABASE_URL;
const client = new pg.Client({ connectionString: url });
try {
  await client.connect();
  const result = await client.query("select 1 as ok");
  console.log("pg", result.rows);
} catch (error) {
  console.error("pg failed", error);
} finally {
  await client.end().catch(() => undefined);
}

const prisma = new PrismaClient({ log: ["error", "warn"] });
try {
  const rows = await prisma.$queryRaw`SELECT 1 as ok`;
  console.log("prisma", rows);
} catch (error) {
  console.error("prisma failed", error);
} finally {
  await prisma.$disconnect();
}
