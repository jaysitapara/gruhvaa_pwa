/**
 * Service worker, served from a route so its version changes with every deploy,
 * which drives the "Update available" prompt in the app.
 *
 * Caching policy (privacy first):
 *  - /api/*, /admin/*, RSC payloads, non-GET → network only, never cached.
 *  - HTML navigations → network only; offline fallback page when the network fails.
 *    (Pages contain the signed-in user's data, so they are never stored.)
 *  - /_next/static/* → cache-first (immutable, content-hashed).
 *  - Images (/uploads, /_next/image, /icons) → stale-while-revalidate, size-capped.
 */
const VERSION = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

const SW = String.raw`
const VERSION = ${JSON.stringify(VERSION)};
const STATIC_CACHE = "gv-static-" + VERSION;
const SHELL_CACHE = "gv-shell-" + VERSION;
const IMAGE_CACHE = "gv-images-v1";
const IMAGE_LIMIT = 300;
const PRECACHE = ["/offline", "/icons/192", "/icons/512", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(PRECACHE)).catch(() => {}));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keep = new Set([STATIC_CACHE, SHELL_CACHE, IMAGE_CACHE]);
    for (const key of await caches.keys()) if (!keep.has(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

function cacheable(res) {
  if (!res || !(res.ok || res.type === "opaque")) return false;
  const cc = res.headers.get("Cache-Control") || "";
  return !/no-store|private/i.test(cc);
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (cacheable(res)) cache.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req, cacheName, limit) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  const network = fetch(req).then((res) => {
    if (cacheable(res)) cache.put(req, res.clone()).then(() => limit && trim(cacheName, limit));
    return res;
  }).catch(() => hit);
  return hit || network;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    const p = url.pathname;
    if (p.startsWith("/api/") || p.startsWith("/admin") || p === "/sw.js") return;
    if (req.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) return;
    if (p.startsWith("/_next/static/")) return event.respondWith(cacheFirst(req, STATIC_CACHE));
    if (p.startsWith("/_next/image") || p.startsWith("/icons/") || p.startsWith("/uploads/")) {
      return event.respondWith(staleWhileRevalidate(req, IMAGE_CACHE, IMAGE_LIMIT));
    }
    if (req.mode === "navigate") {
      return event.respondWith(fetch(req).catch(async () => (await caches.match("/offline")) || Response.error()));
    }
    return;
  }

});
`;

export function GET() {
  return new Response(SW, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Service-Worker-Allowed": "/",
    },
  });
}
