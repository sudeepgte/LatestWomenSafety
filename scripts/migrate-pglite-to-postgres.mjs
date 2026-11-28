import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import path from "node:path";
import { readFileSync, readdirSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";

async function main() {
  console.log("1. Connecting to PostgreSQL 18 server on localhost:5000...");
  const adminClient = new pg.Client({
    connectionString: "postgresql://postgres:root@localhost:5000/postgres",
  });
  await adminClient.connect();

  const dbCheck = await adminClient.query(
    "SELECT 1 FROM pg_database WHERE datname = 'fightdfear'"
  );
  if (dbCheck.rows.length === 0) {
    console.log("Creating database 'fightdfear' on PostgreSQL 18...");
    await adminClient.query("CREATE DATABASE fightdfear");
    console.log("Database 'fightdfear' created.");
  } else {
    console.log("Database 'fightdfear' already exists.");
  }
  await adminClient.end();

  console.log("2. Connecting to 'fightdfear' database on localhost:5000...");
  const targetClient = new pg.Client({
    connectionString: "postgresql://postgres:root@localhost:5000/fightdfear",
  });
  await targetClient.connect();

  // Apply migrations if needed
  console.log("3. Ensuring migrations are applied in target database...");
  await targetClient.query(`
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

  const appliedRes = await targetClient.query(
    `SELECT migration_name FROM "_prisma_migrations"`
  );
  const doneMigrations = new Set(appliedRes.rows.map((r) => r.migration_name));

  const migrationsRoot = path.join(process.cwd(), "prisma", "migrations");
  const migrationNames = readdirSync(migrationsRoot)
    .filter((n) => n !== "migration_lock.toml")
    .sort();

  for (const name of migrationNames) {
    if (doneMigrations.has(name)) {
      console.log(`Migration already applied: ${name}`);
      continue;
    }
    const sqlPath = path.join(migrationsRoot, name, "migration.sql");
    const sql = readFileSync(sqlPath, "utf-8");
    console.log(`Applying migration: ${name}...`);
    await targetClient.query("BEGIN");
    try {
      await targetClient.query(sql);
      const checksum = createHash("sha256").update(sql).digest("hex");
      await targetClient.query(
        `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, started_at, applied_steps_count)
         VALUES ($1, $2, now(), $3, now(), 1)`,
        [randomUUID(), checksum, name]
      );
      await targetClient.query("COMMIT");
      console.log(`Applied migration: ${name}`);
    } catch (err) {
      await targetClient.query("ROLLBACK");
      console.error(`Failed to apply migration ${name}:`, err.message);
      throw err;
    }
  }

  // Now copy data from .data/pglite
  console.log("4. Reading data from .data/pglite...");
  const pgliteDir = path.join(process.cwd(), ".data", "pglite");
  const pgliteDb = await PGlite.create(pgliteDir);

  const tablesRes = await pgliteDb.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name != '_prisma_migrations' ORDER BY table_name"
  );
  const tables = tablesRes.rows.map((r) => r.table_name);

  // Disable triggers/foreign keys during data load
  await targetClient.query("SET session_replication_role = 'replica';");

  for (const table of tables) {
    const countRes = await pgliteDb.query(`SELECT count(*) as c FROM "${table}"`);
    const count = Number(countRes.rows[0].c);
    if (count === 0) continue;

    const targetCountRes = await targetClient.query(`SELECT count(*) as c FROM "${table}"`);
    const targetCount = Number(targetCountRes.rows[0].c);

    if (targetCount === 0) {
      console.log(`Copying ${count} rows for table "${table}"...`);
      const colTypesRes = await targetClient.query(
        `SELECT column_name, data_type FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`,
        [table]
      );
      const jsonCols = new Set(
        colTypesRes.rows
          .filter((r) => r.data_type === "json" || r.data_type === "jsonb")
          .map((r) => r.column_name)
      );

      const rowsRes = await pgliteDb.query(`SELECT * FROM "${table}"`);
      const rows = rowsRes.rows;

      if (rows.length > 0) {
        const columns = Object.keys(rows[0]);
        const colList = columns.map((c) => `"${c}"`).join(", ");

        for (const row of rows) {
          const values = columns.map((col) => {
            const v = row[col];
            if (jsonCols.has(col) && v !== null && typeof v === "object") {
              return JSON.stringify(v);
            }
            return v;
          });
          const placeholders = columns.map((_, i) => `$${i + 1}`).join(", ");
          const insertQuery = `INSERT INTO "${table}" (${colList}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`;
          await targetClient.query(insertQuery, values);
        }
      }
      console.log(`Table "${table}" copied successfully.`);
    } else {
      console.log(`Table "${table}" already has ${targetCount} rows. Skipping.`);
    }
  }

  // Re-enable triggers/foreign keys
  await targetClient.query("SET session_replication_role = 'origin';");

  // Verify counts in target
  console.log("\n5. Verifying target database counts:");
  const docCount = await targetClient.query(`SELECT count(*) as c FROM "DoctorProfile"`);
  const userCount = await targetClient.query(`SELECT count(*) as c FROM "User"`);
  console.log(`DoctorProfile count: ${docCount.rows[0].c}`);
  console.log(`User count: ${userCount.rows[0].c}`);

  await pgliteDb.close();
  await targetClient.end();
  console.log("\nSync from PGlite to PostgreSQL 18 completed successfully!");
}

main().catch((err) => {
  console.error("Migration script failed:", err);
  process.exit(1);
});
