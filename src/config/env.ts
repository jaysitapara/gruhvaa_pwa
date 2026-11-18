import "server-only";

/**
 * Centralised, validated access to server environment variables.
 * Values are read lazily so `next build` succeeds without secrets present;
 * missing required values throw only when the integration is actually used.
 */
function read(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}

function required(name: string): string {
  const v = read(name);
  if (!v) throw new Error(`Missing required environment variable: ${name}`);
  return v;
}

export const isProduction = process.env.NODE_ENV === "production";

export const env = {
  get appUrl() {
    return read("NEXT_PUBLIC_APP_URL") ?? "http://localhost:3000";
  },
  get mongoUri() {
    return required("MONGODB_URI");
  },
  get mongoDb() {
    return read("MONGODB_DB") ?? "gruhvaa";
  },
  get userSessionDays() {
    return 30; // user sessions last 30 days
  },
  get adminSessionHours() {
    return 12; // admin sessions last 12 hours
  },
  read,
  required,
};
