/* Minimal structured logger. Swap for a hosted sink (Axiom, Datadog, Sentry) in production. */
type Level = "info" | "warn" | "error";

function write(level: Level, scope: string, payload: unknown) {
  const entry = {
    level,
    scope,
    time: new Date().toISOString(),
    ...(payload instanceof Error
      ? { message: payload.message, stack: process.env.NODE_ENV === "production" ? undefined : payload.stack }
      : { data: payload }),
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}

export const logger = {
  info: (scope: string, payload?: unknown) => write("info", scope, payload),
  warn: (scope: string, payload?: unknown) => write("warn", scope, payload),
  error: (scope: string, payload?: unknown) => write("error", scope, payload),
};
