/* As mudanças no plano inteiro, em muitas situações: rotina nova com qualquer conjunto de dias e volta de pausas de vários tamanhos.
   node testes/plano.js */
const assert = require('assert/strict'), fs = require('fs'), path = require('path');
const R = require('../regras.js'), P = require('../plano.js');
const x = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'exemplo/dados.json'), 'utf8')), lista = o => Object.entries(o).map(([id, d]) => ({ id, ...d }));
const ctx = (extra = {}) => ({ cfg: x.config, treinos: lista(x.treinos), corridas: lista(x.corridas), hoje: '2026-12-26', ...extra });
const depois = (c, r) => ({ ...c, cfg: { ...c.cfg, ...r.config }, treinos: P.aplicar(c.treinos, r.mudancas) }), futuros = c => c.treinos.filter(t => t.status === 'planejado' && t.data >= c.hoje);
const inteiros = c => { for (const t of c.treinos) { const s = t.partes.reduce((a, p) => a + R.kmParte(p), 0); assert.ok(Math.abs(s - t.km) < 0.06, `${t.id}: ${t.km} km e partes ${s}`); assert.equal(typeof t.data, 'string'); } const d = futuros(c).map(t => t.data); assert.equal(new Set(d).size, d.length, 'dois treinos no mesmo dia'); assert.equal(new Set(c.treinos.map(t => t.id)).size, c.treinos.length, 'ids repetidos'); };
/* os dados de exemplo param em 26/12: daí até `dia`, cada treino foi feito como estava no plano */
function ate(dia, extra = {}) {
  const treinos = lista(x.treinos).map(t => t.data < dia && t.status === 'planejado' ? { ...t, status: 'feito', corridaId: 'c-' + t.id } : t);
  return ctx({ hoje: dia, treinos, corridas: [...lista(x.corridas), ...treinos.filter(t => t.corridaId === 'c-' + t.id).map(t => ({ id: 'c-' + t.id, data: t.data, km: t.km, seg: t.km * 400, treinoId: t.id }))], ...extra });
}
const casos = [];

casos.push(['a proposta guarda só o que muda, e desfazer volta ao começo', () => {
  const c = ctx(), t = c.treinos.find(k => k.id === 's05-leve'), nova = c.treinos.filter(k => k.id !== 's06-leve').map(k => k === t ? { ...k, data: '2026-12-30' } : k).concat({ id: 'n1', data: '2027-01-01', tipo: 'leve', titulo: 'Extra', km: 3, partes: [], status: 'planejado' });
  const ms = P.diferenca(c.treinos, nova); assert.equal(ms.length, 3); assert.deepEqual(ms.find(m => m.id === 's05-leve'), { id: 's05-leve', antes: { data: '2026-12-29', km: 6, status: 'planejado', titulo: 'Corrida leve', tipo: 'leve' }, depois: { data: '2026-12-30' } });
  assert.deepEqual(P.aplicar(c.treinos, ms).map(k => k.id).sort(), nova.map(k => k.id).sort()); assert.deepEqual(P.diferenca(P.aplicar(c.treinos, ms), nova), []);
  assert.equal(P.venceu(c, ms), false); assert.equal(P.venceu(ctx({ hoje: '2027-01-01' }), ms), true); assert.equal(P.venceu({ ...c, treinos: c.treinos.map(k => k === t ? { ...k, status: 'feito' } : k) }, ms), true);
}]);

casos.push(['rotina nova: qualquer conjunto de dias', () => {
  let n = 0;
  for (const hoje of ['2026-12-26', '2026-12-28', '2027-01-20', '2027-03-15']) for (let b = 1; b < 128; b++) {
    const livres = [0, 1, 2, 3, 4, 5, 6].filter(d => b >> d & 1); if (livres.length < 2 || (livres.length > 3 && hoje !== '2026-12-26')) continue; n++;
    const c = ate(hoje), r = P.novaRotina(c, livres), d = depois(c, r), diz = `${hoje} [${livres}]`; inteiros(d);
    for (const t of futuros(d)) { const s = R.semanaDe(d, t.data); if (s >= r.desde && t.tipo !== 'prova') assert.ok(livres.includes(R.diaSem(t.data)), `${diz}: ${t.id} em ${t.data}`); }
    assert.deepEqual(P.conferirProposta(c, r.mudancas, r.config), [], diz);
    for (let s = r.desde; s <= 16; s++) { const km = q => q.treinos.filter(t => R.semanaDe(q, t.data) === s).length; if (livres.length > 2) assert.equal(km(d), km(c), `${diz}: semana ${s} perdeu treino`); }
    if (livres.length > 2 && livres.some(k => k % 6 === 0)) for (const t of futuros(d)) if (t.tipo === 'longo' && R.semanaDe(d, t.data) >= r.desde) assert.ok(R.diaSem(t.data) % 6 === 0, `${diz}: longo em ${t.data}`);
  }
  assert.ok(n > 250);
}]);
casos.push(['rotina nova igual à de agora: nada muda', () => { const r = P.novaRotina(ctx(), x.config.diasLivres); assert.equal(r.mudancas.length, 0); assert.equal(r.sairam, 0); }]);

casos.push(['volta: pausas de 1 dia a 12 semanas, em vários pontos do plano', () => {
  for (const desde of ['2026-12-27', '2027-01-05', '2027-01-21', '2027-02-10', '2027-03-08']) for (const dias of [1, 4, 6, 7, 10, 14, 20, 28, 35, 50, 60, 84]) {
    const hoje = R.soma(desde, dias), c = { ...ate(desde), hoje, cfg: { ...x.config, status: 'parado', pausa: { motivo: 'ferias', desde } } }, r = P.voltaDaPausa(c), d = depois(c, r), diz = `parou em ${desde}, ${dias} dias`; inteiros(d);
    assert.equal(d.cfg.status, 'ativo'); assert.deepEqual(P.conferirProposta(c, r.mudancas, r.config), [], diz); assert.ok(!d.treinos.some(t => t.status === 'planejado' && t.data >= desde && t.data < hoje), `${diz}: treino para trás`);
    const prova = d.treinos.find(t => t.tipo === 'prova'); assert.equal(prova.data, d.cfg.prova.data, diz); assert.ok(R.semanaDe(d, prova.data) <= d.cfg.semanas, diz); assert.equal(R.diaSem(prova.data), 0, 'a prova continua no domingo');
    if (r.voltando) { const kms = Array.from({ length: r.voltando }, (_, i) => R.kmPlanejado(d, d.cfg.base.de + i)); assert.ok(kms[0] <= 0.65 * d.cfg.base.semanaKm + 0.3, `${diz}: começa com ${kms[0]} de ${d.cfg.base.semanaKm}`); for (let i = 1; i < kms.length; i++) if (R.semanaDe(d, prova.data) !== d.cfg.base.de + i + 1) assert.ok(kms[i] >= kms[i - 1] - 0.2, `${diz}: ${kms}`); assert.ok(futuros(d).filter(t => R.semanaDe(d, t.data) < d.cfg.base.ate).every(t => t.tipo === 'leve' && d.cfg.diasLivres.includes(R.diaSem(t.data))), diz); }
    else assert.equal(d.cfg.prova.data, x.config.prova.data);
  }
}]);

let ruim = 0; for (const [nome, f] of casos) try { f(); console.log('ok  ', nome); } catch (e) { ruim = 1; console.log('ERRO', nome, '\n    ', String(e.stack).split('\n').slice(0, 6).join('\n     ')); }
process.exit(ruim);
