import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

const root = process.cwd();
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";
const children = [];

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

async function waitForPort(port, label, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isPortOpen(port)) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  console.warn(`[dev:all] Timed out waiting for ${label} on port ${port}`);
  return false;
}

function startChild(name, command, args) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  children.push({ name, child });
  child.on("exit", (code) => {
    if (code !== 0 && code !== null) {
      console.warn(`[dev:all] ${name} exited with code ${code}`);
    }
  });
  return child;
}

function shutdown() {
  console.log("\n[dev:all] Shutting down managed development processes...");
  for (const { child } of children) {
    if (!child.killed) {
      child.kill("SIGTERM");
    }
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

if (!fs.existsSync(path.join(root, ".env"))) {
  console.error("[dev:all] Missing .env file. Copy .env.example to .env first.");
  process.exit(1);
}

// 1. Ensure Redis is running if configured
if (!(await isPortOpen(6379))) {
  const dockerCheck = spawnSync("docker", ["ps", "-a", "--filter", "name=fightdfear-redis", "--format", "{{.Names}}"], {
    encoding: "utf8",
  });
  if (dockerCheck.status === 0 && dockerCheck.stdout.trim() === "fightdfear-redis") {
    console.log("[dev:all] Starting existing Docker container fightdfear-redis...");
    spawnSync("docker", ["start", "fightdfear-redis"], { stdio: "inherit" });
    await waitForPort(6379, "Redis", 10000);
  } else {
    console.warn("[dev:all] Redis not reachable on 127.0.0.1:6379; Postgres fallback will be used.");
  }
} else {
  console.log("[dev:all] Redis already running on 127.0.0.1:6379.");
}

// 2. Ensure embedded PGlite is running on 5433 (single-instance guard)
if (!(await isPortOpen(5433))) {
  console.log("[dev:all] Starting embedded PGlite database (npm run db:up)...");
  startChild("db", npmCmd, ["run", "db:up"]);
  const dbReady = await waitForPort(5433, "PGlite", 25000);
  if (!dbReady) {
    console.error("[dev:all] Database failed to start on 127.0.0.1:5433.");
    shutdown();
  }
} else {
  console.log("[dev:all] Database already listening on 127.0.0.1:5433.");
}

// 3. Ensure Prisma Client is generated
if (!fs.existsSync(path.join(root, "node_modules", ".prisma", "client", "index.js"))) {
  console.log("[dev:all] Generating Prisma Client...");
  spawnSync(npxCmd, ["prisma", "generate"], { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
}

// 4. Start Next.js, Worker, and Realtime if not already running
if (!(await isPortOpen(3000))) {
  console.log("[dev:all] Starting Next.js dev server (port 3000)...");
  startChild("next", npmCmd, ["run", "dev"]);
} else {
  console.log("[dev:all] Next.js already listening on port 3000.");
}

console.log("[dev:all] Starting background worker...");
startChild("worker", npmCmd, ["run", "worker"]);

if (!(await isPortOpen(3001))) {
  console.log("[dev:all] Starting realtime server (port 3001)...");
  startChild("realtime", npmCmd, ["run", "realtime"]);
} else {
  console.log("[dev:all] Realtime server already listening on port 3001.");
}
