/* CheckAm service worker: offline shell + Android share target. */
const SHELL = "checkam-shell-v1";
const SHARE = "checkam-share";
const PRECACHE = ["/", "/icons/icon-192.png", "/logo.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== SHELL && k !== SHARE).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Share target: keep the shared text/image in a cache the page reads once, then deletes.
  if (event.request.method === "POST" && url.pathname === "/share-target") {
    event.respondWith(handleShare(event.request));
    return;
  }
  if (event.request.method !== "GET" || url.pathname.startsWith("/api/")) return;

  // Pages: network first, cached shell when offline.
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (url.pathname === "/" && res.ok) {
            const copy = res.clone();
            caches.open(SHELL).then((c) => c.put("/", copy));
          }
          return res;
        })
        .catch(() => caches.match("/").then((r) => r || Response.error())),
    );
    return;
  }

  // Static build assets: cache first.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(event.request).then(
        (hit) =>
          hit ||
          fetch(event.request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(SHELL).then((c) => c.put(event.request, copy));
            }
            return res;
          }),
      ),
    );
  }
});

async function handleShare(request) {
  try {
    const form = await request.formData();
    const cache = await caches.open(SHARE);
    const text = [form.get("title"), form.get("text"), form.get("url")]
      .filter((v) => typeof v === "string" && v.trim())
      .join("\n")
      .trim();
    await cache.delete("/__shared/text");
    await cache.delete("/__shared/image");
    if (text) await cache.put("/__shared/text", new Response(text));
    const file = form.getAll("image").find((f) => f && typeof f !== "string");
    if (file) await cache.put("/__shared/image", new Response(file, { headers: { "Content-Type": file.type || "image/jpeg" } }));
  } catch (e) {
    /* fall through to the app */
  }
  return Response.redirect("/?shared=1", 303);
}
