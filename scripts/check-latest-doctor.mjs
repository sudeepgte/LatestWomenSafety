import pg from "pg";
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const user = await client.query(`SELECT id, email FROM "User" WHERE email LIKE 'dr.ananya.%' ORDER BY id DESC LIMIT 1`);
console.log("Doctor:", user.rows);

if (user.rows[0]) {
  const profile = await client.query(`SELECT id, "userId", modes FROM "DoctorProfile" WHERE "userId" = $1`, [user.rows[0].id]);
  console.log("Profile:", profile.rows);

  const rules = await client.query(`SELECT * FROM "AvailabilityRule" WHERE "ownerId" = $1`, [user.rows[0].id]);
  console.log("Rules:", rules.rows);
}

await client.end();
