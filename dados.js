/* Dados do app. Ficam no Supabase, atrás de login: o app usa a API, e o Claude lê e grava as mesmas tabelas por SQL.
   O aparelho guarda uma cópia da última leitura, para o treino do dia abrir mesmo sem sinal.
   Com ?exemplo no endereço, o app mostra exemplo/dados.json e não salva nada. */

const CHAVES = { treinos: 'id', corridas: 'id', recados: 'id', mudancas: 'id', semanas: 'semana', dias: 'data' }; // tabela: a coluna que identifica a linha
const NO_BANCO = { treinoId: 'treino_id', corridaId: 'corrida_id', diasLivres: 'dias_livres' }; // os nomes que mudam do app para o banco
const NO_APP = Object.fromEntries(Object.entries(NO_BANCO).map(([a, b]) => [b, a]));
const traduzir = (d, nomes) => Object.fromEntries(Object.entries(d).map(([k, v]) => [nomes[k] || k, v]));

const loja = {
  modo: 'abrindo',    // abrindo | entrar | nuvem | demo
  config: undefined,  // undefined: ainda não chegou; null: não existe plano
  lidoEm: 0,          // quando os dados vieram do banco
  semSinal: false,    // a última leitura falhou
  email: '',
  codigo: '',         // do link de acesso: serve para criar a conta ou trocar a senha
};
for (const c in CHAVES) loja[c] = new Map();

const demo = new URLSearchParams(location.search).has('exemplo');
const banco = demo ? null : supabase.createClient(BANCO.url, BANCO.chave, {
  auth: { storageKey: 'folego-login', detectSessionInUrl: false },
  global: { fetch: (u, o = {}) => fetch(u, { ...o, signal: o.signal || AbortSignal.timeout(String(u).includes('/storage/') ? 90000 : 20000) }) },
});
let aoMudar = () => {};
const lista = col => [...loja[col]].map(([id, d]) => ({ id, ...d }));
const contexto = () => ({ cfg: loja.config, treinos: lista('treinos'), corridas: lista('corridas'), hoje: iso(new Date()) });
const pronto = () => loja.config !== undefined && (loja.modo === 'nuvem' || loja.modo === 'demo');
const certo = ({ data, error }) => { if (error) throw error; return data; };

/* ---------- memória do aparelho ---------- */
const aparelho = {
  ler(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  guardar(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem espaço: o app segue só com a rede */ } },
};
const temLogin = () => !!aparelho.ler('folego-login');

/* ---------- abrir, entrar e sair ---------- */
function abrirDados(avisar, codigo) {
  aoMudar = avisar; loja.codigo = codigo;
  if (demo) return abrirDemo();
  const copia = temLogin() && aparelho.ler('folego-copia');
  if (codigo) { loja.modo = 'entrar'; aoMudar(); }
  else if (copia) {
    receber(copia.dados); loja.lidoEm = copia.em; aoMudar();
    setTimeout(() => { if (loja.lidoEm === copia.em && temLogin()) { loja.semSinal = true; aoMudar(); } }, 5000); // sem rede, a renovação do login demora a desistir
  }
  banco.auth.onAuthStateChange((evento, sessao) => {
    if (sessao) loja.email = sessao.user.email;
    if (evento === 'SIGNED_OUT') esquecer();
    else if (evento === 'INITIAL_SESSION' && !codigo) setTimeout(() => temLogin() ? atualizar() : esquecer()); // fora do aviso, que segura a sessão
  });
  const acordar = () => { if (!document.hidden && temLogin() && !loja.codigo) atualizar(); };
  document.addEventListener('visibilitychange', acordar);
  for (const ev of ['focus', 'online']) addEventListener(ev, acordar);
  setInterval(acordar, 60000);
}
async function abrirDemo() {
  const x = await (await fetch('exemplo/dados.json')).json();
  loja.config = x.config; for (const c in CHAVES) loja[c] = new Map(Object.entries(x[c]));
  loja.modo = 'demo'; aoMudar();
}
async function entrar(email, senha) {
  certo(await banco.auth.signInWithPassword({ email, password: senha }));
  await atualizar();
  if (loja.modo !== 'nuvem') throw { code: '' };
}
/* Cria a conta ou troca a senha, com o código do link que o Claude manda */
async function criarAcesso(email, senha) {
  const { error } = await banco.functions.invoke('codigo', { body: { codigo: loja.codigo, email, senha } });
  if (error) throw { code: (await error.context?.json?.().catch(() => null))?.erro || '' };
  loja.codigo = ''; history.replaceState(null, '', location.pathname); // o código já valeu
  return entrar(email, senha);
}
const sair = async () => certo(await banco.auth.signOut({ scope: 'local' }));
function esquecer() {
  for (const k of ['folego-copia', 'folego-imagens']) aparelho.guardar(k, null);
  urls.clear(); for (const c in CHAVES) loja[c] = new Map();
  Object.assign(loja, { modo: 'entrar', config: undefined, email: '', semSinal: false }); aoMudar();
}

