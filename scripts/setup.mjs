console.log(`Fight D Fear local setup

1. npm install
2. Copy .env.example to .env and set AUTH_SECRET.
3. Start a database:
   - Real PostgreSQL: set DATABASE_URL and run npm run db:migrate
   - This Windows admin account cannot start embedded Postgres.
     npm run db:up starts PGlite on 127.0.0.1:5433, then npm run db:apply
4. npm run db:seed
5. npm run dev
6. Optional: npm run worker and npm run realtime

Demo password is printed by the seed script. Demo emails use @demo.fightdfear.test.
Live investment stays disabled. Payments use the sandbox provider until Razorpay keys are set.
`);
