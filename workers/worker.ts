import { processDueJobs, startBullWorker, stopBullWorker } from "../src/server/services/job-service";
import { closeRedis, redisPing } from "../src/server/redis/client";

let postgresTimer: NodeJS.Timeout | undefined;

async function shutdown() {
  if (postgresTimer) clearInterval(postgresTimer);
  await stopBullWorker();
  await closeRedis();
  process.exit(0);
}

async function loop() {
  if (process.env.REDIS_URL) {
    const ready = await redisPing();
    if (!ready) console.error("Redis did not answer PING. BullMQ will keep retrying, and new jobs fall back to PostgreSQL.");
    startBullWorker();
    postgresTimer = setInterval(() => {
      void processDueJobs().catch((error) => console.error(error));
    }, 15000);
    console.log(ready ? "BullMQ worker started (Redis PONG)" : "BullMQ worker started without a current PONG");
    return;
  }
  console.log("Postgres job worker started");
  for (;;) {
    await processDueJobs();
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
}

process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());

loop().catch((error) => {
  console.error(error);
  process.exit(1);
});
