import type { ApiClient } from "@/lib/api/api-clients";
import { ApiError } from "@/lib/api/api-handler";
import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { apiEmailSchema } from "@/lib/schemas/api";
import { hasRecentRun } from "@/lib/sync/sync-run";
import { syncUsers } from "@/lib/users/user-sync";

// People as the API finds them: by email, the key other systems know them by.

const personSelect = {
  id: true,
  email: true,
  displayName: true,
  isActive: true,
} satisfies Prisma.UserSelect;

type Person = Prisma.UserGetPayload<{ select: typeof personSelect }>;

// The person as responses show them: no database id.
export function toApiPerson({ email, displayName, isActive }: Person) {
  return { email, displayName, isActive };
}

// A caller retrying an unknown email starts at most one user sync this often,
// so a tight retry loop does not hammer Graph.
const MISSING_PERSON_SYNC_MS = 60 * 1000;

// The person with this email; 404 when AMS does not know them. With
// `syncIfMissing`, an unknown email first starts a sync with Entra ID: a new
// employee onboarded today is not in AMS until the daily user sync.
export async function getPerson(
  email: string,
  { syncIfMissing = false } = {},
): Promise<Person> {
  const find = () =>
    prisma.user.findUnique({ where: { email }, select: personSelect });
  let person = await find();
  if (
    !person &&
    syncIfMissing &&
    !(await hasRecentRun("USERS", MISSING_PERSON_SYNC_MS))
  ) {
    await syncUsers();
    person = await find();
  }
  if (!person) {
    throw new ApiError(
      404,
      `No one has the email ${email} in AMS. People come from the employees group in Entra ID.`,
    );
  }
  return person;
}

// The person of a /users/{email}/… route; 400 for a malformed email.
export async function getRoutePerson(
  context: { params: Promise<{ email: string }> },
  options?: { syncIfMissing?: boolean },
) {
  const { email } = await context.params;
  const parsed = apiEmailSchema.safeParse(email);
  if (!parsed.success) {
    throw new ApiError(400, `${email} is not an email address.`);
  }
  return getPerson(parsed.data, options);
}

// Who a change is by, and its note for the history: the calling system
// always ("Via OAS: <note>"), and the person who did it in that system when
// AMS knows them too.
export async function describeApiChange(
  client: ApiClient,
  { note, performedBy }: { note?: string | null; performedBy?: string },
): Promise<{ actorId: number | null; note: string }> {
  const actor = performedBy
    ? await prisma.user.findUnique({
        where: { email: performedBy },
        select: { id: true },
      })
    : null;
  const via = `Via ${client.name.toUpperCase()}`;
  return { actorId: actor?.id ?? null, note: note ? `${via}: ${note}` : via };
}
