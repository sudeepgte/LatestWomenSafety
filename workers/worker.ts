import { processDueJobs, startBullWorker } from "../src/server/services/job-service";

async function loop() {
  if (process.env.REDIS_URL) {
    startBullWorker();
    console.log("BullMQ worker started");
    return;
  }
  console.log("Postgres job worker started");
  for (;;) {
    await processDueJobs();
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
}

loop().catch((error) => {
  console.error(error);
  process.exit(1);
});
