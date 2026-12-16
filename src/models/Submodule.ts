import mongoose, { Schema, type Model } from "mongoose";
import type { SchemaDocAny, SubmoduleDoc } from "./types";
import { SourceSchema } from "./Module";

const ServiceLifeSchema = new Schema<SchemaDocAny>(
  {
    display: { type: String, trim: true, maxlength: 40, default: "" },
    note: { type: String, trim: true, maxlength: 300, default: "" },
  },
  { _id: false },
);

/** Material guidance for an item type. Stored once per submodule. */
export const MaterialGuideSchema = new Schema<SchemaDocAny>(
  {
    recommendedMaterials: { type: [String], default: [] },
    alternatives: { type: [String], default: [] },
    bestFor: { type: String, trim: true, maxlength: 300, default: "" },
    serviceLife: { type: ServiceLifeSchema, default: () => ({}) },
    selectionNotes: { type: [String], default: [] },
    shortTag: { type: String, trim: true, maxlength: 60, default: "" },
  },
  { _id: false },
);

/** Variety-level override: only keys that differ from the submodule's guide are set. */
const MaterialGuideOverrideSchema = new Schema<SchemaDocAny>(
  {
    recommendedMaterials: { type: [String], default: undefined },
    alternatives: { type: [String], default: undefined },
    bestFor: { type: String, trim: true, maxlength: 300 },
    serviceLife: { type: ServiceLifeSchema, default: undefined },
    selectionNotes: { type: [String], default: undefined },
    shortTag: { type: String, trim: true, maxlength: 60 },
  },
  { _id: false },
);

/** Categories (a.k.a. "subcategories" in source JSON) live inside their submodule. */
const CategorySchema = new Schema<SchemaDocAny>(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    materialGuide: { type: MaterialGuideOverrideSchema, default: undefined },
  },
  { _id: true },
);

const SubmoduleSchema = new Schema<SchemaDocAny>(
  {
    module: { type: Schema.Types.ObjectId, ref: "Module", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
    code: { type: String, required: true, trim: true, uppercase: true },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    image: { type: Schema.Types.ObjectId, ref: "Media", default: null },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    categories: { type: [CategorySchema], default: [] },
    itemCount: { type: Number, default: 0 },
    materialGuide: { type: MaterialGuideSchema, default: undefined },
    /** Shown to clients by default. Non-common types appear only under "Show all items". */
    isCommon: { type: Boolean, default: false },
    isGruhvaaPick: { type: Boolean, default: false },
    source: { type: SourceSchema, default: undefined },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

SubmoduleSchema.index({ module: 1, slug: 1 }, { unique: true, partialFilterExpression: { deletedAt: null } });
SubmoduleSchema.index({ code: 1 }, { unique: true });
SubmoduleSchema.index({ module: 1, deletedAt: 1, isActive: 1, order: 1 });
SubmoduleSchema.index({ module: 1, "source.externalId": 1 });
SubmoduleSchema.index({ isGruhvaaPick: 1, deletedAt: 1, isActive: 1 });
SubmoduleSchema.index({ name: "text", description: "text", "categories.name": "text" });


export const SubmoduleModel: Model<SubmoduleDoc> =
  (mongoose.models.Submodule as Model<SubmoduleDoc>) || mongoose.model<SubmoduleDoc>("Submodule", SubmoduleSchema);
