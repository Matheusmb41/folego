/* As mudanças no plano inteiro, em muitas situações: rotina nova com qualquer conjunto de dias, volta de pausas de vários tamanhos e metas novas.
   node testes/plano.js. Com "parte do nome", só os casos que têm essa parte. */
const assert = require('assert/strict'), fs = require('fs'), path = require('path');
const R = require('../regras.js'), P = require('../plano.js'), M = require('../montar.js'), I = require('../ia.js');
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
    const hoje = R.soma(desde, dias), c = { ...ate(desde), hoje, cfg: { ...x.config, status: 'parado', pausa: { motivo: 'ferias', desde } } }, r = M.voltar(c), d = depois(c, r), diz = `parou em ${desde}, ${dias} dias`; inteiros(d);
    assert.equal(d.cfg.status, 'ativo'); assert.deepEqual(P.conferirProposta(c, r.mudancas, r.config), [], diz); assert.ok(!d.treinos.some(t => t.status === 'planejado' && t.data >= desde && t.data < hoje), `${diz}: treino para trás`);
    const prova = d.treinos.find(t => t.tipo === 'prova'); assert.equal(prova.data, d.cfg.prova.data, diz); assert.ok(R.semanaDe(d, prova.data) <= d.cfg.semanas, diz); assert.equal(R.diaSem(prova.data), 0, 'a prova continua no domingo');
    if (r.voltando) { const kms = Array.from({ length: r.voltando }, (_, i) => R.kmPlanejado(d, d.cfg.base.de + i)); assert.ok(kms[0] <= 0.65 * d.cfg.base.semanaKm + 0.3, `${diz}: começa com ${kms[0]} de ${d.cfg.base.semanaKm}`); for (let i = 1; i < kms.length; i++) if (R.semanaDe(d, prova.data) !== d.cfg.base.de + i + 1) assert.ok(kms[i] >= kms[i - 1] - 0.2, `${diz}: ${kms}`); assert.ok(futuros(d).filter(t => R.semanaDe(d, t.data) < d.cfg.base.ate).every(t => t.tipo === 'leve' && d.cfg.diasLivres.includes(R.diaSem(t.data))), diz); }
    else assert.equal(d.cfg.prova.data, x.config.prova.data);
    assert.equal(!!r.refeito, r.parado > 28, diz); if (r.refeito) { const maior = Math.max(...futuros(d).filter(t => t.tipo !== 'prova').map(t => t.km)); assert.ok(maior >= 14.9, `${diz}: a mais longa tem só ${maior} km`); assert.ok(prova.data >= x.config.prova.data, diz); }
  }
}]);

