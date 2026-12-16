import { apiRoute } from "@/lib/api/api-handler";
import { getHeldItems } from "@/lib/api/assets";
import { getRoutePerson, toApiPerson } from "@/lib/api/people";

// GET /api/v1/users/{email}/assets: everything the person holds, e.g. the
// checklist of an offboarding (docs/api.yaml).
export const GET = apiRoute(
  async (
    _request,
    _client,
    context: RouteContext<"/api/v1/users/[email]/assets">,
  ) => {
    const person = await getRoutePerson(context);
    return Response.json({
      person: toApiPerson(person),
      ...(await getHeldItems(person.id)),
    });
  },
);
