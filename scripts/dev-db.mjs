import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import fs from "node:fs";
import path from "node:path";

const port = Number(process.env.DEV_DB_PORT || 5433);
const dataDir = path.join(process.cwd(), ".data", "pglite");
fs.mkdirSync(dataDir, { recursive: true });

// CRC-32C (Castagnoli) for PostgreSQL pg_control validation and repair
const CRC32C_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) c = (c & 1) ? (c >>> 1) ^ 0x82F63B78 : c >>> 1;
  CRC32C_TABLE[i] = c >>> 0;
}
function computeCrc32c(data, len) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < len; i++) {
    crc = CRC32C_TABLE[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

/**
 * When an ungraceful process termination (e.g. SIGKILL, abrupt power loss, or terminal abort)
 * interrupts PostgreSQL before a dirty checkpoint record is written to disk, pg_control
 * may point to a torn LSN position in WAL. This function scans WAL for the latest valid checkpoint
 * record and synchronizes pg_control to ensure robust, self-healing startup.
 */
function repairTornCheckpointIfNeeded(dir) {
  const controlPath = path.join(dir, "global", "pg_control");
  const walDir = path.join(dir, "pg_wal");
  if (!fs.existsSync(controlPath) || !fs.existsSync(walDir)) return;

  try {
    const cBuf = fs.readFileSync(controlPath);
    if (cBuf.length < 8192) return;

    const currentCpLsn = cBuf.readBigUInt64LE(32);
    const segNo = currentCpLsn / 0x1000000n;
    const segName = "0000000100000000" + segNo.toString(16).toUpperCase().padStart(8, "0");
    const walPath = path.join(walDir, segName);

    if (!fs.existsSync(walPath)) return;
    const walBuf = fs.readFileSync(walPath);
    const segOffset = Number(currentCpLsn & 0xFFFFFFn);

    // If offset points past file or does not point to a valid 122-byte RM_XLOG checkpoint record, a tear occurred.
    const cpTotLen = segOffset + 24 <= walBuf.length ? walBuf.readUInt32LE(segOffset) : 0;
    const cpRmid = segOffset + 24 <= walBuf.length ? walBuf.readUInt8(segOffset + 17) : 255;
    const cpInfo = segOffset + 24 <= walBuf.length ? walBuf.readUInt8(segOffset + 16) : 255;
    const hasTear =
      segOffset + 122 > walBuf.length ||
      cpTotLen !== 122 ||
      cpRmid !== 0 ||
      (cpInfo !== 0x00 && cpInfo !== 0x10);
    if (!hasTear) return;

    console.warn(`[dev-db] Detected ungraceful shutdown with torn checkpoint pointer at 0x${currentCpLsn.toString(16)}. Self-healing...`);

    // Scan backwards from segOffset for the latest valid 122-byte checkpoint record in WAL
    let latestValidOff = -1;
    for (let off = segOffset - 8; off >= 0; off -= 8) {
      if (off + 122 <= walBuf.length) {
        const totLen = walBuf.readUInt32LE(off);
        const rmid = walBuf.readUInt8(off + 17);
        const info = walBuf.readUInt8(off + 16);
        if (totLen === 122 && rmid === 0 && (info === 0x00 || info === 0x10)) {
          latestValidOff = off;
          break;
        }
      }
    }

    if (latestValidOff === -1) {
      console.warn("[dev-db] Could not locate earlier checkpoint in active WAL segment.");
      return;
    }

    const validCpLsn = (segNo * 0x1000000n) + BigInt(latestValidOff);
    const walCpData = walBuf.subarray(latestValidOff + 26, latestValidOff + 26 + 96);

    // Update checkPoint LSN and checkPointCopy struct
    cBuf.writeBigUInt64LE(validCpLsn, 32);
    walCpData.copy(cBuf, 40);

    // Recompute and write pg_control CRC32C
    const newCrc = computeCrc32c(cBuf, 308);
    cBuf.writeUInt32LE(newCrc, 308);

    fs.writeFileSync(controlPath, cBuf);
    console.log(`[dev-db] Successfully recovered pg_control to latest valid checkpoint at 0x${validCpLsn.toString(16)}.`);
  } catch (err) {
    console.warn("[dev-db] Checkpoint recovery scan encountered:", err.message);
  }
}

let db;
try {
  db = await PGlite.create(dataDir);
} catch (err) {
  if (err.message?.includes("PGlite failed to initialize properly")) {
    console.warn("[dev-db] Initial creation failed. Attempting automatic database recovery...");
    repairTornCheckpointIfNeeded(dataDir);
    db = await PGlite.create(dataDir);
  } else {
    throw err;
  }
}

const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1", maxConnections: 10 });
await server.start();

console.log(`Fight D Fear Postgres is ready on 127.0.0.1:${port} (embedded PGlite)`);
console.log("Use DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/postgres?schema=public");

const shutdown = async () => {
  console.log("\n[dev-db] Shutting down embedded database gracefully...");
  try {
    await server.stop();
    await db.exec("CHECKPOINT;");
    await db.close();
  } catch (err) {
    console.error("[dev-db] Error during shutdown:", err.message);
  }
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
