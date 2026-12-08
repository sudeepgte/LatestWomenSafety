import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { AppError, isAppError } from "@/lib/errors";
import {
  getPrismaErrorCode,
  isDatabaseConnectionError,
  isDatabaseConnectivityError,
  logDbConnectivityError,
} from "@/server/database/prisma";

export type ApiSuccess<T> = {
  success: true;
  message: string;
  data: T;
};

export function jsonOk<T>(data: T, message = "Operation completed successfully", status = 200) {
  const body: ApiSuccess<T> = { success: true, message, data };
  return NextResponse.json(body, { status });
}

export function jsonError(error: string, code: string, status: number, correlationId: string, details?: Record<string, string>) {
  return NextResponse.json(
    { success: false, error, code, correlationId, ...(details ? { details } : {}) },
    { status, headers: { "x-correlation-id": correlationId } },
  );
}

function logFailure(correlationId: string, error: unknown) {
  const message = error instanceof Error ? error.message : "Unknown error";
  const stack = error instanceof Error ? error.stack : undefined;
  console.error(JSON.stringify({ level: "error", correlationId, message, stack }));
}

function assertOrigin(request: Request) {
  if (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS") return;
  const pathname = new URL(request.url).pathname;
  if (pathname === "/api/payments/razorpay/webhook") return;

  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const host = request.headers.get("host") || "";
  const forwardedHost = request.headers.get("x-forwarded-host") || "";
  const requestedWith = request.headers.get("x-fdf-requested-with");
  const expectedOrigin = (process.env.APP_ORIGIN || "http://localhost:3000").replace(/\/$/, "");

  const getOriginHost = (urlStr: string | null): string | null => {
    if (!urlStr) return null;
    try {
      return new URL(urlStr).host;
    } catch {
      return null;
    }
  };

  const reqUrlOrigin = new URL(request.url).origin.replace(/\/$/, "");
  const expectedHost = getOriginHost(expectedOrigin);
  const originHost = getOriginHost(origin);
  const refererHost = getOriginHost(referer);

  const isLocalDevelopment =
    process.env.APP_ENV === "development" || process.env.NODE_ENV !== "production";

  // 1. Direct match with configured APP_ORIGIN or request.url origin
  if (origin && (origin.replace(/\/$/, "") === expectedOrigin || origin.replace(/\/$/, "") === reqUrlOrigin)) {
    return;
  }

  // 2. Host match (same-origin request)
  if (originHost && (originHost === host || (forwardedHost && originHost === forwardedHost) || originHost === expectedHost)) {
    return;
  }

  // 3. In local development, accept loopback / LAN addresses
  if (isLocalDevelopment && originHost) {
    const isLoopbackOrLocal =
      originHost.startsWith("localhost:") ||
      originHost.startsWith("127.0.0.1:") ||
      originHost.startsWith("192.168.") ||
      originHost.startsWith("10.") ||
      originHost.startsWith("172.") ||
      originHost === "localhost" ||
      originHost === "127.0.0.1" ||
      originHost === "[::1]" ||
      originHost.startsWith("[::1]:");
    if (isLoopbackOrLocal) {
      return;
    }
  }

  // 4. Missing Origin header (same-origin GET/POST or non-browser/app clients)
  if (!origin) {
    if (refererHost && (refererHost === host || refererHost === expectedHost)) {
      return;
    }
    if (requestedWith === "fdf") {
      return;
    }
  }

  // 5. Custom application header for local development
  if (requestedWith === "fdf" && isLocalDevelopment) {
    return;
  }

  throw new AppError("Invalid request origin or security token.", 403, "ORIGIN_REJECTED");
}

type Handler = (request: Request, context: { params: Promise<{ path?: string[] }> }) => Promise<unknown>;

export function withApi(handler: Handler) {
  return async (request: Request, context: { params: Promise<{ path?: string[] }> }) => {
    const correlationId = request.headers.get("x-correlation-id") || randomUUID();
    try {
      assertOrigin(request);
      const result = await handler(request, context);
      if (result instanceof Response) {
        result.headers.set("x-correlation-id", correlationId);
        return result;
      }
      const response = jsonOk(result);
      response.headers.set("x-correlation-id", correlationId);
      return response;
    } catch (error) {
      if (isDatabaseConnectivityError(error)) {
        const code = getPrismaErrorCode(error) || "DATABASE_UNAVAILABLE";
        console.error(
          JSON.stringify({
            level: "error",
            correlationId,
            code: "SERVICE_UNAVAILABLE",
            dbCode: code,
            message: "Database connectivity failure during API request.",
          }),
        );
        return jsonError(
          "Services are temporarily unavailable. Please try again shortly.",
          "SERVICE_UNAVAILABLE",
          503,
          correlationId,
        );
      }
      if (isAppError(error)) {
        return jsonError(error.message, error.code, error.status, correlationId, error.details);
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return jsonError("That record already exists.", "CONFLICT", 409, correlationId);
      }
      if (isDatabaseConnectionError(error)) {
        logDbConnectivityError("api", error);
        return jsonError("Database service temporarily unavailable. Please try again shortly.", "SERVICE_UNAVAILABLE", 503, correlationId);
      }
      logFailure(correlationId, error);
      return jsonError("Something went wrong. Please try again.", "INTERNAL_ERROR", 500, correlationId);
    }
  };
}
