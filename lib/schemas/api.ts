import { z } from "zod";
import { normalizeEmail } from "@/lib/auth/entra";
import { eventNoteSchema } from "@/lib/schemas/asset";

// Request bodies of the API (/api/v1, docs/api.yaml).

// An email as people are stored: trimmed and lowercase.
export const apiEmailSchema = z
  .string({ error: "Must be an email address." })
  .overwrite(normalizeEmail)
  .pipe(z.email("Must be an email address."));

const apiNoteSchema = eventNoteSchema.optional();

// The person working in the calling system (e.g. the HR employee), written
// to the history as who did it when they are in AMS too.
const performedBySchema = apiEmailSchema.optional();

export const apiCheckoutSchema = z.object({
  email: apiEmailSchema,
  note: apiNoteSchema,
  performedBy: performedBySchema,
});

export const apiCheckinAllSchema = z.object({
  // A status name, e.g. "In repair"; "In storage" when left out.
  status: z.string().trim().min(1, "Must be a status name.").optional(),
  note: apiNoteSchema,
  performedBy: performedBySchema,
});

export type ApiCheckoutInput = z.output<typeof apiCheckoutSchema>;
export type ApiCheckinAllInput = z.output<typeof apiCheckinAllSchema>;
