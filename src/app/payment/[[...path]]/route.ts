import { handleMobileApi } from "@/server/mobile/handle";
import { withApi } from "@/server/http";

const handler = withApi(async (request, context) => {
  const params = await context.params;
  return handleMobileApi(request, ["payment", ...(params.path ?? [])]);
});

export const GET = handler;
export const POST = handler;
