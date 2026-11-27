export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("x-fdf-requested-with", "fdf");
  if (init?.body && !(init.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(path, { ...init, headers });
  if (response.headers.get("content-type")?.includes("text/csv")) {
    return response as T;
  }
  const body = (await response.json()) as { success: boolean; data: T; error?: string };
  if (!response.ok || body.success === false) {
    throw new Error(body.error || "Request failed");
  }
  return body.data;
}
