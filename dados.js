/* Dados do app. Dentro do Claude ficam no banco do próprio app, que só abre na conta do dono: não há login, e o Claude lê e grava
   os mesmos documentos pela conversa. Fora do Claude o app é uma vitrine: mostra exemplo/dados.json, inventado, e não salva nada. */

const COLECOES = ['treinos', 'corridas', 'recados', 'mudancas', 'semanas', 'dias'];
const demo = !window.claude?.use;
const hoje = () => demo ? '2026-12-26' : iso(new Date()); // a vitrine para no dia em que os dados inventados fazem mais sentido
const loja = {
  modo: 'abrindo',      // abrindo | nuvem | demo
  config: undefined,    // undefined: ainda não chegou; null: não existe plano
  semSinal: false,      // faz 10 s que o banco não confirma os dados
  fechado: false,       // o Claude não abre o banco nesta tela, e insistir não muda nada
  fotos: undefined,     // enviar imagens, baixar arquivos e perguntar ao Claude: null onde esta tela não deixa
  descargas: undefined,
  ia: undefined,
};
for (const c of COLECOES) loja[c] = new Map();

let banco = null, aoMudar = () => {}, iaPronta = Promise.resolve(); // iaPronta: já se sabe se o Claude responde nesta tela
const lista = col => [...loja[col]].map(([id, d]) => ({ id, ...d }));
const contexto = () => ({ cfg: loja.config, treinos: lista('treinos'), corridas: lista('corridas'), hoje: hoje() });
const pronto = () => loja.config !== undefined && (demo || COLECOES.every(c => chegou.has(c)));

/* ---------- abrir ---------- */
async function abrirDados(avisar) {
  aoMudar = avisar;
  if (demo) return abrirVitrine();
  for (const [nome, onde] of [['assets', 'fotos'], ['downloads', 'descargas'], ['sample', 'ia']]) { const p = usar(nome).then(x => { loja[onde] = x; aoMudar(); }); if (onde === 'ia') iaPronta = p; }
  conferirSinal();
  banco = await usar('db');
  if (!banco) { loja.fechado = true; return aoMudar(); }
  loja.modo = 'nuvem';
  ouvir('config', banco.doc('app/config'), s => !s.exists, s => { loja.config = s.exists ? s.data() : null; });
  for (const c of COLECOES) ouvir(c, banco.collection(c), s => s.empty, s => { loja[c] = new Map(s.docs.map(d => [d.id, d.data()])); });
}
const usar = nome => window.claude.use(nome).catch(() => null);
async function abrirVitrine() {
  limparVersaoAntiga().catch(() => {});
  const x = await (await fetch('exemplo/dados.json')).json();
  loja.config = x.config; for (const c of COLECOES) loja[c] = new Map(Object.entries(x[c]));
  loja.modo = 'demo'; aoMudar();
}

/* Quem usou a versão com login ainda pode ter sobras dela neste navegador. Só mexe no que é deste app: o endereço é dividido com outros sites. */
async function limparVersaoAntiga() {
  for (const k of ['copia', 'login', 'imagens', 'rascunho']) localStorage.removeItem('folego-' + k);
  await caches.delete('folego');
  const r = await navigator.serviceWorker.getRegistration(); if (r?.scope === new URL('./', location.href).href) await r.unregister();
}

/* ---------- leitura: o banco avisa sozinho a cada mudança, daqui ou da conversa ---------- */
const chegou = new Set(), certas = new Set(); // o que já tem o que mostrar, e o que o banco já confirmou
const SEM_VOLTA = ['revoked', 'not_granted', 'capability_disabled', 'capability_removed', 'invalid_argument'];
function ouvir(nome, onde, vazio, receber) {
  onde.onSnapshot(s => {
    const certo = !s.metadata.fromCache;
    if (certo || !vazio(s)) { receber(s); chegou.add(nome); } // vazio e sem confirmação pode não ser verdade
    certo ? certas.add(nome) : certas.delete(nome);
    conferirSinal(); aoMudar();
  }, er => {
    certas.delete(nome);
    if (SEM_VOLTA.includes(er?.code)) loja.fechado = true; else setTimeout(ouvir, 5000, nome, onde, vazio, receber);
    conferirSinal(); aoMudar();
  });
}
const confirmado = () => certas.size > COLECOES.length; // o banco confirmou tudo: nada do que aparece é só o que estava guardado no aparelho
let relogio = 0;
function conferirSinal() {
  if (confirmado()) { clearTimeout(relogio); relogio = 0; loja.semSinal = false; }
  else relogio ||= setTimeout(() => { loja.semSinal = true; aoMudar(); }, 10000);
}

