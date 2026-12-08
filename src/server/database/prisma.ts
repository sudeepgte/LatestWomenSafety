import { Prisma, PrismaClient } from "@prisma/client";
import { AppError } from "@/lib/errors";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  dbStartupVerified?: boolean;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

const RETRYABLE_PRISMA_CODES = new Set(["P1000", "P1001", "P1002", "P1008", "P1017", "P2024"]);

const CONNECTIVITY_MESSAGE_PATTERNS = [
  "can't reach database server",
  "econnrefused",
  "econnreset",
  "etimedout",
  "enotfound",
  "connection terminated unexpectedly",
  "server has closed the connection",
  "connection timed out",
  "socket hang up",
  "database is temporarily unavailable",
];

export class DatabaseUnavailableError extends AppError {
  readonly causeCode?: string;

  constructor(causeCode?: string) {
    super(
      "Services are temporarily unavailable. Please try again shortly.",
      503,
      "DATABASE_UNAVAILABLE",
    );
    this.name = "DatabaseUnavailableError";
    this.causeCode = causeCode;
  }
}

function extractSafeTarget(rawUrl: string | undefined): { valid: boolean; target: string; reason?: string } {
  if (!rawUrl || !rawUrl.trim()) {
    return { valid: false, target: "unconfigured", reason: "DATABASE_URL is not set" };
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
      return { valid: false, target: "invalid-protocol", reason: "DATABASE_URL must use postgresql:// or postgres://" };
    }
    const host = parsed.hostname || "localhost";
    const port = parsed.port || "5432";
    const db = parsed.pathname.replace(/^\//, "") || "postgres";
    return { valid: true, target: `${host}:${port}/${db}` };
  } catch {
    return { valid: false, target: "invalid-url", reason: "DATABASE_URL is not a valid URL" };
  }
}

export function getPrismaErrorCode(error: unknown): string | undefined {
  if (error instanceof DatabaseUnavailableError) return error.causeCode || "DATABASE_UNAVAILABLE";
  if (error instanceof Prisma.PrismaClientKnownRequestError) return error.code;
  if (error instanceof Prisma.PrismaClientInitializationError) return error.errorCode || "PRISMA_INIT";
  if (error instanceof Prisma.PrismaClientRustPanicError) return "PRISMA_PANIC";
  if (error instanceof Error && "code" in error && typeof (error as { code?: unknown }).code === "string") {
    return (error as { code: string }).code;
  }
  return undefined;
}

export function isDatabaseConnectivityError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof DatabaseUnavailableError) return true;
  if (error instanceof Prisma.PrismaClientInitializationError) return true;
  if (error instanceof Prisma.PrismaClientRustPanicError) return true;
  if (error instanceof Prisma.PrismaClientKnownRequestError && RETRYABLE_PRISMA_CODES.has(error.code)) {
    return true;
  }
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return CONNECTIVITY_MESSAGE_PATTERNS.some((pattern) => msg.includes(pattern));
  }
  return false;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runWithTimeout<T>(operation: () => Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new DatabaseUnavailableError("DB_TIMEOUT"));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Executes an idempotent database read operation with bounded retries and exponential backoff
 * for transient connectivity failures. Do not use for non-idempotent writes.
 */
export async function withDbRetry<T>(
  operation: () => Promise<T>,
  options?: {
    maxRetries?: number;
    baseDelayMs?: number;
    timeoutMs?: number;
    operationName?: string;
  },
): Promise<T> {
  const maxRetries = options?.maxRetries ?? 2;
  const baseDelayMs = options?.baseDelayMs ?? 120;
  const timeoutMs = options?.timeoutMs ?? 5000;
  const operationName = options?.operationName ?? "db.query";

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await runWithTimeout(operation, timeoutMs);
    } catch (error) {
      lastError = error;
      if (!isDatabaseConnectivityError(error)) {
        throw error;
      }

      const code = getPrismaErrorCode(error);
      if (attempt < maxRetries) {
        const delayMs = baseDelayMs * 2 ** attempt;
        console.warn(
          JSON.stringify({
            level: "warn",
            component: "database",
            operation: operationName,
            attempt: attempt + 1,
            maxAttempts: maxRetries + 1,
            retryInMs: delayMs,
            code,
          }),
        );
        await sleep(delayMs);
        continue;
      }

      console.error(
        JSON.stringify({
          level: "error",
          component: "database",
          operation: operationName,
          attempts: maxRetries + 1,
          code,
          message: "Database connectivity failed after bounded retries.",
        }),
      );
      throw new DatabaseUnavailableError(code);
    }
  }

  throw new DatabaseUnavailableError(getPrismaErrorCode(lastError));
}

export async function checkDatabaseHealth(
  timeoutMs = 3000,
): Promise<{ ok: boolean; latencyMs: number; errorCode?: string }> {
  const startedAt = Date.now();
  try {
    await runWithTimeout(() => prisma.$queryRaw`SELECT 1`, timeoutMs);
    return { ok: true, latencyMs: Date.now() - startedAt };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      errorCode: getPrismaErrorCode(error) || "DB_UNREACHABLE",
    };
  }
}

export async function verifyDatabaseOnStartup(): Promise<boolean> {
  if (globalForPrisma.dbStartupVerified) return true;

  const envCheck = extractSafeTarget(process.env.DATABASE_URL);
  if (!envCheck.valid) {
    console.error("[DATABASE] Environment validation failed.");
    console.error(`[DATABASE] ${envCheck.reason}.`);
    console.error("[APPLICATION] Database-dependent operations are unavailable.");
    return false;
  }

  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 16) {
    console.warn("[AUTH] AUTH_SECRET is missing or shorter than recommended.");
  }

  const health = await checkDatabaseHealth(3000);
  if (health.ok) {
    globalForPrisma.dbStartupVerified = true;
    console.info(`[DATABASE] Connected (${envCheck.target}) in ${health.latencyMs}ms.`);
    return true;
  }

  console.error("[DATABASE] Connection verification failed.");
  console.error("[DATABASE] PostgreSQL is unreachable.");
  console.error(`[DATABASE] Verify the configured host, port and service (${envCheck.target}).`);
  console.error("[APPLICATION] Database-dependent operations are unavailable.");
  return false;
}
