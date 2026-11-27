import pg from "pg";
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query(`DELETE FROM "RateLimit"`);
console.log("Cleared RateLimit records");
await client.end();
