import { handleApi } from "@/server/api/dispatch";
import { withApi } from "@/server/http";
import { isMobileClient } from "@/server/mobile/contract";
import { handleMobileApi } from "@/server/mobile/handle";

const handler = withApi(async (request, context) => {
  const params = await context.params;
  const path = params.path ?? [];
  if (isMobileClient(request)) return handleMobileApi(request, path);
  return handleApi(request, path);
});

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
