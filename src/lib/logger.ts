export type LogLevel = "debug" | "info" | "warn" | "error";

const REDACTED_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "resettoken",
  "apikey",
  "authorization",
  "cookie",
  "secret",
  "mongodb_uri",
]);

export function redactLogMeta(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactLogMeta(item));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(key.toLowerCase())) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = redactLogMeta(val);
      }
    }
    return out;
  }
  return value;
}

export function formatStructuredLog(
  level: LogLevel,
  message: string,
  meta?: Record<string, unknown>
): string {
  const payload: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level,
    message,
  };
  if (meta && Object.keys(meta).length > 0) {
    payload.meta = redactLogMeta(meta);
  }
  return JSON.stringify(payload);
}

export const logger = {
  debug(message: string, meta?: Record<string, unknown>) {
    console.debug(formatStructuredLog("debug", message, meta));
  },
  info(message: string, meta?: Record<string, unknown>) {
    console.info(formatStructuredLog("info", message, meta));
  },
  warn(message: string, meta?: Record<string, unknown>) {
    console.warn(formatStructuredLog("warn", message, meta));
  },
  error(message: string, meta?: Record<string, unknown>) {
    console.error(formatStructuredLog("error", message, meta));
  },
};
