import { ApiError, apiRoute, readJsonBody } from "@/lib/api/api-handler";
import { getApiAsset, getTaggedAssetId } from "@/lib/api/assets";
import { describeApiChange, getPerson, toApiPerson } from "@/lib/api/people";
import { checkOutAsset } from "@/lib/assets/checkout";
import { apiCheckoutSchema } from "@/lib/schemas/api";

// POST /api/v1/assets/{assetTag}/checkout: onboarding, hands the asset to a
// person (docs/api.yaml). Refused (409) when it is not ready to hand out,
// e.g. already checked out or in repair, or is not a person's kind of asset.
export const POST = apiRoute(
  async (
    request,
    client,
    context: RouteContext<"/api/v1/assets/[assetTag]/checkout">,
  ) => {
    const input = await readJsonBody(request, apiCheckoutSchema);
    const assetId = await getTaggedAssetId((await context.params).assetTag);
    // A new employee may have joined Entra ID after today's user sync.
    const person = await getPerson(input.email, { syncIfMissing: true });
    if (!person.isActive) {
      throw new ApiError(409, `${person.email} is no longer active.`);
    }
    const change = await describeApiChange(client, input);

    const refused = await checkOutAsset({
      assetId,
      holderId: person.id,
      assignTo: "user",
      ...change,
    });
    if (refused) throw new ApiError(409, refused);
    return Response.json({
      person: toApiPerson(person),
      asset: await getApiAsset(assetId),
    });
  },
);
