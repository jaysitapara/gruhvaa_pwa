import "server-only";
import { getBranding } from "./branding";
import { myHomeReport } from "./reports";
import { renderReport } from "@/lib/pdf/report";
import { formatDate, plural } from "@/lib/utils";

/** Renders a client's "My Home Selection" PDF. Returns null when nothing is shortlisted. */
export async function renderSelectionPdf(client: { id: string; name: string; mobile: string; city?: string }) {
  const [branding, { groups, count, rooms }] = await Promise.all([getBranding(), myHomeReport(client.id)]);
  if (!count) return null;
  const date = formatDate(new Date());
  return renderReport({
    branding,
    title: "My Home Selection",
    subtitle: `Prepared for ${client.name}`,
    meta: [
      { label: "Client", value: client.name },
      { label: "Mobile", value: `+${client.mobile}` },
      ...(client.city ? [{ label: "City", value: client.city }] : []),
      { label: "Date", value: date },
      { label: "Selection", value: `${plural(count, "item")} · ${plural(rooms, "room")}` },
    ],
    groups,
    note: branding.footer.disclaimer || "Final specifications, availability and pricing are confirmed by the studio.",
    cover: {
      clientName: client.name,
      date,
      lines: [client.city, `${plural(count, "item")} across ${plural(rooms, "room")}`].filter((l): l is string => !!l),
      logo: null, // cover is deep green → the limestone vector mark (matches the official icon)
    },
    contact: true,
  });
}

export function pdfResponseHeaders(name: string) {
  return {
    "Content-Type": "application/pdf",
    "Content-Disposition": `inline; filename="${name}-${new Date().toISOString().slice(0, 10)}.pdf"`,
    "Cache-Control": "private, no-store",
  };
}