/* ---------- leitura: tudo de uma vez ---------- */
let escritas = 0, lendo = null;
function receber(dados) {
  loja.config = dados.config && traduzir(dados.config, NO_APP);
  for (const c in CHAVES) loja[c] = new Map(dados[c].map(({ [CHAVES[c]]: id, ...d }) => [String(id), traduzir(d, NO_APP)]));
  loja.modo = 'nuvem';
}
function atualizar() {
  return lendo ||= (async () => {
    try {
      let dados, antes;
      do { antes = escritas; dados = await insistir(() => banco.rpc('dados')); } while (antes !== escritas); // gravou no meio da leitura: lê de novo
      receber(dados); loja.lidoEm = Date.now(); loja.semSinal = false; pedidas.clear();
      aparelho.guardar('folego-copia', { em: loja.lidoEm, dados });
    } catch { loja.semSinal = temLogin(); }
    lendo = null; aoMudar();
  })();
}

/* ---------- gravação: uma linha de cada vez, na ordem ---------- */
let fila = Promise.resolve();
const novoId = p => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
function naFila(pedir, local) {
  const vez = fila.then(async () => {
    if (!demo) { escritas++; try { await insistir(pedir); } finally { escritas++; } }
    local(); aoMudar();
  });
  fila = vez.catch(() => {});
  return vez;
}
async function insistir(pedir) {
  if (navigator.onLine === false) throw { code: '' }; // sem rede nenhuma: avisa na hora
  const r = await pedir();
  if (!r.error || r.error.code) return certo(r); // com código, o banco respondeu: insistir não muda nada
  await new Promise(ok => setTimeout(ok, 800));
  return certo(await pedir());
}
const juntar = (col, id, campos) => loja[col].set(id, { ...loja[col].get(id), ...campos });
/* cria a linha ou troca os campos dados */
const gravar = (col, id, campos) => naFila(() => banco.from(col).upsert({ [CHAVES[col]]: id, ...traduzir(campos, NO_BANCO) }), () => juntar(col, id, campos));
/* troca os campos dados, se a linha existir */
const mudar = (col, id, campos) => naFila(() => banco.from(col).update(traduzir(campos, NO_BANCO)).eq(CHAVES[col], id), () => { if (loja[col].has(id)) juntar(col, id, campos); });
const apagar = (col, id) => naFila(() => banco.from(col).delete().eq(CHAVES[col], id), () => loja[col].delete(id));
const mudarConfig = campos => naFila(() => banco.from('config').update(traduzir(campos, NO_BANCO)).eq('id', 'config'), () => { if (loja.config) Object.assign(loja.config, campos); });

const recado = (tipo, texto, extra = {}) => gravar('recados', novoId('r'), { tipo, texto, data: iso(new Date()), em: new Date().toISOString(), aberto: true, ...extra });

/* ---------- imagens: ficam numa pasta fechada, e o banco assina um link de um dia para mostrar cada uma ---------- */
const DIA = 864e5, urls = new Map(aparelho.ler('folego-imagens') || []), pedidas = new Set(), aAssinar = [];
function urlFoto(arquivo) {
  if (!arquivo || demo) return arquivo || '';
  const u = urls.get(arquivo);
  if (u && u.vence > Date.now()) return u.url;
  if (!pedidas.has(arquivo)) { pedidas.add(arquivo); if (aAssinar.push(arquivo) === 1) setTimeout(assinar); } // uma vez por leitura dos dados
  return '';
}
async function assinar() {
  const nomes = aAssinar.splice(0), { data } = await banco.storage.from('imagens').createSignedUrls(nomes, DIA / 1000);
  if (!data) return;
  data.forEach((d, i) => { if (d.signedUrl) urls.set(nomes[i], { url: d.signedUrl, vence: Date.now() + DIA - 6e4 }); });
  aparelho.guardar('folego-imagens', [...urls].filter(([, u]) => u.vence > Date.now() && !u.url.startsWith('blob:')));
  aoMudar();
}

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
  const nome = `${iso(new Date())}-${Math.random().toString(36).slice(2, 10)}.${b.type.slice(6).replace('jpeg', 'jpg')}`;
  certo(await banco.storage.from('imagens').upload(nome, b, { contentType: b.type, cacheControl: '31536000' }));
  urls.set(nome, { url, vence: Infinity }); // quem acabou de enviar não precisa baixar
  return nome;
}
/* daCorrida: a corrida que acabou de largar a imagem; se outra ainda usa, a imagem fica */
function apagarFoto(arquivo, daCorrida) {
  if (!arquivo || lista('corridas').some(k => k.imagem === arquivo && k.id !== daCorrida)) return;
  if (demo) return URL.revokeObjectURL(arquivo);
  urls.delete(arquivo); banco.storage.from('imagens').remove([arquivo]).catch(() => {});
}
