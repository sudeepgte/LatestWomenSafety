import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import path from "node:path";

const port = Number(process.env.DEV_DB_PORT || 5433);
const dataDir = path.join(process.cwd(), ".data", "pglite");

const db = await PGlite.create(dataDir);
const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1", maxConnections: 10 });

await server.start();
console.log(`Fight D Fear Postgres is ready on 127.0.0.1:${port} (embedded PGlite)`);
console.log("Use DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/postgres?schema=public");

const shutdown = async () => {
  await server.stop();
  await db.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
