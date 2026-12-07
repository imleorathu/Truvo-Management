/* TRUVO Agency OS — Production-Safe Static-Only Service Worker
 * Security policy:
 *  - NEVER caches /api/*, /auth/*, /login, /invite/*, Supabase endpoints, or private HTML routes.
 *  - ONLY caches approved immutable static assets and the branded offline fallback page.
 */
const CACHE_NAME = "truvo-static-v1";
const PRECACHE_URLS = [
  "/offline.html",
  "/manifest.webmanifest",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/brand/truvo-icon-orange.svg",
];

const STATIC_PREFIXES = ["/_next/static/", "/icons/", "/brand/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Never intercept cross-origin requests (e.g. Supabase, Gemini, third-party APIs)
  if (url.origin !== self.location.origin) return;

  // Never cache API, auth, login, invite, or Next.js RSC data requests
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/auth/") ||
    url.pathname.startsWith("/login") ||
    url.pathname.startsWith("/invite/") ||
    url.searchParams.has("_rsc")
  ) {
    return;
  }

  // Navigation requests: network-first, fall back ONLY to static /offline.html (never cache private HTML)
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => caches.match("/offline.html")),
    );
    return;
  }

  // Static assets: cache-first for immutable assets
  const isApprovedStatic =
    STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix)) ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/offline.html";

  if (!isApprovedStatic) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((response) => {
        if (response && response.status === 200 && response.type === "basic") {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return response;
      });
    }),
  );
});
