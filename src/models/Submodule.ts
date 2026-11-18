import mongoose, { Schema, type Model } from "mongoose";
import type { SchemaDocAny, SubmoduleDoc } from "./types";
import { SourceSchema } from "./Module";

/** Categories (a.k.a. "subcategories" in source JSON) live inside their submodule. */
const CategorySchema = new Schema<SchemaDocAny>(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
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
    source: { type: SourceSchema, default: undefined },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

SubmoduleSchema.index({ module: 1, slug: 1 }, { unique: true, partialFilterExpression: { deletedAt: null } });
SubmoduleSchema.index({ code: 1 }, { unique: true });
SubmoduleSchema.index({ module: 1, deletedAt: 1, isActive: 1, order: 1 });
SubmoduleSchema.index({ module: 1, "source.externalId": 1 });
SubmoduleSchema.index({ name: "text", description: "text", "categories.name": "text" });


export const SubmoduleModel: Model<SubmoduleDoc> =
  (mongoose.models.Submodule as Model<SubmoduleDoc>) || mongoose.model<SubmoduleDoc>("Submodule", SubmoduleSchema);
