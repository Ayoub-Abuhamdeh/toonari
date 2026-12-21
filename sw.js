/* =========================================================
   Toonari – service worker (install as app + faster loads).
   - Pages: network first, saved copy when offline.
   - Our files (versioned with ?v=): saved copy first, refreshed in the background.
   - Firebase SDK and fonts from Google: saved copy first (their URLs are versioned).
   - Firestore / sign-in traffic is never touched.
   Bump VERSION to drop old saved files.
   ========================================================= */
const VERSION = "toonari-v10";
const CDN = ["www.gstatic.com", "fonts.gstatic.com", "fonts.googleapis.com"];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;

  if (req.mode === "navigate" && same) {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        // Cache each page under its own path (no query), so the app shell
        // never gets replaced by terms.html, ideas/… etc.
        const key = url.origin + url.pathname;
        if (res.ok) (await caches.open(VERSION)).put(key, res.clone());
        return res;
      } catch {
        return (await caches.match(url.origin + url.pathname)) ||
          (await caches.match(new URL("./", self.location).href)) || Response.error();
      }
    })());
    return;
  }

  if (same || (CDN.includes(url.hostname) && !url.pathname.includes("/__/"))) {
    e.respondWith((async () => {
      const c = await caches.open(VERSION);
      const hit = await c.match(req);
      const fresh = fetch(req).then((res) => {
        if (res.ok || res.type === "opaque") c.put(req, res.clone());
        return res;
      }).catch(() => hit);
      if (hit && !same) return hit;           // CDN: versioned, never changes
      return hit ? (e.waitUntil(fresh), hit) : fresh;
    })());
  }
});

// tapping an order alert opens (or focuses) the owner page
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of all) { if ("focus" in w) { w.navigate && w.navigate("./#owner").catch(() => {}); return w.focus(); } }
    return self.clients.openWindow("./#owner");
  })());
});
