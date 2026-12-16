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
  /* ── Image storage: local disk (dev / persistent servers) or S3-compatible (Cloudflare R2) ── */
  get storageDriver(): "local" | "s3" {
    return read("STORAGE_DRIVER") === "s3" ? "s3" : "local";
  },
  get s3() {
    return {
      endpoint: required("S3_ENDPOINT"),
      region: read("S3_REGION") ?? "auto",
      bucket: required("S3_BUCKET"),
      accessKeyId: required("S3_ACCESS_KEY_ID"),
      secretAccessKey: required("S3_SECRET_ACCESS_KEY"),
      publicUrl: required("S3_PUBLIC_URL").replace(/\/+$/, ""),
    };
  },
  read,
  required,
};
