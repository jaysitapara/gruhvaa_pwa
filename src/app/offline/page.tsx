import type { Metadata } from "next";
import { OfflineView } from "./offline-view";

export const metadata: Metadata = { title: "Offline" };
// Static so the service worker can precache it; contains no user data.
export const dynamic = "force-static";

export default function OfflinePage() {
  return <OfflineView />;
}
