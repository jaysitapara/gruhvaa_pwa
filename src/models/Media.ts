import mongoose, { Schema, type Model } from "mongoose";
import type { MediaDoc, SchemaDocAny } from "./types";

export const MEDIA_USAGE_KINDS = ["module", "submodule", "item", "variant", "branding"] as const;

const UsageSchema = new Schema<SchemaDocAny>(
  {
    kind: { type: String, enum: MEDIA_USAGE_KINDS, required: true },
    ref: { type: Schema.Types.ObjectId, required: true },
    field: { type: String, default: "" },
  },
  { _id: false },
);

const MediaSchema = new Schema<SchemaDocAny>(
  {
    provider: { type: String, enum: ["local", "s3"], required: true },
    publicId: { type: String, required: true },
    url: { type: String, required: true },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    format: { type: String, default: "" },
    bytes: { type: Number, default: 0 },
    folder: { type: String, default: "" },
    originalName: { type: String, default: "" },
    alt: { type: String, trim: true, maxlength: 200, default: "" },
    module: { type: Schema.Types.ObjectId, ref: "Module", default: null },
    usage: { type: [UsageSchema], default: [] },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
  },
  { timestamps: true },
);

MediaSchema.index({ publicId: 1 }, { unique: true });
MediaSchema.index({ module: 1, createdAt: -1 });
MediaSchema.index({ "usage.ref": 1 });


export const MediaModel: Model<MediaDoc> =
  (mongoose.models.Media as Model<MediaDoc>) || mongoose.model<MediaDoc>("Media", MediaSchema);
