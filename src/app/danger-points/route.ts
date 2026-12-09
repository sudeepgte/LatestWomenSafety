import { handleMobileApi } from "@/server/mobile/handle";
import { withApi } from "@/server/http";

const handler = withApi(async (request) => handleMobileApi(request, ["danger-points"]));

export const GET = handler;
export const POST = handler;
