/**
 * MongoDB connection configuration.
 *
 * Reads `MONGODB_URI` from the environment; when it is absent (local dev
 * without a running Mongo), callers receive `null` and can degrade gracefully.
 */
export interface DatabaseConfig {
  uri: string;
  dbName?: string;
}

const ENV_URI = process.env.MONGODB_URI;

/** True when a Mongo connection string is configured. */
export const isDatabaseConfigured: boolean = ENV_URI !== undefined && ENV_URI !== "";

/** Returns the configured URI or `null` when the environment lacks one. */
export function getDatabaseConfig(): DatabaseConfig | null {
  if (!isDatabaseConfigured) {
    return null;
  }
  return { uri: ENV_URI as string };
}