/* ---------- gravação: um documento de cada vez, na ordem ---------- */
let fila = Promise.resolve();
const novoId = p => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
function naFila(pedir, local) {
  const vez = fila.then(async () => { if (!demo) await insistir(pedir); local(); aoMudar(); });
  fila = vez.catch(() => {});
  return vez;
}
const comPrazo = (p, ms) => Promise.race([p, new Promise((_, nao) => setTimeout(nao, ms, { code: 'unavailable' }))]);
async function insistir(pedir) {
  if (navigator.onLine === false || loja.fechado) throw { code: 'unavailable' }; // sem rede nenhuma: avisa na hora
  try { return await comPrazo(pedir(), 20000); } catch (er) {
    if (er?.code !== 'unavailable') throw er;
    await new Promise(ok => setTimeout(ok, 600 + Math.random() * 600));
    return comPrazo(pedir(), 20000);
  }
}
const doc = (col, id) => banco.doc(`${col}/${id}`);
/* grava o documento inteiro */
const gravar = (col, id, dados) => naFila(() => doc(col, id).set(dados), () => loja[col].set(id, dados));
/* troca só os campos dados, num documento que existe */
const mudar = (col, id, campos) => naFila(() => doc(col, id).update(campos), () => loja[col].set(id, { ...loja[col].get(id), ...campos }));
const apagar = (col, id) => naFila(() => doc(col, id).delete(), () => loja[col].delete(id));
const mudarConfig = campos => naFila(() => doc('app', 'config')[loja.config ? 'update' : 'set'](campos), () => { loja.config = { ...loja.config, ...campos }; });

const recado = (tipo, texto, extra = {}) => gravar('recados', novoId('r'), { tipo, texto, data: hoje(), em: new Date().toISOString(), aberto: true, ...extra });

/* ---------- imagens: ficam guardadas no app, e a corrida guarda o id ---------- */
const novas = new Map(); // enviadas agora: o endereço local, para aparecerem sem baixar
const urlFoto = id => !id || demo ? id || '' : novas.get(id) || (/^[\w-]{16,64}$/.test(id) ? '/_blob/' + id : '');
const baixarFoto = async id => { const r = await fetch(urlFoto(id)); if (!r.ok) throw r.status; return r.blob(); };

/* A figurinha do Strava tem fundo transparente e, quase sempre, texto branco: num fundo branco os números somem.
   Aqui sai a cor de fundo contrária à do que está desenhado e a área que tem desenho, para cortar as sobras vazias. */
function lerDesenho(d, larg, alt) {
  let vazio = 0, claro = 0, escuro = 0, x0 = larg, y0 = alt, x1 = 0, y1 = 0;
  for (let y = 0; y < alt; y += 2) for (let x = 0; x < larg; x += 2) {
    const i = (y * larg + x) * 4, a = d[i + 3];
    if (a > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (a < 250) { vazio++; continue; }
    const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
    if (mx - mn > 50) continue; // colorido: traço do mapa
    if (mn > 170) claro++; else if (mx < 90) escuro++;
  }
  if (!vazio || x1 <= x0 || y1 <= y0) return { fundo: '#fff', x: 0, y: 0, w: larg, h: alt };
  const dois = Math.min(claro, escuro) > Math.max(claro, escuro) * 0.3, m = Math.round(Math.max(larg, alt) * 0.025); // m: margem em volta
  return { fundo: dois ? '#6d7278' : claro >= escuro ? '#24272c' : '#fff', x: x0 - m, y: y0 - m, w: x1 - x0 + 2 * m, h: y1 - y0 + 2 * m };
}
/* Reduz a imagem antes de enviar: fica leve para abrir no app e para o Claude ler, e sai sem os dados de local da foto */
async function reduzir(arquivo, lado = 1800) {
  const url = URL.createObjectURL(arquivo), folhaEm = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight)), larg = Math.round(img.naturalWidth * k), alt = Math.round(img.naturalHeight * k);
    const [c, g] = folhaEm(larg, alt); g.drawImage(img, 0, 0, larg, alt);
    const { fundo, x, y, w, h } = lerDesenho(g.getImageData(0, 0, larg, alt).data, larg, alt), [s, f] = folhaEm(w, h);
    f.fillStyle = fundo; f.fillRect(0, 0, w, h); f.drawImage(c, -x, -y);
    const b = await new Promise(ok => s.toBlob(ok, 'image/jpeg', 0.88));
    if (b) return b;
  } catch { /* formato que o navegador não abre: segue o original */ } finally { URL.revokeObjectURL(url); }
  return arquivo;
}
async function enviarFoto(arquivo) {
  const b = await reduzir(arquivo), url = URL.createObjectURL(b);
  if (demo) return url;
  const { id } = await comPrazo(loja.fotos.upload(b), 90000);
  novas.set(id, url);
  return id;
}
/* daCorrida: a corrida que acabou de largar a imagem; se outra ainda usa, a imagem fica */
function apagarFoto(id, daCorrida) {
  if (!id || lista('corridas').some(k => k.imagem === id && k.id !== daCorrida)) return;
  if (demo) return URL.revokeObjectURL(id);
  novas.delete(id); loja.fotos?.delete(id).catch(() => {});
}
