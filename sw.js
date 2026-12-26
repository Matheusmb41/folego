/* Guarda os arquivos do app no aparelho, para ele abrir sem sinal. Com sinal, vale sempre a versão que está no GitHub.
   Os dados não passam por aqui: quem cuida deles é dados.js. */
const GUARDA = 'folego', ESPERA = 4000; // com sinal fraco, depois de 4 s abre o que está guardado
const ARQUIVOS = ['./', 'estilo.css', 'config.js', 'regras.js', 'dados.js', 'telas.js', 'vendor/supabase.js', 'manifest.webmanifest', 'icones/icone-180.png', ...['400', '500', '600'].map(p => `fontes/barlow-${p}.woff2`), ...['600', '700'].map(p => `fontes/barlow-condensed-${p}.woff2`)];

addEventListener('install', e => e.waitUntil(caches.open(GUARDA).then(c => c.addAll(ARQUIVOS)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(GUARDA), nome = u.origin + u.pathname, guardado = await c.match(nome);
    const rede = fetch(nome, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(nome, r.clone()); return r; });
    return guardado ? Promise.race([rede.catch(() => guardado), new Promise(ok => setTimeout(ok, ESPERA, guardado))]) : rede;
  })());
});
