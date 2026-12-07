import { inferPortalFromPathname } from "@/lib/portal-auth";

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: Record<string, string>;

  constructor(message: string, status: number, code = "API_ERROR", details?: Record<string, string>) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("x-fdf-requested-with", "fdf");
  if (typeof window !== "undefined" && !headers.has("x-fdf-portal")) {
    const portal = inferPortalFromPathname(window.location.pathname);
    if (portal) {
      headers.set("x-fdf-portal", portal);
    }
  }
  if (init?.body && !(init.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(path, { ...init, headers });
  const contentType = response.headers.get("content-type") || "";
  if (response.ok && contentType.includes("text/csv")) {
    return response as T;
  }

  let body: { success?: boolean; data?: T; error?: string; code?: string; details?: Record<string, string> } | null = null;
  try {
    const raw = await response.text();
    body = raw ? (JSON.parse(raw) as { success?: boolean; data?: T; error?: string; code?: string; details?: Record<string, string> }) : null;
  } catch {
    throw new ApiClientError(
      response.status === 401
        ? "Your session has expired. Please sign in again."
        : "The server returned an unexpected response.",
      response.status || 500,
      "INVALID_RESPONSE",
    );
  }

  if (!response.ok || !body || body.success === false) {
    const message =
      body?.error ||
      (response.status === 401
        ? "Your session has expired. Please sign in again."
        : response.status === 403
          ? "Administrator access is required for this action."
          : "Request failed.");
    throw new ApiClientError(message, response.status, body?.code || "REQUEST_FAILED", body?.details);
  }

  if (body.data === undefined) {
    throw new ApiClientError("Server response omitted required payload data.", 502, "INVALID_PAYLOAD");
  }
  return body.data;
}
