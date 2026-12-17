import { hasBearerSecret } from "@/lib/secrets";

// The systems allowed to call the API (/api/v1), e.g. OAS for onboarding and
// offboarding. Each has its own key in API_KEYS, "name:key" separated by
// commas: API_KEYS="oas:<key>,other:<key>". The name is written to the
// history of what it changes, e.g. "Via OAS".

export type ApiClient = { name: string };

// A key shorter than this is ignored: `openssl rand -hex 32` gives 64.
const MIN_KEY_LENGTH = 32;

type ApiKey = ApiClient & { key: string };

function readApiKeys(): ApiKey[] {
  return (process.env.API_KEYS ?? "").split(",").flatMap((entry) => {
    const separator = entry.indexOf(":");
    const name = entry.slice(0, Math.max(separator, 0)).trim();
    const key = entry.slice(separator + 1).trim();
    return name && key.length >= MIN_KEY_LENGTH ? [{ name, key }] : [];
  });
}

// The client whose key the request carries ("Authorization: Bearer <key>"),
// or null. Without API_KEYS set, nothing gets in.
export function getApiClient(request: Request): ApiClient | null {
  const match = readApiKeys().find(({ key }) => hasBearerSecret(request, key));
  return match ? { name: match.name } : null;
}