/* uma parte de todas as combinações, sempre a mesma: a grade inteira leva minutos */
casos.push(['meta nova: qualquer distância, data, tempo e dias livres', () => {
  let i = 0, n = 0; const parado = { ...ctx(), hoje: '2027-04-20' }, criar = { cfg: M.planoNovo({ corridas: [], hoje: '2026-12-30' }, [2, 4, 0], 0, 0), treinos: [], corridas: [], hoje: '2026-12-30' };
  for (const c0 of [ate('2026-12-26'), ate('2026-12-28'), ate('2027-01-20'), ate('2027-03-15'), parado, criar]) for (const livres of [[2, 4, 0], [1, 3, 5, 6], [6, 0], [1, 2], [0, 1, 2, 3, 4, 5, 6], [3]]) for (const km of [3, 5, 10, 15, 21.1, 42.2]) for (const daqui of [0, 21, 25, 38, 55, 80, 113, 170, 260]) for (const pressa of [0, 0.85]) {
    if (i++ % 23) continue; n++;
    const c = { ...c0, cfg: { ...c0.cfg, diasLivres: livres } }, data = daqui ? R.soma(c.hoje, daqui) : null, metaSeg = pressa ? Math.round((R.preverProva(c, km)?.seg || km * 360) * pressa / 60) * 60 : null, r = M.novaMeta(c, { km, data, metaSeg }), diz = `${c.hoje} [${livres}] ${km} km ${data} ${metaSeg}`;
    if (r.cedo) { assert.ok(data < r.cedo, diz); continue; }
    const d = depois(c, r), novos = futuros(d).filter(t => R.semanaDe(d, t.data) >= r.desde), provas = futuros(d).filter(t => t.tipo === 'prova'), semanas = Array.from({ length: d.cfg.semanas - r.desde + 1 }, (_, k) => r.desde + k); inteiros(d);
    assert.deepEqual(P.conferirProposta(c, r.mudancas, r.config), [], diz); assert.equal(provas.length, 1, diz); assert.equal(provas[0].data, d.cfg.prova.data, diz); assert.equal(R.semanaDe(d, provas[0].data), d.cfg.semanas, diz); if (data) assert.equal(d.cfg.prova.data, data, diz);
    for (const s of semanas) assert.ok(novos.some(t => R.semanaDe(d, t.data) === s), `${diz}: semana ${s} vazia`); assert.ok(R.semanaLeve(d, d.cfg.semanas - 1) || r.semanas < 3, `${diz}: a semana antes da prova não é leve`);
    for (const t of novos) { assert.ok(t.tipo === 'prova' || livres.includes(R.diaSem(t.data)), `${diz}: ${t.data}`); assert.ok(t.km >= 1.5 && t.partes.every(p => p.km > 0 && p.ritmo[0] < p.ritmo[1] && p.ritmo[0] > 120), `${diz}: ${JSON.stringify(t)}`); }
    assert.ok(Math.abs(r.maior - Math.max(...novos.filter(t => t.tipo !== 'prova').map(t => t.km))) < 0.3, diz); assert.ok(JSON.stringify(r.mudancas).length < 2e5, `${diz}: grande demais para um documento`);
    const { fala, resumo, atencao } = M.contarMeta(c, r, !!data); assert.ok(!/undefined|NaN|null/.test(fala + resumo + JSON.stringify(atencao)), diz); assert.equal(atencao.some(a => /Data|Distância/.test(a.nome)), r.curto, diz);
  }
  assert.ok(n > 150, n);
}]);
casos.push(['meta nova: sem data, a escolhida é segura e não demora além do preciso', () => {
  const c = ate('2026-12-28'), r = M.novaMeta(c, { km: 10, data: null, metaSeg: null }), antes = M.novaMeta(c, { km: 10, data: R.soma(r.config.prova.data, -7), metaSeg: null }); assert.equal(r.config.prova.data, r.boa); assert.equal(r.curto, false); assert.ok(antes.maior < 0.93 * 13 || antes.semanas < 10);
  const impossivel = M.novaMeta(c, { km: 10, data: null, metaSeg: 1800 }); assert.ok(impossivel.semanas <= 26, impossivel.semanas); assert.match(JSON.stringify(M.contarMeta(c, impossivel, false).atencao), /mais realista/);
}]);
casos.push(['o tempo da meta: 1:55 numa meia é 1h55, e 48 em 10 km são 48 minutos', () => {
  for (const [t, km, seg, diz] of [['1:55', 21.1, 6900, '1h55'], ['1:55:00', 21.1, 6900, '1h55'], ['0:48', 10, 2880, '48 min'], ['47:30', 10, 2850, '47:30'], ['1:05', 10, 3900, '1h05'], ['3:50', 42.2, 13800, '3h50'], ['0:24', 5, 1440, '24 min']]) { assert.equal(M.lerMeta(t, km), seg, t); assert.equal(R.fmtMeta(seg), diz); }
  for (const [t, km] of [['', 10], ['12:00', 10], ['9:00:00', 21.1]]) assert.equal(M.lerMeta(t, km), null, t);
}]);
casos.push(['o Claude entende o pedido, e o app monta o plano inteiro', () => {
  const c = ctx(), nada = { recados: [], corridas: [], semana: 0, minhas: [] }, { prova } = x.config, ler = r => I.lerIA(c, nada, { fala: 'Certo.', ...r });
  const a = ler({ meta: { km: 10, tempo: '55:00', data: null }, mudancas: [{ id: 's05-leve', km: 3 }] }); assert.equal(a.config.prova.km, 10); assert.equal(a.config.prova.metaSeg, 3300); assert.deepEqual(a.falhas, []); assert.ok(a.mudancas.length > 20); assert.match(a.resumo, /10 km em 55 min/); assert.match(a.detalhe, /corrida mais longa/); assert.equal(a.fala, 'Certo.');
  const b = ler({ meta: { tempo: '2:05:00' } }); assert.equal(b.config.prova.data, prova.data, 'o que a pessoa não mudou fica como estava'); assert.equal(b.config.prova.metaSeg, 7500); assert.equal(b.config.prova.nome, prova.nome);
  const e = ler({ dias: ['Segunda-feira', 'quarta', 'sabado'] }); assert.deepEqual(e.config, { diasLivres: [1, 3, 6] }); assert.match(e.resumo, /segunda, quarta e sábado/); const f = ler({ meta: { km: 5, tempo: null, data: null }, dias: ['seg', 'qui', 'sab'] }); assert.deepEqual(f.config.diasLivres, [1, 4, 6]); assert.equal(f.config.prova.km, 5); assert.deepEqual(f.falhas, []);
  const g = ler({ meta: { km: 21.1, tempo: '2:00:00', data: '2027-01-05' } }); assert.equal(g.mudancas.length, 0); assert.equal(g.config, undefined); assert.match(g.falhas[0].texto, /muito perto/); assert.match(ler({ meta: { km: 100, tempo: null, data: null } }).falhas[0].texto, /3 a 42,2 km/);
  for (const igual of [{ meta: null, dias: null }, { meta: { km: 21.1, tempo: '2:15:00', data: prova.data }, dias: ['terça', 'quinta', 'sábado'] }]) { const s = ler(igual); assert.equal(s.config, undefined); assert.equal(s.mudancas.length, 0); }
  const parado = I.lerIA(ctx({ cfg: { ...x.config, status: 'parado', pausa: { motivo: 'ferias', desde: '2026-12-26' } } }), nada, { fala: 'Certo.', meta: { km: 10, tempo: null, data: null } }); assert.equal(parado.config, undefined);
}]);
casos.push(['o arquivo do widget: diz se mudou, e um plano de um ano cabe em 16 KB', () => {
  const pasta = fs.mkdtempSync(path.join(require('os').tmpdir(), 'folego-widget-')), arq = n => path.join(pasta, n), hoje = R.iso(new Date()), linhas = l => l.map(({ id, ...data }) => JSON.stringify({ id, data })).join('\n');
  const c = ctx({ hoje, corridas: [{ id: 'k', data: R.soma(hoje, -3), km: 12, seg: 4500 }], cfg: { ...x.config, inicio: R.soma(hoje, -28), diasLivres: [1, 2, 4, 6, 0], base: { semanaKm: 30, longaKm: 12 } }, treinos: [] });
  const gerar = (d, ...mais) => { fs.writeFileSync(arq('app'), linhas([{ id: 'config', ...d.cfg }])); fs.writeFileSync(arq('treinos'), linhas(d.treinos)); return require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../ferramentas/widget.js'), `app=${arq('app')}`, `treinos=${arq('treinos')}`, `saida=${arq('novo.json')}`, ...mais], { encoding: 'utf8' }).trim().split('\n').pop(); };
  const longo = depois(c, M.novaMeta(c, { km: 42.2, metaSeg: null, data: R.soma(hoje, 360), nome: '' })); assert.ok(longo.treinos.length > 150, `${longo.treinos.length} treinos`); gerar(longo);
  const texto = fs.readFileSync(arq('novo.json'), 'utf8'), d = JSON.parse(texto); assert.ok(Buffer.byteLength(texto) <= 16001); assert.equal(d.treinos.length, longo.treinos.length, 'o gráfico das semanas precisa de todos'); for (const t of d.treinos.filter(t => t.dia >= hoje && t.dia <= R.soma(hoje, 35))) assert.ok(t.id && t.nome && t.ritmo, t.dia); assert.ok(d.treinos.some(t => !t.id));
  fs.copyFileSync(arq('novo.json'), arq('atual.json')); assert.equal(gerar(longo, `atual=${arq('atual.json')}`), 'Igual'); const t = futuros(longo)[0]; assert.equal(gerar({ ...longo, treinos: longo.treinos.map(k => k === t ? { ...k, km: k.km + 1 } : k) }, `atual=${arq('atual.json')}`), 'Mudou');
  if (process.env.GUARDAR) fs.copyFileSync(arq('atual.json'), process.env.GUARDAR); fs.rmSync(pasta, { recursive: true });
}]);

let ruim = 0; for (const [nome, f] of casos.filter(([n]) => !process.argv[2] || n.includes(process.argv[2]))) try { f(); console.log('ok  ', nome); } catch (e) { ruim = 1; console.log('ERRO', nome, '\n    ', String(e.stack).split('\n').slice(0, 6).join('\n     ')); }
process.exit(ruim);
