import { apiRoute, readJsonBody } from "@/lib/api/api-handler";
import { getCheckinStatusId } from "@/lib/api/assets";
import {
  describeApiChange,
  getRoutePerson,
  toApiPerson,
} from "@/lib/api/people";
import { checkInEverything } from "@/lib/assets/bulk-actions";
import { apiCheckinAllSchema } from "@/lib/schemas/api";

// POST /api/v1/users/{email}/checkin-all: offboarding, takes back every asset
// and accessory the person holds (docs/api.yaml). Assets that cannot be
// taken back are listed under "skipped"; the others are still done.
export const POST = apiRoute(
  async (
    request,
    client,
    context: RouteContext<"/api/v1/users/[email]/checkin-all">,
  ) => {
    const input = await readJsonBody(request, apiCheckinAllSchema);
    const person = await getRoutePerson(context);
    const statusId = await getCheckinStatusId(input.status);
    const change = await describeApiChange(client, input);

    const summary = await checkInEverything({
      userId: person.id,
      statusId,
      ...change,
    });
    return Response.json({
      person: toApiPerson(person),
      checkedIn: summary?.done ?? 0,
      accessoriesReturned: summary?.accessories ?? 0,
      skipped: (summary?.skipped ?? []).map(({ name, reason }) => ({
        asset: name,
        reason,
      })),
    });
  },
);
