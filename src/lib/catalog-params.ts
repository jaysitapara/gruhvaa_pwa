/** Parses gallery search params (shared by the page and the /api/items endpoint). */
export type GalleryParams = { q?: string; sort?: string; page?: number; category?: string; filters: Record<string, string[]> };

export function parseGalleryParams(sp: URLSearchParams | Record<string, string | string[] | undefined>): GalleryParams {
  const get = (k: string): string | undefined => {
    if (sp instanceof URLSearchParams) return sp.get(k) ?? undefined;
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const entries: [string, string][] =
    sp instanceof URLSearchParams ? [...sp.entries()] : Object.entries(sp).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x] as [string, string]) : v !== undefined ? [[k, v] as [string, string]] : []));
  const filters: Record<string, string[]> = {};
  for (const [k, v] of entries) {
    if (!k.startsWith("f_")) continue;
    const key = k.slice(2);
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,49}$/.test(key)) continue;
    const vals = v.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20);
    if (vals.length) filters[key] = [...(filters[key] ?? []), ...vals];
  }
  const page = Number(get("page"));
  return {
    q: get("q")?.trim().slice(0, 80) || undefined,
    sort: get("sort") || undefined,
    page: Number.isFinite(page) && page > 0 ? Math.floor(page) : 1,
    category: get("category") || undefined,
    filters,
  };
}
