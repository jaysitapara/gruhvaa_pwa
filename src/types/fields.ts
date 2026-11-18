/**
 * Module-specific dynamic field definitions.
 * Each module declares the attributes its items carry, so Material Library,
 * Furniture, Lighting, etc. can each have their own detail layout and filters
 * without code changes.
 */
export const FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "select",
  "multiselect",
  "color",
  "tags",
  "url",
  "boolean",
  "dimensions",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export type FieldDefinition = {
  key: string;
  label: string;
  type: FieldType;
  options?: string[];
  unit?: string;
  group?: string;
  required?: boolean;
  filterable?: boolean;
  showInCard?: boolean;
  order?: number;
};

export type AttributeValue = string | number | boolean | string[] | null;
export type Attributes = Record<string, AttributeValue>;

/** Starter templates offered when creating a module (admin can edit freely). */
export const FIELD_TEMPLATES: Record<string, { label: string; fields: FieldDefinition[] }> = {
  material: {
    label: "Material / Product",
    fields: [
      { key: "brand", label: "Brand", type: "text", filterable: true, showInCard: true, group: "Overview" },
      { key: "productCode", label: "Product Code", type: "text", group: "Overview" },
      { key: "materialType", label: "Material Type", type: "text", filterable: true, group: "Overview" },
      { key: "colour", label: "Colour", type: "text", filterable: true, group: "Appearance" },
      { key: "finish", label: "Finish", type: "text", filterable: true, showInCard: true, group: "Appearance" },
      { key: "thickness", label: "Thickness", type: "text", unit: "mm", filterable: true, group: "Size" },
      { key: "dimensions", label: "Dimensions", type: "dimensions", group: "Size" },
      { key: "applications", label: "Applications", type: "tags", group: "Usage" },
    ],
  },
  combination: {
    label: "Material Combination",
    fields: [
      { key: "palette", label: "Colour Palette", type: "multiselect", group: "Appearance" },
      { key: "style", label: "Style", type: "text", filterable: true, showInCard: true, group: "Overview" },
      { key: "designNotes", label: "Design Notes", type: "textarea", group: "Notes" },
    ],
  },
  furniture: {
    label: "Furniture",
    fields: [
      { key: "brand", label: "Brand", type: "text", filterable: true, group: "Overview" },
      { key: "style", label: "Style", type: "text", filterable: true, showInCard: true, group: "Overview" },
      { key: "material", label: "Material", type: "text", filterable: true, group: "Build" },
      { key: "finish", label: "Finish", type: "text", filterable: true, group: "Build" },
      { key: "dimensions", label: "Dimensions", type: "dimensions", group: "Size" },
      { key: "seating", label: "Seating Capacity", type: "number", group: "Size" },
    ],
  },
  lighting: {
    label: "Lighting",
    fields: [
      { key: "brand", label: "Brand", type: "text", filterable: true, group: "Overview" },
      { key: "wattage", label: "Wattage", type: "number", unit: "W", group: "Technical" },
      { key: "colourTemperature", label: "Colour Temperature", type: "select", options: ["2700K", "3000K", "4000K", "5000K", "6500K"], filterable: true, showInCard: true, group: "Technical" },
      { key: "finish", label: "Finish", type: "text", filterable: true, group: "Appearance" },
      { key: "dimensions", label: "Dimensions", type: "dimensions", group: "Size" },
    ],
  },
  design: {
    label: "Design Reference / Album",
    fields: [
      { key: "style", label: "Style", type: "text", filterable: true, showInCard: true, group: "Overview" },
      { key: "space", label: "Space", type: "text", filterable: true, group: "Overview" },
      { key: "designNotes", label: "Design Notes", type: "textarea", group: "Notes" },
    ],
  },
  blank: { label: "Blank (define your own)", fields: [] },
};
