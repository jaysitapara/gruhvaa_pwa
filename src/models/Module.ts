import mongoose, { Schema, type Model } from "mongoose";
import type { ModuleDoc, SchemaDocAny } from "./types";
import { FIELD_TYPES } from "@/types/fields";

const FieldDefinitionSchema = new Schema<SchemaDocAny>(
  {
    key: { type: String, required: true, trim: true, match: /^[a-zA-Z][a-zA-Z0-9_]{0,49}$/ },
    label: { type: String, required: true, trim: true, maxlength: 80 },
    type: { type: String, enum: FIELD_TYPES, default: "text" },
    options: { type: [String], default: undefined },
    unit: { type: String, trim: true, maxlength: 16 },
    group: { type: String, trim: true, maxlength: 40 },
    required: { type: Boolean, default: false },
    filterable: { type: Boolean, default: false },
    showInCard: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { _id: false },
);

export const SourceSchema = new Schema<SchemaDocAny>(
  {
    importId: { type: Schema.Types.ObjectId, ref: "JsonImport" },
    externalId: { type: String },
    file: { type: String },
  },
  { _id: false },
);

const ModuleSchema = new Schema<SchemaDocAny>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
    code: { type: String, required: true, trim: true, uppercase: true },
    /** Prefix used to generate item display codes, e.g. "GS" → GS-01 */
    itemPrefix: { type: String, required: true, trim: true, uppercase: true, maxlength: 8, match: /^[A-Z0-9]{1,8}$/ },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    icon: { type: String, trim: true, default: "LayoutGrid" },
    coverImage: { type: Schema.Types.ObjectId, ref: "Media", default: null },
    isActive: { type: Boolean, default: true, index: true },
    isFeatured: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    fields: { type: [FieldDefinitionSchema], default: [] },
    settings: {
      cardAspect: { type: String, enum: ["square", "portrait", "landscape"], default: "portrait" },
      showCodes: { type: Boolean, default: true },
      allowLikes: { type: Boolean, default: true },
    },
    counts: {
      submodules: { type: Number, default: 0 },
      items: { type: Number, default: 0 },
    },
    source: { type: SourceSchema, default: undefined },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

ModuleSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { deletedAt: null } });
ModuleSchema.index({ code: 1 }, { unique: true });
ModuleSchema.index({ isActive: 1, deletedAt: 1, order: 1 });
ModuleSchema.index({ name: "text", description: "text" });


export const ModuleModel: Model<ModuleDoc> =
  (mongoose.models.Module as Model<ModuleDoc>) || mongoose.model<ModuleDoc>("Module", ModuleSchema);
