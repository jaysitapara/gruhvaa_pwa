import mongoose, { Schema, type Model } from "mongoose";
import type { ItemDoc, SchemaDocAny } from "./types";
import { SourceSchema } from "./Module";

const ItemImageSchema = new Schema<SchemaDocAny>(
  {
    media: { type: Schema.Types.ObjectId, ref: "Media", required: true },
    alt: { type: String, trim: true, maxlength: 200, default: "" },
    isMain: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { _id: false },
);

const SpecSchema = new Schema<SchemaDocAny>(
  {
    label: { type: String, required: true, trim: true, maxlength: 80 },
    value: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { _id: false },
);

const VariantSchema = new Schema<SchemaDocAny>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    sku: { type: String, trim: true, maxlength: 60 },
    attributes: { type: Schema.Types.Mixed, default: {} },
    image: { type: Schema.Types.ObjectId, ref: "Media", default: null },
  },
  { _id: true },
);

const ItemSchema = new Schema<SchemaDocAny>(
  {
    module: { type: Schema.Types.ObjectId, ref: "Module", required: true },
    submodule: { type: Schema.Types.ObjectId, ref: "Submodule", required: true },
    category: { type: Schema.Types.ObjectId, default: null },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 200 },
    code: { type: String, required: true, trim: true, uppercase: true },
    description: { type: String, trim: true, maxlength: 5000, default: "" },
    attributes: { type: Schema.Types.Mixed, default: {} },
    specifications: { type: [SpecSchema], default: [] },
    variants: { type: [VariantSchema], default: [] },
    images: { type: [ItemImageSchema], default: [] },
    palette: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    relatedItems: [{ type: Schema.Types.ObjectId, ref: "Item" }],
    isActive: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    isGruhvaaPick: { type: Boolean, default: false },
    tier: { type: String, enum: ["basic", "standard", "premium"], default: null },
    order: { type: Number, default: 0 },
    likeCount: { type: Number, default: 0 },
    source: { type: SourceSchema, default: undefined },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, minimize: false },
);

ItemSchema.index({ code: 1 }, { unique: true });
ItemSchema.index({ submodule: 1, slug: 1 }, { unique: true, partialFilterExpression: { deletedAt: null } });
ItemSchema.index({ module: 1, submodule: 1, deletedAt: 1, isActive: 1, order: 1 });
ItemSchema.index({ submodule: 1, category: 1, deletedAt: 1 });
ItemSchema.index({ createdAt: -1 });
ItemSchema.index({ isGruhvaaPick: 1, deletedAt: 1, isActive: 1 });
ItemSchema.index({ "images.media": 1 });
ItemSchema.index({ module: 1, "source.externalId": 1 });
ItemSchema.index(
  { name: "text", code: "text", description: "text", tags: "text" },
  { weights: { code: 10, name: 6, tags: 3, description: 1 }, name: "item_text" },
);


export const ItemModel: Model<ItemDoc> =
  (mongoose.models.Item as Model<ItemDoc>) || mongoose.model<ItemDoc>("Item", ItemSchema);
