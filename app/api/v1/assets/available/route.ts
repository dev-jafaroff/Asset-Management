import { apiRoute } from "@/lib/api/api-handler";
import { listAvailableAssets, parsePersonType } from "@/lib/api/assets";

// GET /api/v1/assets/available[?type=PC]: labeled assets ready to hand to a
// person, to choose from during onboarding (docs/api.yaml).
export const GET = apiRoute(async (request) => {
  const type = new URL(request.url).searchParams.get("type");
  const assets = await listAvailableAssets(parsePersonType(type));
  return Response.json({ assets });
});
