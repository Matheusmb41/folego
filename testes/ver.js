/* Abre o app num Chrome de teste: como fica dentro do Claude, com um Claude de mentira, ou como vitrine, fora dele. Os dados são sempre os de exemplo. */
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright'), http = require('http'), fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..'), fotos = process.env.FOTOS || path.join(require('os').tmpdir(), 'folego-fotos'); fs.mkdirSync(fotos, { recursive: true });
const TIPOS = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname; if (u === '/favicon.ico') { r.writeHead(204); return r.end(); }
  const f = path.join(raiz, u === '/' ? 'index.html' : u);
  fs.readFile(f, (er, b) => { r.writeHead(er ? 404 : 200, { 'content-type': TIPOS[f.split('.').pop()] || 'text/plain' }); r.end(er ? '' : b); });
});
/* os dados de exemplo como documentos do banco; no app de verdade a imagem é um id */
const FOTO = 'e'.repeat(32);
function exemplo() {
  const x = JSON.parse(fs.readFileSync(path.join(raiz, 'exemplo/dados.json'), 'utf8')), docs = { 'app/config': { ...x.config, conversa: 'https://claude.ai/code/project/x' } };
  for (const c of ['treinos', 'corridas', 'recados', 'mudancas', 'semanas', 'dias']) for (const [id, d] of Object.entries(x[c])) docs[`${c}/${id}`] = d.imagem ? { ...d, imagem: FOTO } : d;
  return docs;
}
let navegador;
/* docs: os documentos do começo. sem: o que este Claude não oferece. vitrine: true abre fora do Claude, e aí SITE pode ser o endereço publicado */
async function abrir({ w = 390, h = 720, tema = 'light', data = '2026-12-26T12:10:00', rota = '', docs = exemplo(), sem = [], vitrine = false, antes } = {}) {
  if (!srv.listening) await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  navegador ||= chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
  const ctx = await (await navegador).newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: tema, hasTouch: w < 700, isMobile: w < 700, locale: 'pt-BR', timezoneId: 'Europe/Lisbon' });
  const p = await ctx.newPage(), erros = [], fora = [], endereco = vitrine && process.env.SITE || `http://127.0.0.1:${srv.address().port}/`, imagens = new Map([[FOTO, fs.readFileSync(path.join(raiz, 'exemplo/corrida.jpg'))]]);
  p.on('pageerror', e => erros.push(String(e.stack).slice(0, 400))); p.on('console', m => { const u = m.location().url; if (m.type() === 'error' && !u.endsWith('/favicon.ico')) erros.push(`${m.text().slice(0, 300)} ${u}`); }); // o navegador pede o favicon.ico da raiz quando o teste abre um arquivo solto
  p.on('request', q => { if (!q.url().startsWith(endereco) && !/^(data|blob):/.test(q.url())) fora.push(q.url()); });
  if (antes) await antes(p, endereco);
  if (!vitrine) {
    await ctx.exposeBinding('testeFoto', (_, id, b) => { b === null ? imagens.delete(id) : imagens.set(id, Buffer.from(b, 'base64')); });
    await ctx.route('**/_blob/*', r => { const b = imagens.get(r.request().url().split('/').pop()); return b ? r.fulfill({ contentType: 'image/jpeg', body: b }) : r.fulfill({ status: 404 }); });
    await ctx.addInitScript(require('./claude-falso'), { docs, sem });
    await p.clock.install({ time: new Date(data) });
  }
  await p.goto(endereco + rota); await p.waitForTimeout(600);
  const foto = async nome => { await p.waitForTimeout(350); await p.screenshot({ path: `${fotos}/${nome}.png` }); };
  const sobra = () => p.evaluate(() => { const t = document.querySelector('#folha[open] .rola') || document.querySelector('#tela'); return t.scrollWidth - t.clientWidth; });
  return { p, ctx, erros, fora, imagens, endereco, foto, sobra, banco: () => p.evaluate(() => window.teste.docs()), fechar: () => ctx.close() };
}
/* Roda os casos, quatro por vez: [nome, opções de abrir, função]. node testes/x.js "parte do nome" roda só os que têm essa parte. */
async function rodar(casos) {
  let ruim = 0; const so = process.argv[2], fazer = casos.filter(([n]) => !so || n.includes(so));
  const um = async () => { for (let c; (c = fazer.shift());) {
    const [nome, op, f] = c, a = await abrir(op);
    try { await f(a.p, a); if (a.erros.length || a.fora.length) throw new Error(`avisos do navegador: ${JSON.stringify([a.erros, a.fora])}`); console.log('ok  ', nome); }
    catch (e) { ruim = 1; console.log('ERRO', nome, '\n    ', String(e.stack).split('\n').slice(0, 6).join('\n     ')); await a.foto(`erro-${nome.replace(/\W+/g, '-')}`).catch(() => {}); }
    await a.fechar();
  } };
  await Promise.all([um(), um(), um(), um()]); srv.close(); await (await navegador)?.close(); process.exit(ruim);
}
/* o que os testes mais fazem */
const clicar = (p, s) => p.locator(s).first().click({ timeout: 4000 }).then(() => p.waitForTimeout(140));
const marcar = (p, nome, v) => p.locator(`#folha [name=${nome}][value="${v}"]`).check({ force: true });
const texto = (p, s = '#tela') => p.locator(s).innerText().then(t => t.replace(/\s+/g, ' ')), folha = p => texto(p, '#folha');
const dados = (p, f, x) => p.evaluate(`(${f})(${JSON.stringify(x)})`); // roda com as variáveis do app
module.exports = { abrir, exemplo, rodar, clicar, marcar, texto, folha, dados, fotos, FOTO };
