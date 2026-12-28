/* Um Claude de mentira para os testes: banco, imagens, arquivos e respostas, com os mesmos nomes e o mesmo jeito do verdadeiro.
   Roda dentro da página, antes do app. Os documentos ficam em sessionStorage, para continuarem lá depois de recarregar.
   O teste mexe nele por window.teste. */
module.exports = ({ docs, sem = [] }) => {
  const CHAVE = 'teste-docs', mapa = new Map(Object.entries(JSON.parse(sessionStorage.getItem(CHAVE)) || docs)), ouvintes = new Set();
  const congelar = o => { if (o && typeof o === 'object') { Object.values(o).forEach(congelar); Object.freeze(o); } return o; }, copia = x => JSON.parse(JSON.stringify(x));
  const conferir = x => { if (x === undefined) throw { code: 'invalid_argument', message: 'undefined' }; if (x && typeof x === 'object') Object.values(x).forEach(conferir); return x; };
  const juntar = (a, b) => { const r = { ...a }, obj = x => x && typeof x === 'object' && !Array.isArray(x); for (const [k, v] of Object.entries(b)) r[k] = obj(v) && obj(r[k]) ? juntar(r[k], v) : v; return r; };
  const T = window.teste = {
    erro: null,      // código com que as gravações falham
    cache: false,    // os dados que chegam são os guardados, sem confirmação
    resposta: undefined, pedidos: [], arquivos: [], // o que o Claude responde ({code} é erro), o que o app pediu, o que o app baixou
    responder: () => {}, // responde ao pedido que está esperando
    docs: () => Object.fromEntries([...mapa].sort()),
    gravar(onde, d) { mapa.set(onde, congelar(copia(d))); T.avisar(); },
    apagar(onde) { mapa.delete(onde); T.avisar(); },
    avisar() { sessionStorage.setItem(CHAVE, JSON.stringify(Object.fromEntries(mapa))); for (const o of ouvintes) o.next(); },
    derrubar(code) { for (const o of [...ouvintes]) { ouvintes.delete(o); o.error({ code }); } },
  };
  T.avisar();
  const depois = f => new Promise((ok, nao) => setTimeout(() => { try { ok(f()); } catch (e) { nao(e); } }, 10));
  const escrever = f => depois(() => { if (T.erro) throw { code: T.erro, message: 'teste' }; f(); T.avisar(); });
  const ler = onde => { const d = mapa.get(onde); return { id: onde.split('/').pop(), exists: d !== undefined, data: () => d, metadata: { fromCache: T.cache, hasPendingWrites: false } }; };
  const ouvir = tirar => (next, error) => { const o = { next: () => next(tirar()), error }; ouvintes.add(o); setTimeout(() => ouvintes.has(o) && o.next(), 10); return () => ouvintes.delete(o); };
  const db = {
    doc: onde => ({
      get: () => depois(() => ler(onde)), onSnapshot: ouvir(() => ler(onde)),
      set: d => escrever(() => mapa.set(onde, congelar(copia(conferir(d))))),
      update: d => escrever(() => { if (!mapa.has(onde)) throw { code: 'invalid_argument', message: 'não existe' }; mapa.set(onde, congelar(juntar(mapa.get(onde), copia(conferir(d))))); }),
      delete: () => escrever(() => mapa.delete(onde)),
    }),
    collection: nome => ({ onSnapshot: ouvir(() => { const l = [...mapa.keys()].filter(k => k.startsWith(nome + '/')).sort().map(ler); return { docs: l, empty: !l.length, size: l.length, metadata: { fromCache: T.cache, hasPendingWrites: false } }; }) }),
  };
  const emTexto = b => new Promise(ok => { const l = new FileReader(); l.onload = () => ok(l.result.split(',')[1]); l.readAsDataURL(b); });
  const assets = {
    upload: async b => { if (T.erro) throw { code: T.erro }; const id = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); await window.testeFoto(id, await emTexto(b)); return { id, url: '/_blob/' + id }; },
    delete: async id => { await window.testeFoto(id, null); },
  };
  const downloads = { save: async ({ filename, data }) => { T.arquivos.push({ filename, texto: await data.text() }); return { status: 'saved' }; } };
  const sample = Object.assign(async () => { throw { code: 'invalid_request' }; }, {
    limits: async () => ({ maxPromptBytes: 262144, images: { maxCount: 4, maxInputBytes: 2e7, mediaTypes: ['image/jpeg'] } }),
    json: (texto, { signal, images = [] } = {}) => new Promise((ok, nao) => {
      signal?.addEventListener('abort', () => nao({ code: 'cancelled' })); T.pedidos.push({ texto, imagens: images.map(i => i.size) });
      T.responder = r => r.code ? nao(r) : ok(copia(r)); if (T.resposta !== undefined) setTimeout(T.responder, 60, T.resposta);
    }),
  });
  const tudo = { db, assets, downloads, sample };
  window.claude = { use: nome => new Promise(ok => setTimeout(ok, 10, sem.includes(nome) ? null : tudo[nome] || null)) };
};
