import "server-only";
import path from "node:path";
import { promises as fs } from "node:fs";
import { Document, Font, Image, Page, StyleSheet, Text, View, Svg, Path, Circle, renderToBuffer } from "@react-pdf/renderer";
import type { Branding } from "@/lib/validation/schemas";
import { resolveUploadPath } from "@/lib/storage";
import { logger } from "@/lib/logger";

/* ── Fonts (bundled; no runtime network dependency) ──────── */
const FONT_DIR = path.join(process.cwd(), "src", "lib", "pdf", "fonts");
let fontsRegistered = false;
function registerFonts() {
  if (fontsRegistered) return;
  Font.register({ family: "Marcellus", src: path.join(FONT_DIR, "Marcellus-Regular.ttf") });
  Font.register({
    family: "Jost",
    fonts: [
      { src: path.join(FONT_DIR, "Jost-Regular.ttf"), fontWeight: 400 },
      { src: path.join(FONT_DIR, "Jost-Medium.ttf"), fontWeight: 500 },
    ],
  });
  Font.registerHyphenationCallback((w) => [w]);
  fontsRegistered = true;
}

export type ReportItem = {
  code: string;
  name: string;
  image?: { provider: string; url: string } | null;
  details: { label: string; value: string }[];
  tier?: string | null;
  /** Material summary, e.g. "MR ply + laminate · 8–18 yrs". */
  material?: string;
  note?: string;
  status?: string;
};
export type ReportGroup = { title: string; sections: { title: string; items: ReportItem[] }[] };
export type ReportInput = {
  branding: Branding;
  title: string;
  subtitle?: string;
  meta: { label: string; value: string }[];
  groups: ReportGroup[];
  note?: string;
  /** Full-page branded cover (client selection PDFs). */
  cover?: { clientName: string; date: string; lines: string[]; logo?: { provider: string; url: string } | null };
  /** Closing page with the studio's contact details. */
  contact?: boolean;
};

/** react-pdf supports JPG/PNG only; other formats show a "No image" placeholder. */
async function resolveImage(img: ReportItem["image"]): Promise<string | Buffer | null> {
  if (!img?.url || !/\.(jpe?g|png)(\?|$)/i.test(img.url)) return null;
  try {
    if (img.url.startsWith("/uploads/")) return await fs.readFile(resolveUploadPath(img.url.slice("/uploads/".length)));
    if (/^https:\/\//.test(img.url)) {
      const res = await fetch(img.url, { signal: AbortSignal.timeout(10_000) });
      if (res.ok) return Buffer.from(await res.arrayBuffer());
    }
  } catch (err) {
    logger.warn("pdf:image", err);
  }
  return null;
}

const TIER_LABEL: Record<string, string> = { basic: "Basic", standard: "Standard", premium: "Premium" };

