import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

const root = process.cwd();
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";
const children = [];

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

async function waitForPort(port, label, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isPortOpen(port)) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  console.warn(`[start] Timed out waiting for ${label} on port ${port}`);
  return false;
}

function startChild(name, command, args, extraEnv = {}) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32" && command.endsWith(".cmd"),
    env: { ...process.env, NODE_ENV: "production", ...extraEnv },
  });
  children.push({ name, child });
  child.on("exit", (code) => {
    if (code !== 0 && code !== null) {
      console.warn(`[start] ${name} exited with code ${code}`);
    }
  });
  return child;
}

function shutdown() {
  console.log("\n[start] Shutting down production processes...");
  for (const { child } of children) {
    if (!child.killed) {
      child.kill("SIGTERM");
    }
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

const envPath = path.join(root, ".env");
if (!fs.existsSync(envPath)) {
  console.error("[start] Missing .env file. Copy .env.example to .env first.");
  process.exit(1);
}
loadEnvFile(envPath);

// 1. Ensure Redis is running if configured
if (!(await isPortOpen(6379))) {
  const dockerCheck = spawnSync("docker", ["ps", "-a", "--filter", "name=fightdfear-redis", "--format", "{{.Names}}"], {
    encoding: "utf8",
  });
  if (dockerCheck.status === 0 && dockerCheck.stdout.trim() === "fightdfear-redis") {
    console.log("[start] Starting existing Docker container fightdfear-redis...");
    spawnSync("docker", ["start", "fightdfear-redis"], { stdio: "inherit" });
    await waitForPort(6379, "Redis", 10000);
  } else {
    console.warn("[start] Redis not reachable on 127.0.0.1:6379; Postgres fallback will be used.");
  }
} else {
  console.log("[start] Redis already running on 127.0.0.1:6379.");
}

// 2. Ensure embedded PGlite is running if configured for local DB port
const dbPort = Number(process.env.DEV_DB_PORT || 5433);
if (!(await isPortOpen(dbPort))) {
  console.log(`[start] Starting embedded PGlite database on port ${dbPort} (npm run db:up)...`);
  startChild("db", npmCmd, ["run", "db:up"]);
  const dbReady = await waitForPort(dbPort, "PGlite", 25000);
  if (!dbReady) {
    console.error(`[start] Database failed to start on 127.0.0.1:${dbPort}.`);
    shutdown();
  }
} else {
  console.log(`[start] Database already listening on 127.0.0.1:${dbPort}.`);
}

// 3. Ensure Prisma Client is generated
if (!fs.existsSync(path.join(root, "node_modules", ".prisma", "client", "index.js"))) {
  console.log("[start] Generating Prisma Client...");
  spawnSync(npxCmd, ["prisma", "generate"], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
}

// 4. Ensure production build exists
const buildIdPath = path.join(root, ".next", "BUILD_ID");
const standaloneServerPath = path.join(root, ".next", "standalone", "server.js");
if (!fs.existsSync(buildIdPath) || !fs.existsSync(standaloneServerPath)) {
  console.log("[start] Production build not found. Running npm run build...");
  const buildResult = spawnSync(npmCmd, ["run", "build"], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env, NODE_ENV: "production" },
  });
  if (buildResult.status !== 0) {
    console.error("[start] Production build failed.");
    shutdown();
  }
}

// 5. Sync static assets required by Next.js standalone server
const standaloneDir = path.join(root, ".next", "standalone");
const publicSrc = path.join(root, "public");
const publicDest = path.join(standaloneDir, "public");
if (fs.existsSync(publicSrc)) {
  fs.cpSync(publicSrc, publicDest, { recursive: true, force: true });
}
const staticSrc = path.join(root, ".next", "static");
const staticDest = path.join(standaloneDir, ".next", "static");
if (fs.existsSync(staticSrc)) {
  fs.cpSync(staticSrc, staticDest, { recursive: true, force: true });
}

// 6. Start production frontend + API server, background worker, and realtime server
const appPort = process.env.PORT || "3000";
if (!(await isPortOpen(Number(appPort)))) {
  console.log(`[start] Starting Next.js production server (port ${appPort})...`);
  startChild("next", process.execPath, [standaloneServerPath], {
    PORT: appPort,
    HOSTNAME: process.env.HOSTNAME || "0.0.0.0",
  });
} else {
  console.log(`[start] Next.js already listening on port ${appPort}.`);
}

console.log("[start] Starting background worker (production)...");
startChild("worker", npmCmd, ["run", "worker"]);

const realtimePort = Number(process.env.REALTIME_PORT || 3001);
if (!(await isPortOpen(realtimePort))) {
  console.log(`[start] Starting realtime server (port ${realtimePort})...`);
  startChild("realtime", npmCmd, ["run", "realtime"]);
} else {
  console.log(`[start] Realtime server already listening on port ${realtimePort}.`);
}
