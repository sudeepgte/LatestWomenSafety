import pg from "pg";
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const orderRes = await client.query(`SELECT id, "amountMinor", provider, status, "bookingId" FROM "PaymentOrder" WHERE id = $1`, ["cmwy9gbq7001quscchuecp4x8"]);
console.log("PaymentOrder:", orderRes.rows);

const bookingRes = await client.query(`SELECT id, status, "startsAt", "amountMinor", mode, "providerId", "memberId" FROM "Booking" WHERE id = $1`, [orderRes.rows[0]?.bookingId]);
console.log("Booking before confirmation:", bookingRes.rows);

await client.end();
