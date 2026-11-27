import type { ZodType } from "zod";
import { AppError } from "@/lib/errors";

export async function readJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new AppError("Send a JSON request body.", 400, "INVALID_JSON");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new AppError(parsed.error.issues[0]?.message || "Check the form and try again.", 400, "VALIDATION_ERROR");
  }
  return parsed.data;
}
