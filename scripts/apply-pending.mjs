import { createHash, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";

const root = path.join(process.cwd(), "prisma", "migrations");
const dataDir = path.join(process.cwd(), ".data", "pglite");

async function applyWithPGlite() {
  const db = await PGlite.create(dataDir);
  await db.query(`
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
  const applied = await db.query(`SELECT migration_name FROM "_prisma_migrations"`);
  const done = new Set(applied.rows.map((row) => row.migration_name));
  const names = readdirSync(root).filter((name) => name !== "migration_lock.toml").sort();
  for (const name of names) {
    if (done.has(name)) continue;
    const file = path.join(root, name, "migration.sql");
    const sql = readFileSync(file, "utf-8");
    try {
      await db.exec(sql);
      const checksum = createHash("sha256").update(sql).digest("hex");
      await db.query(
        `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, started_at, applied_steps_count)
         VALUES ($1, $2, now(), $3, now(), 1)`,
        [randomUUID(), checksum, name],
      );
      console.log("applied", name);
    } catch (err) {
      if (err.code === "42701" || err.code === "42P07" || err.code === "42710") {
        console.warn(`Migration ${name} had already run (${err.message}). Recorded as applied.`);
        const checksum = createHash("sha256").update(sql).digest("hex");
        await db.query(
          `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, started_at, applied_steps_count)
           VALUES ($1, $2, now(), $3, now(), 1)`,
          [randomUUID(), checksum, name],
        );
      } else {
        throw err;
      }
    }
  }
  await db.close();
}

async function applyWithPg() {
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
  const applied = await client.query(`SELECT migration_name FROM "_prisma_migrations"`);
  const done = new Set(applied.rows.map((row) => row.migration_name));
  const names = readdirSync(root).filter((name) => name !== "migration_lock.toml").sort();
  for (const name of names) {
    if (done.has(name)) continue;
    const file = path.join(root, name, "migration.sql");
    const sql = readFileSync(file);
    await client.query("BEGIN");
    try {
      await client.query(sql.toString());
      const checksum = createHash("sha256").update(sql).digest("hex");
      await client.query(
        `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, started_at, applied_steps_count)
         VALUES ($1, $2, now(), $3, now(), 1)`,
        [randomUUID(), checksum, name],
      );
      await client.query("COMMIT");
      console.log("applied", name);
    } catch (err) {
      await client.query("ROLLBACK");
      if (err.code === "42701" || err.code === "42P07" || err.code === "42710") {
        console.warn(`Migration ${name} already existed (${err.message}). Recording.`);
        const checksum = createHash("sha256").update(sql).digest("hex");
        await client.query(
          `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, started_at, applied_steps_count)
           VALUES ($1, $2, now(), $3, now(), 1)`,
          [randomUUID(), checksum, name],
        );
      } else {
        throw err;
      }
    }
  }
  await client.end();
}

async function main() {
  // The dev database is a PGlite process already listening on 5433.
  // Opening .data/pglite a second time while that process is running
  // corrupts catalog indexes, so apply through the live connection.
  if (process.env.DATABASE_URL) {
    await applyWithPg();
    return;
  }
  await applyWithPGlite();
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
