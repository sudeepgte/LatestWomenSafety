import pg from "pg";
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const userRes = await client.query(`SELECT id, email, role, status FROM "User" WHERE email = $1`, ["ananya.sharma.test@fightdfear.test"]);
console.log("Doctor User:", userRes.rows);

const profileRes = await client.query(`SELECT id, "userId" FROM "DoctorProfile" WHERE "userId" = $1`, [userRes.rows[0]?.id]);
console.log("Doctor Profile:", profileRes.rows);

const bookingRes = await client.query(`SELECT id, "providerId", "memberId", "resourceId", status FROM "Booking" WHERE id = $1`, ["cmwy9gbq1001muscc5cr3rykq"]);
console.log("Booking:", bookingRes.rows);

await client.end();
