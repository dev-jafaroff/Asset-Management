import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth/server";

// Better Auth's endpoints, e.g. the Microsoft callback
// /api/auth/callback/microsoft (the redirect URI in Entra). The handlers
// are made per request, as the auth instance is created on first use.
export function GET(request: Request) {
  return toNextJsHandler(getAuth()).GET(request);
}

export function POST(request: Request) {
  return toNextJsHandler(getAuth()).POST(request);
}
