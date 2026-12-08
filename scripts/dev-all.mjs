import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

const root = process.cwd();
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";
const children = [];
const workerPidFile = path.join(root, ".data", "worker.pid");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

function isPortOpen(port, host = "127.0.0.1", timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    const done = (open) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
    socket.connect(port, host);
  });
}

async function waitForPort(port, label, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isPortOpen(port)) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  console.warn(`[dev] Timed out waiting for ${label} on port ${port}`);
  return false;
}

async function pingRedisTcp(port = 6379, host = "127.0.0.1", timeoutMs = 1500) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    const done = (ok) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => {
      socket.write("*1\r\n$4\r\nPING\r\n");
    });
    socket.once("data", (buf) => {
      done(buf.toString().includes("PONG"));
    });
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
    socket.connect(port, host);
  });
}

async function waitForRedisPong(port = 6379, timeoutMs = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await pingRedisTcp(port)) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function waitForDatabaseReady(timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = spawnSync(
      process.execPath,
      [
        "--env-file=.env",
        "-e",
        "import('pg').then(async ({default:pg})=>{const c=new pg.Client({connectionString:process.env.DATABASE_URL});await c.connect();await c.query('SELECT 1');await c.end();process.exit(0);}).catch(()=>process.exit(1))",
      ],
      { cwd: root, stdio: "ignore", timeout: 4000 },
    );
    if (res.status === 0) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function startChild(name, command, args, { detached = false } = {}) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
    detached,
  });
  children.push({ name, child });
  child.on("exit", (code) => {
    if (name === "worker" && fs.existsSync(workerPidFile)) {
      fs.rmSync(workerPidFile, { force: true });
    }
    if (code !== 0 && code !== null) {
      console.warn(`[dev] ${name} exited with code ${code}`);
    }
  });
  return child;
}

let shuttingDown = false;
function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log("\n[dev] Shutting down managed development processes...");
  if (fs.existsSync(workerPidFile)) {
    fs.rmSync(workerPidFile, { force: true });
  }
  for (const { child } of children) {
    if (!child.killed && child.pid) {
      try {
        child.kill("SIGTERM");
      } catch {
        // ignore already-exited child
      }
    }
  }
  setTimeout(() => process.exit(exitCode), 500);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

// 1. Verify .env and required environment variables
const envPath = path.join(root, ".env");
if (!fs.existsSync(envPath)) {
  console.error("[dev] Missing .env file. Copy .env.example to .env first.");
  process.exit(1);
}
loadEnvFile(envPath);

const missingVars = ["DATABASE_URL", "AUTH_SECRET"].filter((key) => !process.env[key]?.trim());
if (missingVars.length > 0) {
  console.error(`[dev] Missing required environment variable(s) in .env: ${missingVars.join(", ")}`);
  process.exit(1);
}

const summary = {
  database: "pending",
  redis: "disabled",
  worker: "pending",
  realtime: "pending",
  next: "pending",
};

