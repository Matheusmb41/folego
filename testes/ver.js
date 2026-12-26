/* Abre o app num Chrome de teste. Com banco: true, usa a cópia local do banco; sem isso, os dados de exemplo. */
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright'), http = require('http'), fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..'), fotos = process.env.FOTOS || path.join(require('os').tmpdir(), 'folego-fotos'); fs.mkdirSync(fotos, { recursive: true });
const { API, CHAVE } = require('./local');
const TIPOS = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', webmanifest: 'application/manifest+json', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2' };
let local = false, navegador;
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname, f = path.join(raiz, u === '/' ? 'index.html' : u);
  fs.readFile(f, (er, b) => {
    if (er) { r.writeHead(404); return r.end(); }
    if (local && u === '/config.js') b = `const BANCO = { url: '${API}', chave: '${CHAVE}' };`;
    if (local && u === '/') b = String(b).replaceAll(/https:\/\/\w+\.supabase\.co/g, API);
    r.writeHead(200, { 'content-type': TIPOS[f.split('.').pop()] || 'text/plain' }); r.end(b);
  });
});
async function abrir({ w = 390, h = 720, tema = 'light', data = '2026-12-26T12:10:00', banco = false, rota = '', guarda, sw = false } = {}) {
  local = banco; if (!srv.listening) await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  navegador ||= chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
  const ctx = await (await navegador).newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: tema, hasTouch: w < 700, isMobile: w < 700, locale: 'pt-BR', timezoneId: 'Europe/Lisbon', storageState: guarda, serviceWorkers: sw ? 'allow' : 'block' });
  const p = await ctx.newPage(), erros = [], endereco = `http://127.0.0.1:${srv.address().port}/`;
  p.on('pageerror', e => erros.push(String(e.stack).slice(0, 400))); p.on('console', m => m.type() === 'error' && erros.push(m.text().slice(0, 300)));
  if (!banco) await p.clock.install({ time: new Date(data) });
  await p.goto(endereco + (banco ? '' : '?exemplo') + rota); await p.waitForTimeout(600);
  const foto = async nome => { await p.waitForTimeout(350); await p.screenshot({ path: `${fotos}/${nome}.png` }); };
  const sobra = () => p.evaluate(() => { const t = document.querySelector('#folha[open] .rola') || document.querySelector('#tela'); return t.scrollWidth - t.clientWidth; });
  return { p, ctx, erros, endereco, foto, sobra, fechar: () => ctx.close() };
}
module.exports = { abrir, fotos, fim: async () => { srv.close(); await (await navegador)?.close(); } };
