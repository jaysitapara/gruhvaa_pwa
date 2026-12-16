import type { FieldDefinition, Attributes } from "./fields";
import type { MediaLike } from "@/lib/media/url";
import type { ItemTier, MaterialGuide, ShortlistStatus } from "@/lib/validation/schemas";

export type MaterialGuideDTO = MaterialGuide;

export type ModuleCardDTO = {
  _id: string;
  name: string;
  slug: string;
  code: string;
  description: string;
  icon: string;
  cover: MediaLike | null;
  submoduleCount: number;
  itemCount: number;
  isFeatured: boolean;
};

export type CategoryDTO = { _id: string; name: string; slug: string; itemCount?: number; image?: MediaLike | null; materialGuide?: MaterialGuide | null };

export type SubmoduleCardDTO = {
  _id: string;
  name: string;
  slug: string;
  code: string;
  description: string;
  image: MediaLike | null;
  itemCount: number;
  categoryCount: number;
  module: { slug: string; name: string };
  shortTag: string;
  isCommon: boolean;
  isGruhvaaPick: boolean;
};

export type ItemCardDTO = {
  _id: string;
  name: string;
  code: string;
  image: MediaLike | null;
  imageCount: number;
  badges: string[];
  module: { slug: string; name: string; code: string };
  submodule: { slug: string; name: string };
  liked: boolean;
  aspect: "square" | "portrait" | "landscape";
  showCode: boolean;
  tier: ItemTier | null;
  isGruhvaaPick: boolean;
};

export type ShortlistEntryDTO = ItemCardDTO & { likeId: string; note: string; status: ShortlistStatus; shortTag: string };

export type ItemDetailDTO = {
  _id: string;
  name: string;
  code: string;
  description: string;
  attributes: Attributes;
  fields: FieldDefinition[];
  specifications: { label: string; value: string }[];
  variants: { _id: string; name: string; sku: string; image: MediaLike | null }[];
  images: (MediaLike & { alt: string })[];
  palette: string[];
  tags: string[];
  module: { _id: string; slug: string; name: string; code: string; allowLikes: boolean; showCodes: boolean };
  submodule: { _id: string; slug: string; name: string };
  category: { _id: string; name: string; slug: string } | null;
  related: ItemCardDTO[];
  liked: boolean;
  createdAt: string;
  tier: ItemTier | null;
  isGruhvaaPick: boolean;
  materialGuide: MaterialGuide | null;
};

export type FacetDTO = { key: string; label: string; values: { value: string; count: number }[] };

export type Paginated<T> = { items: T[]; total: number; page: number; pages: number; pageSize: number };
