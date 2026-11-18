import mongoose, { Schema, type Model } from "mongoose";
import type { ActivityLogDoc, AppSettingsDoc, IdCounterDoc, JsonImportDoc, LikeDoc, RateLimitDoc, PendingRegistrationDoc, SchemaDocAny, SessionDoc } from "./types";

function model<T>(name: string, schema: SchemaDocAny, collection?: string): Model<T> {
  return (mongoose.models[name] as Model<T>) || mongoose.model<T>(name, schema, collection);
}

/* ── Sessions ─────────────────────────────────────────────── */
const SessionSchema = new Schema<SchemaDocAny>(
  {
    tokenHash: { type: String, required: true },
    subject: { type: Schema.Types.ObjectId, required: true, index: true },
    role: { type: String, enum: ["ADMIN", "USER"], required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    userAgent: { type: String, default: "" },
    ip: { type: String, default: "" },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);
SessionSchema.index({ tokenHash: 1 }, { unique: true });
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const SessionModel = model<SessionDoc>("Session", SessionSchema);

/* ── Likes ────────────────────────────────────────────────── */
const LikeSchema = new Schema<SchemaDocAny>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    item: { type: Schema.Types.ObjectId, ref: "Item", required: true },
    module: { type: Schema.Types.ObjectId, ref: "Module", required: true },
    submodule: { type: Schema.Types.ObjectId, ref: "Submodule", required: true },
  },
  { timestamps: true },
);
LikeSchema.index({ user: 1, item: 1 }, { unique: true });
LikeSchema.index({ user: 1, module: 1, createdAt: -1 });
LikeSchema.index({ item: 1 });
export const LikeModel = model<LikeDoc>("Like", LikeSchema);

/* ── ID counters ──────────────────────────────────────────── */
const IdCounterSchema = new Schema<SchemaDocAny>(
  {
    key: { type: String, required: true },
    label: { type: String, default: "" },
    scope: { type: String, enum: ["module", "submodule", "item"], required: true },
    module: { type: Schema.Types.ObjectId, ref: "Module", default: null },
    prefix: { type: String, required: true, uppercase: true, trim: true, match: /^[A-Z0-9]{1,8}$/ },
    start: { type: Number, default: 1, min: 0 },
    /** The next sequence number that will be issued. */
    next: { type: Number, default: 1, min: 0 },
    padding: { type: Number, default: 2, min: 1, max: 8 },
    /** Tokens: {PREFIX} and {SEQ}. */
    format: { type: String, default: "{PREFIX}-{SEQ}", maxlength: 40 },
  },
  { timestamps: true, collection: "id_counters" },
);
IdCounterSchema.index({ key: 1 }, { unique: true });
export const IdCounterModel = model<IdCounterDoc>("IdCounter", IdCounterSchema, "id_counters");

/* ── JSON import history ──────────────────────────────────── */
const JsonImportSchema = new Schema<SchemaDocAny>(
  {
    files: [{ name: String, checksum: String, format: String, bytes: Number }],
    mode: { type: String, enum: ["skip-existing", "update-existing"], default: "skip-existing" },
    status: { type: String, enum: ["completed", "failed", "partial"], required: true },
    stats: { type: Schema.Types.Mixed, default: {} },
    issues: [{ level: String, path: String, message: String }],
    createdBy: { type: Schema.Types.ObjectId, ref: "Admin" },
    durationMs: Number,
  },
  { timestamps: true, collection: "json_imports" },
);
JsonImportSchema.index({ "files.checksum": 1 });
JsonImportSchema.index({ createdAt: -1 });
export const JsonImportModel = model<JsonImportDoc>("JsonImport", JsonImportSchema, "json_imports");

/* ── Activity log ─────────────────────────────────────────── */
const ActivityLogSchema = new Schema<SchemaDocAny>(
  {
    actorKind: { type: String, enum: ["ADMIN", "USER", "SYSTEM"], required: true },
    actor: { type: Schema.Types.ObjectId, default: null },
    actorName: { type: String, default: "" },
    action: { type: String, required: true },
    entity: { type: String, default: "" },
    entityId: { type: Schema.Types.ObjectId, default: null },
    summary: { type: String, default: "" },
    meta: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "activity_logs" },
);
ActivityLogSchema.index({ createdAt: -1 });
ActivityLogSchema.index({ actor: 1, createdAt: -1 });
ActivityLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 365 });
export const ActivityLogModel = model<ActivityLogDoc>("ActivityLog", ActivityLogSchema, "activity_logs");

/* ── App settings (branding etc.) ─────────────────────────── */
const AppSettingsSchema = new Schema<SchemaDocAny>(
  {
    key: { type: String, required: true },
    value: { type: Schema.Types.Mixed, required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
  },
  { timestamps: true, collection: "app_settings", minimize: false },
);
AppSettingsSchema.index({ key: 1 }, { unique: true });
export const AppSettingsModel = model<AppSettingsDoc>("AppSettings", AppSettingsSchema, "app_settings");

/* ── Rate limiting (works across serverless instances) ────── */
const RateLimitSchema = new Schema<SchemaDocAny>(
  {
    key: { type: String, required: true },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { collection: "rate_limits" },
);
RateLimitSchema.index({ key: 1 }, { unique: true });
RateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const RateLimitModel = model<RateLimitDoc>("RateLimit", RateLimitSchema, "rate_limits");

/* ── Pending registrations (new mobile number → registration form) ── */
const PendingRegistrationSchema = new Schema<SchemaDocAny>(
  {
    tokenHash: { type: String, required: true },
    mobile: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { collection: "pending_registrations" },
);
PendingRegistrationSchema.index({ tokenHash: 1 }, { unique: true });
PendingRegistrationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const PendingRegistrationModel = model<PendingRegistrationDoc>("PendingRegistration", PendingRegistrationSchema, "pending_registrations");
