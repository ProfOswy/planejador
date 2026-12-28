// Permite instalar o painel e abri-lo sem internet.
// Com internet, busca sempre a versão mais nova publicada no GitHub.
const CACHE = 'painel-coordenacao-v1';
const ARQUIVOS = ['./', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/icone-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(l => Promise.all(l.filter(n => n.startsWith('painel-coordenacao-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return; // a sincronização com o Google passa direto
  const fonte = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !fonte) return;
  const chave = e.request.mode === 'navigate' ? './' : e.request;
  const daRede = () => fetch(e.request).then(r => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(chave, copia))); }
    return r;
  });
  e.respondWith(fonte
    ? caches.match(chave).then(r => r || daRede())
    : daRede().catch(() => caches.match(chave).then(r => r || Response.error())));
});
