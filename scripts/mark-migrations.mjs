import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";

const migrations = ["20261126123000_init", "20261126133000_payment_reference"];
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

for (const m of migrations) {
  const sql = readFileSync(`prisma/migrations/${m}/migration.sql`);
  const checksum = createHash("sha256").update(sql).digest("hex");
  await client.query(
    `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, started_at, applied_steps_count)
     VALUES ($1, $2, now(), $3, now(), 1)
     ON CONFLICT (id) DO NOTHING`,
    [m, checksum, m]
  );
  console.log("recorded", m, checksum);
}

await client.end();