export async function renderReport(input: ReportInput): Promise<Buffer> {
  registerFonts();
  const c = input.branding.colors;
  const s = StyleSheet.create({
    page: { backgroundColor: c.surface, color: c.text, fontFamily: "Jost", fontSize: 9.5, paddingTop: 92, paddingBottom: 56, paddingHorizontal: 40 },
    header: { position: "absolute", top: 0, left: 0, right: 0, height: 64, backgroundColor: c.primaryDeep, paddingHorizontal: 40, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    brand: { flexDirection: "row", alignItems: "center", gap: 8 },
    brandName: { fontFamily: "Marcellus", fontSize: 18, color: c.background, letterSpacing: 0.6 },
    brandTag: { fontSize: 7.5, color: c.onPrimaryMuted, letterSpacing: 0.8, marginTop: 2 },
    headerRight: { fontSize: 8, color: c.onPrimaryMuted },
    title: { fontFamily: "Marcellus", fontSize: 26, marginBottom: 4 },
    subtitle: { fontSize: 10.5, color: c.textMuted, marginBottom: 14 },
    metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 18, paddingVertical: 10, borderTopWidth: 0.6, borderBottomWidth: 0.6, borderColor: c.muted, marginBottom: 18 },
    metaLabel: { fontSize: 7, color: c.textMuted, textTransform: "uppercase", letterSpacing: 1 },
    metaValue: { fontSize: 10, marginTop: 2 },
    groupTitle: { fontFamily: "Marcellus", fontSize: 17, marginTop: 10, marginBottom: 6, paddingBottom: 5, borderBottomWidth: 1, borderColor: c.accent },
    sectionTitle: { fontSize: 8, fontWeight: 500, color: c.textMuted, textTransform: "uppercase", letterSpacing: 1.2, marginTop: 10, marginBottom: 6 },
    grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -5 },
    card: { width: "33.333%", paddingHorizontal: 5, marginBottom: 12 },
    cardInner: { borderWidth: 0.6, borderColor: c.muted, borderRadius: 4, backgroundColor: "#ffffff" },
    img: { width: "100%", height: 120, objectFit: "cover", borderTopLeftRadius: 4, borderTopRightRadius: 4 },
    noImg: { width: "100%", height: 120, backgroundColor: c.muted, alignItems: "center", justifyContent: "center", borderTopLeftRadius: 4, borderTopRightRadius: 4 },
    cardBody: { padding: 7 },
    code: { fontSize: 7, color: c.accentInk, letterSpacing: 1, fontWeight: 500 },
    name: { fontSize: 9.5, marginTop: 2 },
    detail: { fontSize: 7.5, color: c.textMuted, marginTop: 2 },
    note: { marginTop: 18, fontSize: 8, color: c.textMuted },
    tier: { fontSize: 6.5, color: c.accentInk, borderWidth: 0.6, borderColor: c.accent, borderRadius: 6, paddingHorizontal: 4, paddingVertical: 1, alignSelf: "flex-start", marginTop: 3, letterSpacing: 0.6, textTransform: "uppercase" },
    material: { fontSize: 7.5, color: c.text, marginTop: 3 },
    itemNote: { fontSize: 7.5, color: c.textMuted, marginTop: 3, fontStyle: "normal" },
    coverPage: { backgroundColor: c.primaryDeep, color: c.background, fontFamily: "Jost", padding: 56, justifyContent: "space-between" },
    coverBrand: { fontFamily: "Marcellus", fontSize: 30, color: c.background, letterSpacing: 1 },
    coverTag: { fontSize: 10, color: c.onPrimaryMuted, marginTop: 6 },
    coverTitle: { fontFamily: "Marcellus", fontSize: 40, color: c.background, lineHeight: 1.15 },
    coverRule: { width: 48, height: 2, backgroundColor: c.accent, marginVertical: 18 },
    coverClient: { fontSize: 14, color: c.background },
    coverLine: { fontSize: 10, color: c.onPrimaryMuted, marginTop: 4 },
    contactTitle: { fontFamily: "Marcellus", fontSize: 26, marginBottom: 8 },
    contactRow: { flexDirection: "row", paddingVertical: 8, borderBottomWidth: 0.6, borderColor: c.muted },
    contactLabel: { width: 110, fontSize: 8, color: c.textMuted, textTransform: "uppercase", letterSpacing: 1 },
    contactValue: { fontSize: 11 },
    footer: { position: "absolute", bottom: 22, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: c.textMuted, borderTopWidth: 0.6, borderColor: c.muted, paddingTop: 8 },
  });

  const groups = await Promise.all(
    input.groups.map(async (g) => ({
      ...g,
      sections: await Promise.all(g.sections.map(async (sec) => ({ ...sec, items: await Promise.all(sec.items.map(async (it) => ({ ...it, src: await resolveImage(it.image) }))) }))),
    })),
  );
  const f = input.branding.footer;
  const coverLogo = input.cover?.logo ? await resolveImage(input.cover.logo) : null;
  const lockup = input.contact ? await fs.readFile(path.join(process.cwd(), "public", "brand", "gruhvaa-logo-900.png")).catch(() => null) : null;
  const contactRows = [
    { label: "Phone", value: f.phone },
    { label: "WhatsApp", value: f.whatsapp ? `+${f.whatsapp.replace(/^\+/, "")}` : "" },
    { label: "Email", value: f.email },
    { label: "Website", value: f.website },
    { label: "Instagram", value: f.instagram },
    { label: "Studios", value: f.cities },
  ].filter((r) => r.value);

  const doc = (
    <Document title={input.title} author={input.branding.appName} creator={input.branding.appName}>
      {input.cover && (
        <Page size="A4" style={s.coverPage}>
          <View>
            {coverLogo ? (
              // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt
              <Image src={coverLogo} style={{ height: 56, width: 140, objectFit: "contain", objectPositionX: 0 }} />
            ) : (
              <Svg width={34} height={51} viewBox="12 12 76 114">
                <Path d="M80 64 V50 A30 30 0 0 0 20 50 V122 H80 V84 H58" stroke={c.background} strokeWidth={8.5} fill="none" />
                <Circle cx={50} cy={104} r={6.4} fill={c.accent} />
              </Svg>
            )}
            <Text style={[s.coverBrand, { marginTop: 18 }]}>{input.branding.brandName}</Text>
            <Text style={s.coverTag}>{input.branding.tagline}</Text>
          </View>
          <View>
            <Text style={s.coverTitle}>{input.title}</Text>
            <View style={s.coverRule} />
            <Text style={s.coverClient}>Prepared for {input.cover.clientName}</Text>
            <Text style={s.coverLine}>{input.cover.date}</Text>
            {input.cover.lines.map((l) => (
              <Text key={l} style={s.coverLine}>
                {l}
              </Text>
            ))}
          </View>
          <Text style={{ fontSize: 8.5, color: c.onPrimaryMuted }}>{[f.cities, f.phone, f.email].filter(Boolean).join("  ·  ")}</Text>
        </Page>
      )}
      <Page size="A4" style={s.page}>
        <View style={s.header} fixed>
          <View style={s.brand}>
            <Svg width={14} height={21} viewBox="12 12 76 114">
              <Path d="M80 64 V50 A30 30 0 0 0 20 50 V122 H80 V84 H58" stroke={c.background} strokeWidth={8.5} fill="none" />
              <Circle cx={50} cy={104} r={6.4} fill={c.accent} />
            </Svg>
            <View>
              <Text style={s.brandName}>{input.branding.brandName}</Text>
              <Text style={s.brandTag}>{input.branding.tagline}</Text>
            </View>
          </View>
          <Text style={s.headerRight}>{input.title}</Text>
        </View>

        <Text style={s.title}>{input.title}</Text>
        {input.subtitle && <Text style={s.subtitle}>{input.subtitle}</Text>}
        <View style={s.metaRow}>
          {input.meta.map((m) => (
            <View key={m.label}>
              <Text style={s.metaLabel}>{m.label}</Text>
              <Text style={s.metaValue}>{m.value}</Text>
            </View>
          ))}
        </View>

        {groups.map((g) => (
          <View key={g.title}>
            <Text style={s.groupTitle} minPresenceAhead={160}>
              {g.title}
            </Text>
            {g.sections.map((sec) => (
              <View key={sec.title}>
                <Text style={s.sectionTitle} minPresenceAhead={160}>
                  {sec.title}
                </Text>
                <View style={s.grid}>
                  {sec.items.map((it) => (
                    <View key={it.code} style={s.card} wrap={false}>
                      <View style={s.cardInner}>
                        {it.src ? (
                          // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt
                          <Image style={s.img} src={it.src} />
                        ) : (
                          <View style={s.noImg}>
                            <Text style={{ fontSize: 7, color: c.textMuted }}>No image</Text>
                          </View>
                        )}
                        <View style={s.cardBody}>
                          <Text style={s.code}>{it.code}</Text>
                          <Text style={s.name}>{it.name}</Text>
                          {it.tier && TIER_LABEL[it.tier] && <Text style={s.tier}>{TIER_LABEL[it.tier]}</Text>}
                          {it.material && <Text style={s.material}>{it.material}</Text>}
                          {it.details.slice(0, 3).map((d) => (
                            <Text key={d.label} style={s.detail}>
                              {d.label}: {d.value}
                            </Text>
                          ))}
                          {it.status && it.status !== "shortlisted" && <Text style={s.detail}>Status: {it.status[0].toUpperCase() + it.status.slice(1)}</Text>}
                          {it.note && <Text style={s.itemNote}>“{it.note}”</Text>}
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </View>
        ))}

        {input.note && <Text style={s.note}>{input.note}</Text>}

        <View style={s.footer} fixed>
          <Text>{[input.branding.appName, f.phone, f.email].filter(Boolean).join("  ·  ")}</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
      {input.contact && (
        <Page size="A4" style={s.page}>
          <View style={s.header} fixed>
            <Text style={s.brandName}>{input.branding.brandName}</Text>
            <Text style={s.headerRight}>Contact</Text>
          </View>
          {lockup && (
            // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt
            <Image src={lockup} style={{ width: 150, height: 128, objectFit: "contain", alignSelf: "center", marginBottom: 24 }} />
          )}
          <Text style={s.contactTitle}>Let&apos;s build your home</Text>
          <Text style={[s.subtitle, { marginBottom: 18 }]}>Share this selection with the studio, or reach us directly. We&apos;ll walk you through samples, grades and finishes.</Text>
          {contactRows.map((r) => (
            <View key={r.label} style={s.contactRow}>
              <Text style={s.contactLabel}>{r.label}</Text>
              <Text style={s.contactValue}>{r.value}</Text>
            </View>
          ))}
          {f.disclaimer && <Text style={[s.note, { marginTop: 28 }]}>{f.disclaimer}</Text>}
        </Page>
      )}
    </Document>
  );
  return renderToBuffer(doc);
}
