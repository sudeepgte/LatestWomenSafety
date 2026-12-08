import { checkDatabaseHealth } from "@/server/database/prisma";
import { checkRedisHealth } from "@/server/redis/client";

export type HealthReport = {
  ok: boolean;
  status: "ok" | "degraded" | "unavailable";
  service: "fight-d-fear";
  timestamp: string;
  uptimeSeconds: number;
  checks: {
    app: { ok: true };
    database: { ok: boolean; latencyMs: number; error?: string };
    redis: { configured: boolean; ok: boolean; latencyMs?: number; fallback: "postgresql"; error?: string };
    realtime: { ok: boolean; port: number; error?: string };
    worker: { mode: "bullmq+postgres" | "postgres"; ready: boolean };
  };
};

async function checkRealtimeHealth(port: number): Promise<{ ok: boolean; port: number; error?: string }> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`, {
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (!res.ok) {
      return { ok: false, port, error: `Realtime health returned HTTP ${res.status}` };
    }
    return { ok: true, port };
  } catch {
    return { ok: false, port, error: "Realtime server unreachable" };
  }
}

export async function getSystemHealth(): Promise<HealthReport> {
  const realtimePort = Number(process.env.REALTIME_PORT || 3001);
  const [database, redis, realtime] = await Promise.all([
    checkDatabaseHealth(2500),
    checkRedisHealth(2000),
    checkRealtimeHealth(realtimePort),
  ]);

  const criticalOk = database.ok;
  const optionalOk = (!redis.configured || redis.ok) && realtime.ok;
  const status: HealthReport["status"] = !criticalOk ? "unavailable" : optionalOk ? "ok" : "degraded";

  return {
    ok: criticalOk,
    status,
    service: "fight-d-fear",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    checks: {
      app: { ok: true },
      database,
      redis: { ...redis, fallback: "postgresql" },
      realtime,
      worker: {
        mode: redis.configured ? "bullmq+postgres" : "postgres",
        ready: database.ok,
      },
    },
  };
}
