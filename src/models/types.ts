/**
 * Explicit document interfaces for every collection.
 * (Mongoose's automatic InferSchemaType inference causes runaway type expansion in
 * the TypeScript compiler for schemas of this size, so types are declared by hand.)
 */
import type { Types } from "mongoose";
import type { FieldDefinition } from "@/types/fields";
import type { EnquiryStatus, ItemTier, MaterialGuide, MaterialGuideOverride, ShortlistStatus } from "@/lib/validation/schemas";

type Id = Types.ObjectId;
type Timestamps = { createdAt: Date; updatedAt: Date };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SchemaDocAny = any;

export type Source = { importId?: Id | null; externalId?: string; file?: string };

export interface ModuleDoc extends Timestamps {
  _id: Id;
  name: string;
  slug: string;
  code: string;
  itemPrefix: string;
  description: string;
  icon: string;
  coverImage: Id | null;
  isActive: boolean;
  isFeatured: boolean;
  order: number;
  fields: FieldDefinition[];
  settings: { cardAspect: "square" | "portrait" | "landscape"; showCodes: boolean; allowLikes: boolean };
  counts: { submodules: number; items: number };
  source?: Source;
  deletedAt: Date | null;
}

export interface CategoryDoc {
  _id: Id;
  name: string;
  slug: string;
  order: number;
  isActive: boolean;
  materialGuide?: MaterialGuideOverride;
}

export interface SubmoduleDoc extends Timestamps {
  _id: Id;
  module: Id;
  name: string;
  slug: string;
  code: string;
  description: string;
  image: Id | null;
  isActive: boolean;
  order: number;
  categories: Types.DocumentArray<CategoryDoc> & CategoryDoc[];
  itemCount: number;
  materialGuide?: MaterialGuide | null;
  isCommon: boolean;
  isGruhvaaPick: boolean;
  source?: Source;
  deletedAt: Date | null;
}

export interface ItemImage {
  media: Id;
  alt: string;
  isMain: boolean;
  order: number;
}

export interface ItemDoc extends Timestamps {
  _id: Id;
  module: Id;
  submodule: Id;
  category: Id | null;
  name: string;
  slug: string;
  code: string;
  description: string;
  attributes: Record<string, unknown>;
  specifications: { label: string; value: string }[];
  variants: { _id: Id; name: string; sku?: string; attributes?: Record<string, unknown>; image: Id | null }[];
  images: ItemImage[];
  palette: string[];
  tags: string[];
  relatedItems: Id[];
  isActive: boolean;
  isFeatured: boolean;
  isGruhvaaPick: boolean;
  tier: ItemTier | null;
  order: number;
  likeCount: number;
  source?: Source;
  deletedAt: Date | null;
}

export interface MediaDoc extends Timestamps {
  _id: Id;
  provider: "local" | "s3";
  publicId: string;
  url: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
  folder: string;
  originalName: string;
  alt: string;
  module: Id | null;
  usage: { kind: "module" | "submodule" | "item" | "variant" | "branding"; ref: Id; field: string }[];
  uploadedBy: Id | null;
}

export interface UserDoc extends Timestamps {
  _id: Id;
  name: string;
  mobile: string;
  address: string;
  city: string;
  isActive: boolean;
  lastLoginAt: Date | null;
  loginCount: number;
  recentlyViewed: { item: Id; at: Date }[];
}

export interface AdminDoc extends Timestamps {
  _id: Id;
  name: string;
  email: string;
  passwordHash: string;
  isActive: boolean;
  lastLoginAt: Date | null;
  failedLogins: number;
  lockedUntil: Date | null;
  passwordChangedAt: Date | null;
}

export interface SessionDoc extends Timestamps {
  _id: Id;
  tokenHash: string;
  subject: Id;
  role: "ADMIN" | "USER";
  expiresAt: Date;
  revokedAt: Date | null;
  userAgent: string;
  ip: string;
  lastSeenAt: Date;
}

export interface LikeDoc extends Timestamps {
  _id: Id;
  user: Id;
  item: Id;
  module: Id;
  submodule: Id;
  note: string;
  status: ShortlistStatus;
  statusUpdatedAt: Date | null;
  statusUpdatedBy: Id | null;
}

export interface IdCounterDoc extends Timestamps {
  _id: Id;
  key: string;
  label: string;
  scope: "module" | "submodule" | "item";
  module: Id | null;
  prefix: string;
  start: number;
  next: number;
  padding: number;
  format: string;
}

export interface JsonImportDoc extends Timestamps {
  _id: Id;
  files: { name?: string; checksum?: string; format?: string; bytes?: number }[];
  mode: "skip-existing" | "update-existing";
  status: "completed" | "failed" | "partial";
  stats: unknown;
  issues: { level?: string; path?: string; message?: string }[];
  createdBy: Id | null;
  durationMs?: number;
}

export interface ActivityLogDoc {
  _id: Id;
  actorKind: "ADMIN" | "USER" | "SYSTEM";
  actor: Id | null;
  actorName: string;
  action: string;
  entity: string;
  entityId: Id | null;
  summary: string;
  meta?: unknown;
  createdAt: Date;
}

export interface AppSettingsDoc extends Timestamps {
  _id: Id;
  key: string;
  value: unknown;
  updatedBy: Id | null;
}

export interface RateLimitDoc {
  _id: Id;
  key: string;
  count: number;
  expiresAt: Date;
}

export interface PendingRegistrationDoc {
  _id: Id;
  tokenHash: string;
  mobile: string;
  expiresAt: Date;
}

export interface EnquiryDoc extends Timestamps {
  _id: Id;
  user: Id | null;
  name: string;
  mobile: string;
  city: string;
  propertyType: string;
  budgetRange: string;
  preferredTime: string;
  message: string;
  status: EnquiryStatus;
  notes: string;
  handledBy: Id | null;
}

export interface SelectionShareDoc extends Timestamps {
  _id: Id;
  tokenHash: string;
  user: Id;
  expiresAt: Date;
  revokedAt: Date | null;
  revokedBy: Id | null;
  views: number;
  lastViewedAt: Date | null;
}

export interface OtpCodeDoc extends Timestamps {
  _id: Id;
  mobile: string;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
}
