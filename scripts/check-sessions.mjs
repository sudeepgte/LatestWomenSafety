import pg from "pg";
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const userRes = await client.query(`SELECT id, email, role, status FROM "User" WHERE email = $1`, ["ananya.sharma.test@fightdfear.test"]);
console.log("User:", userRes.rows);

const vRes = await client.query(`SELECT id, status, module FROM "VerificationRequest" WHERE "userId" = $1`, [userRes.rows[0]?.id]);
console.log("Verifications:", vRes.rows);

const sessions = await client.query(`SELECT id, "userId", "expiresAt" FROM "Session" WHERE "userId" = $1 ORDER BY "expiresAt" DESC LIMIT 5`, [userRes.rows[0]?.id]);
console.log("Doctor sessions:", sessions.rows);

const adminUser = await client.query(`SELECT id, email FROM "User" WHERE email = $1`, ["admin@demo.fightdfear.test"]);
const adminSessions = await client.query(`SELECT id, "userId", "expiresAt" FROM "Session" WHERE "userId" = $1 ORDER BY "expiresAt" DESC LIMIT 5`, [adminUser.rows[0]?.id]);
console.log("Admin sessions:", adminSessions.rows);

await client.end();
