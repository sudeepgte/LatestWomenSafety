import pg from "pg";
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const res = await client.query(`SELECT * FROM "Conversation"`);
console.log("Conversations count:", res.rows.length, res.rows);

await client.end();
