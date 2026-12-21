// Service worker da versão instalável: guarda o app no aparelho para abrir sem internet.
// Os dados do usuário continuam no localStorage do navegador; nada é enviado para servidor.
const CACHE = "integra-logistica-e82448df0565";
const ARQUIVOS = ["./", "./index.html", "./manifest.webmanifest", "./icone.svg", "./icone-192.png", "./icone-512.png"];

self.addEventListener("install", (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys().then((chaves) => Promise.all(chaves.filter((k) => k.startsWith("integra-logistica-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
// Primeiro o que está guardado; sem cópia, busca na rede (mesma origem apenas).
self.addEventListener("fetch", (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.origin !== self.location.origin) return;
  ev.respondWith(
    caches.match(ev.request, { ignoreSearch: true }).then((r) => r || (ev.request.mode === "navigate" ? caches.match("./index.html") : undefined) || fetch(ev.request)),
  );
});
