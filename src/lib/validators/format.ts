import type { ZodError } from "zod";

/**
 * Flattens a ZodError into a field → message map for form consumption.
 *
 * Lives beside the schemas (rather than in `lib/api`) so client forms can
 * reuse it without importing `next/server`.
 */
export function formatZodError(error: ZodError): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    const list = fields[key] ?? [];
    list.push(issue.message);
    fields[key] = list;
  }
  return fields;
}
