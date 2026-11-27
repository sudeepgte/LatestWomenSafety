import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";

const sql = readFileSync("prisma/migrations/20261126123000_init/migration.sql");
const checksum = createHash("sha256").update(sql).digest("hex");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query(`
  CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    id VARCHAR(36) PRIMARY KEY,
    checksum VARCHAR(64) NOT NULL,
    finished_at TIMESTAMPTZ,
    migration_name VARCHAR(255) NOT NULL,
    logs TEXT,
    rolled_back_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    applied_steps_count INTEGER NOT NULL DEFAULT 0
  );
`);
await client.query(
  `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, started_at, applied_steps_count)
   VALUES ($1, $2, now(), $3, now(), 1)
   ON CONFLICT (id) DO NOTHING`,
  ["20261126123000_init", checksum, "20261126123000_init"],
);
console.log("recorded", checksum);
await client.end();
