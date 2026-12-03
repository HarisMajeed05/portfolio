// The old version of this site installed a service worker. This one removes itself and
// clears its caches, so returning visitors never see the old site.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) await caches.delete(k);
      await self.registration.unregister();
      for (const c of await self.clients.matchAll()) c.navigate(c.url);
    })(),
  );
});
