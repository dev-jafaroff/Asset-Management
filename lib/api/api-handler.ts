import { getTranslations } from "next-intl/server";
import type { z } from "zod";
import { getApiClient, type ApiClient } from "@/lib/api/api-clients";
import { translateIssue } from "@/lib/schemas/validation";

// What every API route (/api/v1, docs/api.yaml) shares: the key check, JSON
// bodies and errors. An error is always { "error": "<what went wrong>" }.

// A refusal with its HTTP status, e.g. 404 "No one has the email …".
// Thrown anywhere in a handler; apiRoute turns it into the response.
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function apiErrorResponse(status: number, message: string): Response {
  return Response.json({ error: message }, { status });
}

// A route handler that runs only for a known client, e.g.
// export const POST = apiRoute(async (request, client, context) => …).
export function apiRoute<Context>(
  handler: (
    request: Request,
    client: ApiClient,
    context: Context,
  ) => Promise<Response>,
): (request: Request, context: Context) => Promise<Response> {
  return async (request, context) => {
    const client = getApiClient(request);
    if (!client) return apiErrorResponse(401, "Unknown or missing API key.");
    try {
      return await handler(request, client, context);
    } catch (error) {
      if (error instanceof ApiError) {
        return apiErrorResponse(error.status, error.message);
      }
      console.error(`API ${request.method} ${request.url} failed`, error);
      return apiErrorResponse(500, "Something went wrong on the server.");
    }
  };
}

// The request's JSON body checked against the schema; an empty body counts
// as {}, so a request with only optional fields may send none.
export async function readJsonBody<Schema extends z.ZodType>(
  request: Request,
  schema: Schema,
): Promise<z.output<Schema>> {
  const text = await request.text();
  let body: unknown;
  try {
    body = text.trim() ? JSON.parse(text) : {};
  } catch {
    throw new ApiError(400, "The body is not valid JSON.");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue.path.join(".");
    // Other systems read the API in English, whatever their user picked.
    const t = await getTranslations({ locale: "en", namespace: "Validation" });
    const message = translateIssue(issue, t);
    throw new ApiError(400, field ? `${field}: ${message}` : message);
  }
  return parsed.data;
}
