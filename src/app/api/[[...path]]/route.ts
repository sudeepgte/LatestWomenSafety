import { handleApi } from "@/server/api/dispatch";
import { withApi } from "@/server/http";

const handler = withApi(async (request, context) => {
  const params = await context.params;
  return handleApi(request, params.path ?? []);
});

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
