import { processDueJobs, startBullWorker, stopBullWorker } from "../src/server/services/job-service";
import { logDbConnectivityError, logDbConnectivityRecovered } from "../src/server/database/prisma";
import { closeRedis, redisPing } from "../src/server/redis/client";

let postgresTimer: NodeJS.Timeout | undefined;
let stopping = false;
let processing = false;

async function shutdown() {
  if (stopping) return;
  stopping = true;
  if (postgresTimer) clearInterval(postgresTimer);
  await stopBullWorker();
  await closeRedis();
  process.exit(0);
}

async function runPostgresTick(): Promise<boolean> {
  if (processing || stopping) return true;
  processing = true;
  try {
    await processDueJobs();
    logDbConnectivityRecovered("worker");
    return true;
  } catch (error) {
    logDbConnectivityError("worker", error);
    return false;
  } finally {
    processing = false;
  }
}

async function loop() {
  if (process.env.REDIS_URL) {
    const ready = await redisPing();
    if (!ready) {
      console.warn("[worker] Redis did not answer PING yet. BullMQ will reconnect automatically, and jobs fall back to PostgreSQL.");
    }
    startBullWorker();
    postgresTimer = setInterval(() => {
      void runPostgresTick();
    }, 15_000);
    console.log(ready ? "[worker] BullMQ worker started (Redis PONG)" : "[worker] BullMQ worker started (awaiting Redis)");
    return;
  }

  console.log("[worker] Postgres job worker started");
  let backoffMs = 5_000;
  while (!stopping) {
    const ok = await runPostgresTick();
    backoffMs = ok ? 5_000 : Math.min(backoffMs * 2, 30_000);
    await new Promise((resolve) => setTimeout(resolve, backoffMs));
  }
}

process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());

loop().catch((error) => {
  console.error("[worker] Fatal error:", error);
  process.exit(1);
});
