import { Prisma, PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

const DB_ERROR_COOLDOWN_MS = 30_000;
const lastDbErrorAt = new Map<string, number>();
const dbHadError = new Set<string>();

const DB_CONNECTION_ERROR_CODES = new Set(["P1000", "P1001", "P1002", "P1003", "P1008", "P1011", "P1017"]);

export function isDatabaseConnectionError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof Prisma.PrismaClientInitializationError || error instanceof Prisma.PrismaClientRustPanicError) {
    return true;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && DB_CONNECTION_ERROR_CODES.has(error.code)) {
    return true;
  }
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("Can't reach database server") ||
    message.includes("ECONNREFUSED") ||
    message.includes("ECONNRESET") ||
    message.includes("ETIMEDOUT") ||
    message.includes("Connection terminated unexpectedly") ||
    message.includes("Server has closed the connection")
  );
}

export function logDbConnectivityError(context: string, error: unknown) {
  const message = error instanceof Error ? error.message.split("\n")[0] : "Database connection error";
  const key = `${context}:${message}`;
  const now = Date.now();
  const last = lastDbErrorAt.get(key) ?? 0;
  dbHadError.add(context);
  if (now - last >= DB_ERROR_COOLDOWN_MS) {
    lastDbErrorAt.set(key, now);
    console.error(`[db:${context}] ${message}`);
  }
}

export function logDbConnectivityRecovered(context: string) {
  if (!dbHadError.has(context)) return;
  dbHadError.delete(context);
  for (const key of lastDbErrorAt.keys()) {
    if (key.startsWith(`${context}:`)) lastDbErrorAt.delete(key);
  }
  console.log(`[db:${context}] Database connection recovered.`);
}

export async function checkDatabaseHealth(timeoutMs = 3000): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const startedAt = Date.now();
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Database health check timed out")), timeoutMs);
      }),
    ]);
    return { ok: true, latencyMs: Date.now() - startedAt };
  } catch (error) {
    const safeError = isDatabaseConnectionError(error) ? "Database server unreachable" : "Database check failed";
    return { ok: false, latencyMs: Date.now() - startedAt, error: safeError };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
