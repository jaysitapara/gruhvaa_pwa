import mongoose, { Schema, type Model } from "mongoose";
import type { ActivityLogDoc, AppSettingsDoc, EnquiryDoc, IdCounterDoc, JsonImportDoc, LikeDoc, OtpCodeDoc, RateLimitDoc, PendingRegistrationDoc, SchemaDocAny, SelectionShareDoc, SessionDoc } from "./types";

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
    /** Client's own note on this shortlisted item. */
    note: { type: String, trim: true, maxlength: 500, default: "" },
    /** Studio-side progress, set from Admin → Clients. */
    status: { type: String, enum: ["shortlisted", "discussed", "approved"], default: "shortlisted" },
    statusUpdatedAt: { type: Date, default: null },
    statusUpdatedBy: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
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

/* ── Consultation enquiries ───────────────────────────────── */
const EnquirySchema = new Schema<SchemaDocAny>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", default: null },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    mobile: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, maxlength: 80, default: "" },
    propertyType: { type: String, trim: true, default: "" },
    budgetRange: { type: String, trim: true, default: "" },
    preferredTime: { type: String, trim: true, default: "" },
    message: { type: String, trim: true, maxlength: 1000, default: "" },
    status: { type: String, enum: ["new", "contacted", "converted"], default: "new" },
    notes: { type: String, trim: true, maxlength: 2000, default: "" },
    handledBy: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
  },
  { timestamps: true, collection: "enquiries" },
);
EnquirySchema.index({ status: 1, createdAt: -1 });
EnquirySchema.index({ user: 1, createdAt: -1 });
export const EnquiryModel = model<EnquiryDoc>("Enquiry", EnquirySchema, "enquiries");

/* ── Public share links for a client's selection PDF ──────── */
const SelectionShareSchema = new Schema<SchemaDocAny>(
  {
    tokenHash: { type: String, required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    revokedBy: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
    views: { type: Number, default: 0 },
    lastViewedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "selection_shares" },
);
SelectionShareSchema.index({ tokenHash: 1 }, { unique: true });
SelectionShareSchema.index({ user: 1, createdAt: -1 });
SelectionShareSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const SelectionShareModel = model<SelectionShareDoc>("SelectionShare", SelectionShareSchema, "selection_shares");

/* ── One-time login codes ─────────────────────────────────── */
const OtpCodeSchema = new Schema<SchemaDocAny>(
  {
    mobile: { type: String, required: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, collection: "otp_codes" },
);
OtpCodeSchema.index({ mobile: 1 }, { unique: true });
OtpCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const OtpCodeModel = model<OtpCodeDoc>("OtpCode", OtpCodeSchema, "otp_codes");
