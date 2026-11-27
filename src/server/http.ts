import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { AppError, isAppError } from "@/lib/errors";

export type ApiSuccess<T> = {
  success: true;
  message: string;
  data: T;
};

export function jsonOk<T>(data: T, message = "Operation completed successfully", status = 200) {
  const body: ApiSuccess<T> = { success: true, message, data };
  return NextResponse.json(body, { status });
}

export function jsonError(error: string, code: string, status: number, correlationId: string) {
  return NextResponse.json(
    { success: false, error, code, correlationId },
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
  const expected = process.env.APP_ORIGIN || "http://localhost:3000";
  if (origin === expected) return;
  if (!origin && request.headers.get("x-fdf-requested-with") === "fdf") return;
  throw new AppError("This request was rejected.", 403, "ORIGIN_REJECTED");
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
      if (isAppError(error)) {
        return jsonError(error.message, error.code, error.status, correlationId);
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return jsonError("That record already exists.", "CONFLICT", 409, correlationId);
      }
      logFailure(correlationId, error);
      return jsonError("Something went wrong. Please try again.", "INTERNAL_ERROR", 500, correlationId);
    }
  };
}
