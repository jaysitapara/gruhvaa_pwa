# Gruhvaa JSON Import — Schema Reference

Admin → **JSON Import** (or `npm run import:json`) accepts three formats. Every import is **previewed first**, validated record by record, and matched against existing data so re-importing the same file never creates duplicates.

## Hierarchy

```
Module (library)          e.g. Material Library            → code MOD-01, item prefix e.g. MAT
 └─ Submodule (album)     e.g. Plywood & Board Materials   → code MATA-01
     └─ Category          e.g. BWR Grade Plywood           (stored inside the submodule)
         └─ Item          e.g. Century BWR 18mm            → code MAT-01
```

## 1. Existing library export (`*-library.json`)

```json
{
  "project": "GRUHVAA",
  "library": "Material Library",
  "slug": "material-library",
  "description": "All Building & Interior Materials",
  "total_albums": 19,
  "total_subcategories": 282,
  "albums": [
    { "id": 1, "slug": "plywood-and-board-materials", "name": "Plywood & Board Materials",
      "subcategories": ["Commercial Plywood", "MR Grade Plywood"] }
  ]
}
```

| Source | Becomes | Matched by |
|---|---|---|
| `library` / `slug` | Module | `slug` |
| `albums[]` | Submodule | album `id` (stored as `source.externalId`), then `slug` |
| `subcategories[]` | Categories | slug of the name, within the submodule |

`total_*` values are cross-checked and mismatches are reported, never "fixed". No items are created from this format, because the files contain none.

## 2. Manifest (`index.json`)

Informational only. It is used to report library files listed in the manifest but not included in the upload.

## 3. Full format — `gruhvaa-import/v1`

Use this for new modules and for items.

```json
{
  "$schema": "gruhvaa-import/v1",
  "modules": [
    {
      "slug": "material-combinations",
      "name": "Material Combinations",
      "description": "Curated material pairings",
      "itemPrefix": "MC",
      "icon": "Palette",
      "fields": [
        { "key": "style", "label": "Style", "type": "text", "filterable": true, "showInCard": true },
        { "key": "designNotes", "label": "Design Notes", "type": "textarea" }
      ],
      "submodules": [
        {
          "externalId": "kitchen-01",
          "name": "Kitchen Combinations",
          "categories": ["Warm Neutrals", "Dark & Moody"],
          "items": [
            {
              "externalId": "mc-0001",
              "code": "MC-01",
              "name": "Walnut & Sage",
              "category": "Warm Neutrals",
              "description": "…",
              "attributes": { "style": "Contemporary", "designNotes": "…" },
              "specifications": [{ "label": "Laminate", "value": "Walnut 1mm" }],
              "palette": ["#5b4636", "#9aa58f"],
              "tags": ["kitchen", "warm"],
              "images": [
                { "url": "https://example.com/photos/walnut.jpg", "alt": "Walnut and sage kitchen", "isMain": true }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

### Field types

`text`, `textarea`, `number`, `select`, `multiselect`, `color`, `tags`, `url`, `boolean`, `dimensions`.

### Item matching (in order)

1. `code`, which must belong to the same module. If it belongs to another module, the item is reported as a conflict and skipped.
2. `externalId` within the submodule.
3. Slug of `slug` or `name` within the submodule.

### Images

- **Existing Media Library images** (`publicId` or an `/uploads/...` URL) are linked directly.
- **Remote http(s) URLs** are downloaded, validated (JPG, PNG, WebP, AVIF or GIF, max 15 MB) and stored locally under `uploads/gruhvaa/modules/<module>/items/`. Failed downloads are reported as warnings.

## Modes

| Mode | Behaviour |
|---|---|
| **Add new only** (default) | Creates missing records and adds new categories. Existing records are never modified. |
| **Add & update** | Also overwrites fields that are *present and non-empty* in the file. Fields missing from the file are never blanked. |

## Codes and identifiers

- Provided item codes are preserved when they are free.
- Otherwise codes are generated from the module's counter (Admin → ID & Prefixes).
- Existing codes are never changed.
- Relationships always use MongoDB ObjectIds, never display codes.
- Every created record keeps `source.importId`, `source.file` and `source.externalId` for traceability.