// 2. Ensure Redis is running if REDIS_URL is configured
const redisUrl = process.env.REDIS_URL?.trim();
if (redisUrl) {
  let redisPort = 6379;
  try {
    redisPort = Number(new URL(redisUrl).port || 6379);
  } catch {
    console.warn("[dev] Invalid REDIS_URL format; falling back to port 6379 check.");
  }

  if (await pingRedisTcp(redisPort)) {
    summary.redis = `ready (127.0.0.1:${redisPort} PONG)`;
  } else {
    let dockerReady = spawnSync("docker", ["info", "--format", "{{.ServerVersion}}"], { encoding: "utf8" }).status === 0;
    if (!dockerReady && process.platform === "win32") {
      const dockerDesktopPaths = [
        path.join(process.env.LOCALAPPDATA || "", "Programs", "DockerDesktop", "Docker Desktop.exe"),
        "C:\\Program Files\\Docker\\Docker\\Docker Desktop.exe",
      ];
      const exe = dockerDesktopPaths.find((p) => p && fs.existsSync(p));
      if (exe) {
        console.log("[dev] Docker Desktop is not running. Launching Docker Desktop...");
        spawn(exe, [], { detached: true, stdio: "ignore" }).unref();
        const waitStart = Date.now();
        while (Date.now() - waitStart < 35_000) {
          if (spawnSync("docker", ["info", "--format", "{{.ServerVersion}}"], { stdio: "ignore" }).status === 0) {
            dockerReady = true;
            break;
          }
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
    }

    if (dockerReady) {
      const dockerCheck = spawnSync(
        "docker",
        ["ps", "-a", "--filter", "name=^/fightdfear-redis$", "--format", "{{.Names}}"],
        { encoding: "utf8" },
      );
      if (dockerCheck.status === 0 && dockerCheck.stdout.trim() === "fightdfear-redis") {
        console.log("[dev] Starting existing Docker container fightdfear-redis...");
        spawnSync("docker", ["start", "fightdfear-redis"], { stdio: "inherit" });
        const pong = await waitForRedisPong(redisPort, 12_000);
        summary.redis = pong ? `ready (fightdfear-redis PONG)` : "unavailable (Postgres fallback active)";
      } else {
        console.warn("[dev] Container fightdfear-redis not found. Postgres fallback will be used.");
        summary.redis = "unavailable (container missing; Postgres fallback)";
      }
    } else {
      console.warn("[dev] Docker Desktop is not running; Redis unavailable. Start Docker Desktop to enable Redis (Postgres fallback active).");
      summary.redis = "unavailable (Docker Desktop stopped; Postgres fallback)";
    }
  }
}

// 3. Ensure embedded PGlite / PostgreSQL is running and accepting queries
const dbPort = Number(process.env.DEV_DB_PORT || 5433);
if (!(await isPortOpen(dbPort))) {
  console.log(`[dev] Starting embedded PGlite database on 127.0.0.1:${dbPort}...`);
  startChild("db", npmCmd, ["run", "db:up"]);
  const portReady = await waitForPort(dbPort, "PGlite", 25_000);
  if (!portReady) {
    console.error(`[dev] Database failed to open port 127.0.0.1:${dbPort}.`);
    shutdown(1);
  }
} else {
  console.log(`[dev] Database port 127.0.0.1:${dbPort} already listening.`);
}

const dbQueryReady = await waitForDatabaseReady(20_000);
if (!dbQueryReady) {
  console.error(`[dev] Database at 127.0.0.1:${dbPort} did not pass readiness query (SELECT 1).`);
  shutdown(1);
}
summary.database = `ready (127.0.0.1:${dbPort})`;

// 4. Ensure Prisma Client is generated
if (!fs.existsSync(path.join(root, "node_modules", ".prisma", "client", "index.js"))) {
  console.log("[dev] Generating Prisma Client...");
  spawnSync(npxCmd, ["prisma", "generate"], { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
}

// 5. Start background worker (single-instance guard via .data/worker.pid)
let workerRunning = false;
if (fs.existsSync(workerPidFile)) {
  const existingPid = Number(fs.readFileSync(workerPidFile, "utf8").trim());
  if (isPidAlive(existingPid)) {
    workerRunning = true;
    console.log(`[dev] Background worker already running (PID ${existingPid}).`);
    summary.worker = `already running (PID ${existingPid})`;
  } else {
    fs.rmSync(workerPidFile, { force: true });
  }
}
if (!workerRunning) {
  console.log("[dev] Starting background worker...");
  const workerChild = startChild("worker", npmCmd, ["run", "worker"]);
  if (workerChild.pid) {
    fs.mkdirSync(path.dirname(workerPidFile), { recursive: true });
    fs.writeFileSync(workerPidFile, String(workerChild.pid), "utf8");
  }
  summary.worker = redisUrl && summary.redis.startsWith("ready") ? "started (BullMQ + Postgres)" : "started (Postgres mode)";
}

// 6. Start realtime server if not already running
const realtimePort = Number(process.env.REALTIME_PORT || 3001);
if (!(await isPortOpen(realtimePort))) {
  console.log(`[dev] Starting realtime server on port ${realtimePort}...`);
  startChild("realtime", npmCmd, ["run", "realtime"]);
  const rtReady = await waitForPort(realtimePort, "Realtime", 15_000);
  summary.realtime = rtReady ? `ready (127.0.0.1:${realtimePort})` : "starting";
} else {
  console.log(`[dev] Realtime server already listening on port ${realtimePort}.`);
  summary.realtime = `already running (127.0.0.1:${realtimePort})`;
}

// 7. Start Next.js application (dev:next)
const appPort = Number(process.env.PORT || 3000);
if (!(await isPortOpen(appPort))) {
  console.log(`[dev] Starting Next.js dev server on port ${appPort}...`);
  startChild("next", npmCmd, ["run", "dev:next"]);
  const nextReady = await waitForPort(appPort, "Next.js", 30_000);
  summary.next = nextReady ? `ready (http://localhost:${appPort})` : "starting";
} else {
  console.log(`[dev] Next.js already listening on port ${appPort}.`);
  summary.next = `already running (http://localhost:${appPort})`;
}

console.log("\n========================================");
console.log(" Fight D Fear — Development Readiness");
console.log("========================================");
console.log(` Database : ${summary.database}`);
console.log(` Redis    : ${summary.redis}`);
console.log(` Worker   : ${summary.worker}`);
console.log(` Realtime : ${summary.realtime}`);
console.log(` Next.js  : ${summary.next}`);
console.log("========================================\n");
