import mongoose, { Schema, type Model } from "mongoose";
import type { SchemaDocAny, UserDoc } from "./types";

const RecentSchema = new Schema<SchemaDocAny>(
  {
    item: { type: Schema.Types.ObjectId, ref: "Item", required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const UserSchema = new Schema<SchemaDocAny>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    /** E.164 without "+", e.g. 919876543210 */
    mobile: { type: String, required: true, trim: true, match: /^\d{8,15}$/ },
    address: { type: String, trim: true, maxlength: 500, default: "" },
    city: { type: String, trim: true, maxlength: 80, default: "" },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
    loginCount: { type: Number, default: 0 },
    recentlyViewed: { type: [RecentSchema], default: [] },
  },
  { timestamps: true },
);

UserSchema.index({ mobile: 1 }, { unique: true });
UserSchema.index({ createdAt: -1 });
UserSchema.index({ name: "text", mobile: "text" });


export const UserModel: Model<UserDoc> =
  (mongoose.models.User as Model<UserDoc>) || mongoose.model<UserDoc>("User", UserSchema);
