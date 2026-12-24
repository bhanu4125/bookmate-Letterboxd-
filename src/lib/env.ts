import { z } from "zod";

/**
 * Runtime environment validator and secret redaction helpers.
 */

const baseEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGODB_URI: z.string().trim().optional(),
  AUTH_SECRET: z.string().trim().optional(),
  NEXT_PUBLIC_SITE_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().trim().optional(),
});

export interface EnvValidationResult {
  ok: boolean;
  warnings: string[];
  errors: string[];
}

/** Validates runtime environment variables without throwing during static builds. */
export function validateServerEnv(
  rawEnv: Readonly<Record<string, string | undefined>> = process.env,
): EnvValidationResult {
  const warnings: string[] = [];
  const errors: string[] = [];

  const parsed = baseEnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push(`${issue.path.join(".") || "env"}: ${issue.message}`);
    }
    return { ok: false, warnings, errors };
  }

  const env = parsed.data;
  if (env.NODE_ENV === "production") {
    if (!env.AUTH_SECRET || env.AUTH_SECRET.length < 32) {
      errors.push("AUTH_SECRET must be at least 32 characters in production");
    }
    if (!env.MONGODB_URI) {
      warnings.push("MONGODB_URI is unset; running in seed-fallback mode");
    }
  } else {
    if (!env.AUTH_SECRET) {
      warnings.push("AUTH_SECRET is unset outside production");
    }
  }

  if (
    Boolean(env.UPSTASH_REDIS_REST_URL) !==
    Boolean(env.UPSTASH_REDIS_REST_TOKEN)
  ) {
    warnings.push(
      "UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must both be set to enable Redis caching",
    );
  }

  return { ok: errors.length === 0, warnings, errors };
}

/** Redacts sensitive secrets/tokens before logging. */
export function redactSecret(value: string | null | undefined): string {
  if (!value) return "[unset]";
  if (value.length <= 6) return "***";
  return `${value.slice(0, 2)}***${value.slice(-2)}`;
}
