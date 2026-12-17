import { timingSafeEqual } from "node:crypto";

// Whether a request's "Authorization: Bearer <secret>" header carries the
// given secret. Compared in constant time, so the answer's timing tells
// nothing about how much of a guess was right.
export function hasBearerSecret(request: Request, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
