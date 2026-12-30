import type { Messages } from "next-intl";
import type { z } from "zod";

// Validation messages in the picked language. A schema never holds the text:
// its own checks (refine, custom issues) name a key of the Validation
// messages, and zod's built-in checks (min, max, enum) are told apart by their
// code. The form writes them with the client's translator, the server with
// its own after parsing, so both show the same words.

export type ValidationKey = keyof Messages["Validation"];
type MessageValues = Record<string, string | number>;

// What translates a key: getTranslations("Validation") on the server,
// useTranslations("Validation") in a form.
export type ValidationTranslator = (
  key: ValidationKey,
  values?: MessageValues,
) => string;

type KeyedParams = { key: ValidationKey; values?: MessageValues };

// The params of a refine or a custom issue, e.g.
// .refine(isImei, message("imei")) or ctx.addIssue({ code: "custom", ...message("required") }).
export function message(
  key: ValidationKey,
  values?: MessageValues,
): { params: KeyedParams } {
  return { params: { key, values } };
}

// Params are untyped once zod hands them back; only message() sets a key.
function isKeyedParams(params: unknown): params is KeyedParams {
  return (
    typeof params === "object" &&
    params !== null &&
    "key" in params &&
    typeof params.key === "string"
  );
}

// An issue as the error map gets it, or as the parse result holds it.
type Issue = z.core.$ZodIssue | z.core.$ZodRawIssue;

export function translateIssue(issue: Issue, t: ValidationTranslator): string {
  switch (issue.code) {
    case "custom":
      return isKeyedParams(issue.params)
        ? t(issue.params.key, issue.params.values)
        : t("invalid");
    case "too_big": {
      const max = Number(issue.maximum);
      if (issue.origin === "string") return t("maxLength", { max });
      if (issue.origin === "array") return t("selectAtMost", { max });
      return t("atMost", { max });
    }
    case "too_small": {
      const min = Number(issue.minimum);
      if (issue.origin === "string") return t("required");
      if (issue.origin === "array") return t("selectAtLeast");
      return t("atLeast", { min });
    }
    case "invalid_value":
      return t("chooseOption");
    case "invalid_format":
      return issue.format === "email" ? t("email") : t("invalid");
    default:
      return t("invalid");
  }
}

// For zodResolver in a form: zodResolver(schema, { error: validationErrorMap(t) }).
export function validationErrorMap(t: ValidationTranslator) {
  return (issue: z.core.$ZodRawIssue) => translateIssue(issue, t);
}

// The first problem of each field, as a form shows it under the field.
export function getFirstFieldErrors(
  error: z.ZodError,
  t: ValidationTranslator,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const [field] = issue.path;
    if (typeof field === "string") errors[field] ??= translateIssue(issue, t);
  }
  return errors;
}
