import IORedis, { type Redis } from "ioredis";

const globalRedis = globalThis as unknown as {
  fdfRedis?: Redis;
  fdfBull?: Redis;
  fdfSubscriber?: Redis;
};

const lastErrorLogAt = new Map<string, number>();
const ERROR_LOG_COOLDOWN_MS = 30_000;

function attachErrorHandler(client: Redis, label: string) {
  client.on("error", (error: Error) => {
    const now = Date.now();
    const key = `${label}:${error.message}`;
    const last = lastErrorLogAt.get(key) ?? 0;
    if (now - last >= ERROR_LOG_COOLDOWN_MS) {
      lastErrorLogAt.set(key, now);
      console.error(`Redis ${label}: ${error.message}`);
    }
  });
  client.on("ready", () => {
    for (const key of lastErrorLogAt.keys()) {
      if (key.startsWith(`${label}:`)) lastErrorLogAt.delete(key);
    }
  });
}

function createClient(label: string, bullmq: boolean) {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  const client = new IORedis(url, {
    maxRetriesPerRequest: bullmq ? null : 1,
    enableOfflineQueue: bullmq,
    connectTimeout: 2000,
    lazyConnect: false,
    retryStrategy(times) {
      return Math.min(times * 200, 2000);
    },
    reconnectOnError() {
      return true;
    },
  });
  attachErrorHandler(client, label);
  return client;
}

const ACTIVE_STATUS = new Set(["wait", "connecting", "connect", "ready", "reconnecting"]);

function live(client: Redis | undefined) {
  return Boolean(client && ACTIVE_STATUS.has(client.status));
}

function waitUntilReady(client: Redis, timeoutMs: number) {
  if (client.status === "ready") return Promise.resolve(true);
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ready: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      client.off("ready", onReady);
      client.off("end", onEnd);
      resolve(ready);
    };
    const onReady = () => finish(true);
    const onEnd = () => finish(false);
    const timer = setTimeout(() => finish(client.status === "ready"), timeoutMs);
    client.once("ready", onReady);
    client.once("end", onEnd);
    if (client.status === "ready") finish(true);
  });
}

let unavailableUntil = 0;

export function noteCommandFailure(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (!message.includes("Stream isn't writeable") && !message.includes("Connection is closed") && !message.includes("ECONNREFUSED")) return;
  const client = globalRedis.fdfRedis;
  if (!client) return;
  globalRedis.fdfRedis = undefined;
  unavailableUntil = Date.now() + 5000;
  client.disconnect();
}

/** Shared command connection for cache, rate limits, and publish. */
export function getRedis(): Redis | null {
  if (!process.env.REDIS_URL) return null;
  if (!live(globalRedis.fdfRedis)) {
    unavailableUntil = 0;
    globalRedis.fdfRedis = createClient("commands", false) ?? undefined;
  }
  return globalRedis.fdfRedis ?? null;
}

export async function commandRedis(): Promise<Redis | null> {
  const client = getRedis();
  if (!client) return null;
  if (client.status === "ready") return client;
  if (Date.now() < unavailableUntil) return null;
  const ready = await waitUntilReady(client, 1500);
  if (!ready) unavailableUntil = Date.now() + 2000;
  return ready ? client : null;
}

/** BullMQ requires its own connection with maxRetriesPerRequest set to null. */
export function getBullRedis(): Redis | null {
  if (!process.env.REDIS_URL) return null;
  if (!live(globalRedis.fdfBull)) {
    globalRedis.fdfBull = createClient("bullmq", true) ?? undefined;
  }
  return globalRedis.fdfBull ?? null;
}

/** Subscribers cannot share a command connection. */
export function getRedisSubscriber(): Redis | null {
  if (!process.env.REDIS_URL) return null;
  if (!live(globalRedis.fdfSubscriber)) {
    globalRedis.fdfSubscriber = createClient("subscriber", false) ?? undefined;
  }
  return globalRedis.fdfSubscriber ?? null;
}

export async function redisPing(): Promise<boolean> {
  const client = await commandRedis();
  if (!client) return false;
  try {
    return (await client.ping()) === "PONG";
  } catch (error) {
    noteCommandFailure(error);
    return false;
  }
}

export async function closeRedis() {
  const clients = [globalRedis.fdfRedis, globalRedis.fdfBull, globalRedis.fdfSubscriber];
  globalRedis.fdfRedis = undefined;
  globalRedis.fdfBull = undefined;
  globalRedis.fdfSubscriber = undefined;
  await Promise.all(clients.filter(Boolean).map((client) => client!.quit().catch(() => client!.disconnect())));
}
