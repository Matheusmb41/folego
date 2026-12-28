/* Monta o plano até uma meta, quantos km por semana, como dividir nos dias livres e em que ritmo, e a volta de uma pausa. Funções puras, como
   as de plano.js.
   O km cresce dentro dos limites de regras.js, com uma semana leve a cada quatro no máximo, e a semana antes da prova é sempre leve. */
if (typeof module !== 'undefined') Object.assign(globalThis, require('./plano.js'));

/* ---------- o que cada distância pede ----------
   [km da prova, corrida mais longa, semana mais cheia, a menor corrida longa que ainda prepara para ela, semanas de treino quando não há data] */
const PEDE = [[3, 6, 20, 4, 8], [5, 8, 26, 6, 8], [10, 13, 34, 8.5, 10], [21.1, 18, 40, 15, 12], [42.2, 32, 60, 28, 16]];
function pede(km) {
  const j = PEDE.findIndex(p => km <= p[0]), i = j < 0 ? PEDE.length - 1 : Math.max(1, j), a = PEDE[i - 1], b = PEDE[i], k = Math.max(0, Math.min(1, (km - a[0]) / (b[0] - a[0])));
  const [, longa, semana, minima, semanas] = a.map((x, n) => x + (b[n] - x) * k); return { longa, semana, minima, semanas };
}
const nomeProva = km => ({ 21.1: 'Meia maratona', 42.2: 'Maratona' }[km] || `${fmtKm(km, 2)} km`);
const parteDaLonga = (q, quer) => Math.max([0, 1, 0.58, 0.5, 0.42, 0.36][q], quer.longa / quer.semana); // quanto da semana cabe na corrida longa, com q corridas
const baixo = x => Math.floor(x * 10 + 1e-6) / 10, meio = x => Math.round(x * 2) / 2, meioBaixo = x => Math.floor(x * 2 + 1e-6) / 2, centesimo = x => Math.round(x * 100) / 100;

/* ---------- km de cada semana, da semana `desde` até a da prova ---------- */
/* o que já foi corrido, ou ainda falta correr, antes da semana `desde` */
function historico(ctx, desde) {
  const c = { ...ctx, treinos: ctx.treinos.filter(t => semanaDe(ctx, t.data) < desde) }, visto = {}, uma = (nome, f) => n => visto[nome + n] ??= f(n);
  return { carga: uma('carga', n => cargaSemana(c, n)), plano: uma('plano', n => kmPlanejado(c, n)), alivio: uma('alivio', n => alivio(c, n)), maior: uma('maior', n => n > desde + 5 ? 0 : maiorAntes(c, diasSemana(c, n)[6])) };
}
function volumes(ctx, prova, desde, antes = historico(ctx, desde)) {
  const g = ctx.cfg, r = g.regras, quer = pede(prova.km), fim = semanaDe(ctx, prova.data), sem = {};
  /* semanas leves: a última é a véspera da prova (na maratona, as duas últimas), e as outras ficam a três ou quatro semanas uma da outra */
  const ultima = fim - (prova.km > 30 ? 2 : 1), leves = new Set(); let l = desde - 1; while (l > 0 && !antes.alivio(l)) l--;
  const ruim = f => [1, 2, 5].includes(ultima - f), ate = Math.min(ultima, Math.max(desde, l + r.leveCada)); let f = ate; while (f > desde && ruim(f)) f--; if (ruim(f)) f = ate;
  leves.add(f); for (let d = ultima - f, k = Math.ceil(d / r.leveCada), i = 0, s = f; i < k; i++) leves.add(s += Math.floor((d + i) / k));
  for (let n = ultima; n < fim; n++) leves.add(n);
  let faltam = 0; for (let n = desde; n < ultima; n++) if (!leves.has(n)) faltam++;

  const feito = n => n < desde ? antes.carga(n) : sem[n]?.total || 0, planejado = n => n < desde ? antes.plano(n) : sem[n].total, max = Math.min(g.diasLivres.length, 7 - r.descansoMin);
  for (let n = desde; n <= fim; n++) {
    const base = naBase(ctx, n) ? g.base : {}, ref = Math.max(5.5, base.semanaKm || 0, ...[1, 2, 3, 4].filter(i => n - i >= 1).map(i => feito(n - i))), jaCorreu = Math.max(base.longaKm || 0, antes.maior(n), ...[1, 2, 3, 4].map(i => sem[n - i]?.longa || 0)), refLonga = Math.max(2.7, jaCorreu);
    const teto = 1 + r.semanaPct / 100, tetoLonga = baixo(refLonga * (1 + r.longaPct / 100)), quantas = km => Math.min(max, km < 9 ? 2 : km < 26 ? 3 : km < 42 ? 4 : 5), leve = leves.has(n);
    if (n === fim) { // na semana da prova, só duas corridas curtas, e a véspera é de descanso
      const vagas = diasSemana(ctx, n).filter(d => g.diasLivres.includes(diaSem(d)) && d < soma(prova.data, -1)).length, km = Math.min(8, 0.3 * ref);
      sem[n] = { n, prova: true, longa: 0, outras: vagas > 1 ? [Math.max(2, baixo(km * 0.6)), Math.max(1.5, baixo(km * 0.4))] : vagas ? [Math.max(2, Math.min(4, baixo(km)))] : [] }; sem[n].total = somaKm(sem[n].outras.map(km => ({ km }))); continue;
    }
    const pico = Math.min(quer.semana, quer.longa / parteDaLonga(max, quer)), sobe = (de, ate) => de >= ate ? ate : de * Math.min(teto, (ate / de) ** (1 / Math.max(1, faltam)));
    let total = leve ? baixo((n === fim - 1 ? 0.7 : 0.8) * Math.min(planejado(n - 1) || ref, ref)) : baixo(sobe(ref, pico)), q = quantas(total); if (!leve) faltam--;
    let longa = Math.min(tetoLonga, leve ? 0.9 * parteDaLonga(q, quer) * total : Math.min(parteDaLonga(q, quer) * total, sobe(refLonga, quer.longa))); longa = Math.max(2, longa >= 8 && (longa < 0.98 * tetoLonga || longa - meioBaixo(longa) < 0.15) ? meioBaixo(longa) : baixo(longa)); // no limite, cada 100 m conta
    while (q > 1 && (total - longa) / (q - 1) < (q > 2 ? 2 : 1.5)) q--;
    const resto = Math.min(total - longa, (q - 1) * (jaCorreu ? 0.75 : 1) * longa), forte = q < 2 ? 0 : q === 2 ? baixo(resto) : meio(resto * { 3: 0.5, 4: 0.4, 5: 0.31 }[q]), outras = q < 2 ? [] : [...Array(q - 2).fill(baixo((resto - forte) / (q - 2))), forte];
    total = centesimo(longa + outras.reduce((a, b) => a + b, 0)); sem[n] = { n, leve, total, longa, outras, tetoLonga };
  }
  return sem;
}

/* ---------- ritmos, em segundos por km ----------
   Tudo sai do ritmo de 10 km de hoje, que melhora ao longo do plano. O ritmo da meta é o da meta. */
const de5 = x => Math.round(x / 5) * 5, faixaDe = (p, a, b) => { const x = de5(p * a); return [x, Math.max(x + 10, de5(p * b))]; };
const zonas = (p, prova) => ({ solto: faixaDe(p, 1.25, 1.39), leve: faixaDe(p, 1.17, 1.31), firme: faixaDe(p, 1, 1.03), mil: faixaDe(p, 0.92, 0.95), curto: faixaDe(p, 0.89, 0.92), prova: [Math.round(prova * 0.988), Math.round(prova * 1.005)] });
const ritmoDezHoje = ctx => { const p = preverProva(ctx, 10), l = ritmoLeve(ctx, ctx.hoje); return (p ? p.seg / 10 : (l[0] + l[1]) / 2.48) * (ctx.perda || 1); }; // perda: quanto o ritmo caiu numa pausa longa
const riegel = (seg, de, para) => seg * (para / de) ** 1.06;

/* ---------- treinos ---------- */
const peca = (nome, km, ritmo, esforco, vezes, pausaKm) => ({ nome, km: centesimo(km), ritmo, esforco, ...(vezes && { vezes, pausaKm }) });
const montado = (tipo, titulo, objetivo, partes) => ({ tipo, titulo, km: centesimo(partes.reduce((a, p) => a + kmParte(p), 0)), partes, objetivo, status: 'planejado', corridaId: null });
const leveDe = (km, z, objetivo = 'Num ritmo em que dá para conversar.') => montado('leve', 'Corrida leve', objetivo, [peca('Corrida leve', km, z.leve, 2)]);
function comPiques(km, z, objetivo = 'Correr solto. Os piques são curtos e sem força máxima.') {
  if (km < 2.5) return leveDe(km, z); const n = km < 5 ? 4 : 6;
  return montado('leve', 'Leve com piques', objetivo, [peca('Corrida leve', km - n * 0.2 - 0.4, z.leve, 2), peca(`${n} piques de 100 m`, 0.1, z.curto, 2, n, 0.1), peca('Volta à calma', 0.4, z.solto, 1)]);
}
/* qual: progressivo, ritmo, curto, t400, t800, t1000, blocos ou prova. Se não couber no km do dia, vira um mais simples. */
function forteDe(qual, km, z, prova, alvo) {
  const cheio = (titulo, objetivo, util, meioDele) => { const a = Math.max(0.5, Math.min(2, meio((km - util) * 0.55))); return montado('forte', titulo, objetivo, [peca('Aquecimento', a, z.solto, 1), meioDele, peca('Volta à calma', km - util - a, z.solto, 1)]); };
  const tiros = (metros, pausa, max) => { const d = metros / 1000, n = Math.min(max, Math.floor((km - 2) / (d + pausa) + 1e-6)), nome = metros === 1000 ? '1 km' : `${metros} m`; return n > 2 && cheio(`Tiros de ${nome}`, `Todos no mesmo ritmo. Trote de ${pausa * 1000} m entre os tiros.`, n * (d + pausa), peca(`${n} tiros de ${nome}`, d, metros < 800 ? z.curto : z.mil, 4, n, pausa)); };
  const tipos = {
    progressivo: () => { const m = meio(km / 2); return cheio('Progressivo', 'Terminar mais rápido do que começou, sem forçar.', m, peca('Acelerando aos poucos', m, [z.firme[1], z.leve[0]], 3)); },
    ritmo: () => { const m = Math.min(8, Math.max(1.5, meioBaixo(Math.min(km - 2, km * 0.65)))); return cheio('Corrida no ritmo', 'Ritmo firme: difícil de conversar, mas sob controle.', m, peca('No ritmo', m, z.firme, 3)); },
    curto: () => { const m = Math.min(2, meioBaixo(km / 2)); return cheio('Ritmo curto', 'Semana leve: pouco volume e a mesma sensação de ritmo.', m, peca('No ritmo', m, z.firme, 3)); },
    t400: () => tiros(400, 0.2, 10), t800: () => tiros(800, 0.2, 7), t1000: () => tiros(1000, 0.25, 7),
    blocos: () => { const n = km < 8 ? 2 : 3, m = Math.min(5, meioBaixo((km - 2) / n - 0.5)); return m >= 1 && cheio(`${alvo} em blocos`, `Sentir o ritmo da meta, ${fmtRitmo(z.prova[1])} por km. Trote de 500 m entre os blocos.`, n * (m + 0.5), peca(`${n} blocos de ${fmtKm(m)} km`, m, z.prova, 3, n, 0.5)); },
    prova: () => { const m = Math.min(prova.km > 30 ? 14 : prova.km > 15 ? 8 : prova.km / 2, meioBaixo(km - 2.5)); return m >= 1.5 && cheio(alvo, 'O ritmo que você quer levar no dia. Comece com calma.', m, peca(alvo, m, z.prova, 3)); },
    lembrar: () => { const m = Math.min(prova.km > 15 ? 3 : 2, meioBaixo(km / 2)); return cheio(`${alvo}, curto`, 'Lembrar o ritmo sem cansar as pernas.', m, peca(alvo, m, z.prova, 3)); },
  };
  return tipos[qual]() || tipos.t400() || tipos.ritmo();
}
function longaDe(km, z, { leve, fim = 0, alvo, maior } = {}) {
  const objetivo = leve ? 'Menor de propósito: a semana é para recuperar.' : fim ? `Leve quase todo. Só os últimos ${fim} km são mais rápidos, já com as pernas cansadas.` : maior ? 'A corrida mais longa do plano. Leve do começo ao fim.' : 'Tempo em pé. O ritmo importa menos do que terminar bem.';
  const partes = km < 7 ? [peca('Corrida contínua', km, z.leve, 2)] : [peca('Começo bem leve', 1, z.solto, 1), peca('Corrida contínua', km - 1 - fim, z.leve, 2), ...(fim ? [peca(`Final: ${alvo.toLowerCase()}`, fim, z.prova, 2)] : [])];
  return montado('longo', leve ? 'Longo curto' : fim ? 'Longo com final no ritmo' : 'Corrida longa', objetivo, partes);
}
const testeDe = (km, z, limite, alvo) => montado('forte', `Teste de ${km} km`, `Corra os ${km} km o mais rápido que conseguir manter até o fim e anote o tempo.${limite ? ` Até ${fmtTempo(limite)}, a meta de ${alvo} segue de pé.` : ''}`, [peca('Aquecimento', 1.5, z.solto, 1), peca(`${km} km de teste`, km, km < 8 ? z.mil : z.firme.map(x => de5(x * 0.97)), 4), peca('Volta à calma', 1, z.solto, 1)]);
function diaDaProva(prova, z, alvo) {
  const a = Math.max(0.5, meioBaixo(prova.km * 0.15)), b = meioBaixo(prova.km * 0.7);
  return montado('prova', prova.nome, `${fmtKm(prova.km, 2)} km${prova.metaSeg ? ` em ${alvo}` : ''}. Comece mais devagar do que dá vontade.`, [peca('Começo com calma', a, z.prova.map(x => Math.round(x * 1.02)), 2), peca(prova.metaSeg ? `Ritmo de ${alvo}` : 'Ritmo de prova', b, z.prova, 3), peca('O que sobrar', prova.km - a - b, z.prova.map(x => Math.round(x * 0.98)), 3)]);
}

/* ---------- o plano inteiro, da semana `desde` até a prova ---------- */
function montarAte(ctx, prova, desde) {
  const g = { ...ctx.cfg, prova, semanas: semanaDe(ctx, prova.data) }, fim = g.semanas, sem = volumes(ctx, prova, desde), T = Math.max(1, fim - desde), quer = pede(prova.km), longe = prova.km > 15, alvoTempo = prova.metaSeg ? fmtMeta(prova.metaSeg) : '', alvo = alvoTempo ? `Ritmo de ${alvoTempo}` : 'Ritmo de prova';
  const dez = ritmoDezHoje(ctx), precisa = prova.metaSeg ? 1 - riegel(prova.metaSeg, prova.km, 10) / 10 / dez : 0.04, melhora = Math.max(0, Math.min(precisa, 0.003 * T, 0.07)), final = riegel(dez * (1 - melhora) * 10, 10, prova.km) / prova.km;
  const fase = n => (n - desde) / T, z = n => zonas(dez * (1 - melhora * (fase(n) < 1 / 3 ? 0 : fase(n) < 2 / 3 ? 0.5 : 1)), prova.metaSeg ? prova.metaSeg / prova.km : final);
  /* dois testes no caminho, em semanas leves: mostram se a meta segue de pé */
  const leves = Object.values(sem).filter(s => s.leve && s.n < fim - 1), testes = {}, marcar = (km, onde, de, ate) => { const s = leves.filter(x => !testes[x.n] && fase(x.n) >= de && fase(x.n) <= ate && km + 2.5 <= Math.min(x.tetoLonga, 0.62 * x.total)).sort((a, b) => Math.abs(fase(a.n) - onde) - Math.abs(fase(b.n) - onde))[0]; if (s) testes[s.n] = km; };
  if (longe && T >= 12) marcar(10, 0.78, 0.6, 0.92); if (prova.km >= 8 && T >= 9) marcar(5, 0.45, 0.25, 0.68);
  const recentes = ctx.treinos.filter(t => t.tipo === 'forte' && t.status === 'feito' && difDias(t.data, ctx.hoje) <= 28).length > 1, maior = Math.max(...Object.values(sem).map(s => s.longa)), subidas = Object.values(sem).filter(s => !s.leve && !s.prova), penultima = subidas[subidas.length - 1]?.n;
  let i = 0, duroAntes = [...ctx.treinos].filter(t => semanaDe(ctx, t.data) < desde && TIPOS[t.tipo].forte).map(t => t.data).sort().pop() || ''; const novos = [];
  for (const s of Object.values(sem)) {
    const { n } = s, zn = z(n), dias = diasSemana(ctx, n), ts = [], [ultimoKm] = s.outras.slice(-1), puxa = !s.prova && s.total >= 13 && ultimoKm >= 3.5 && (fase(n) >= 0.3 || recentes);
    const teste = testes[n];
    if (s.prova) s.outras.forEach((km, j) => ts.push(j ? leveDe(km, zn, 'Curta e bem leve. O treino já está feito.') : comPiques(km, zn, 'Soltar as pernas. Os piques são curtos e sem força.')));
    else if (teste) {
      const resto = s.total - teste - 2.5, q = Math.max(1, Math.min(s.outras.length, Math.floor(resto / 2))), km = Math.max(2, Math.min(baixo(resto / q), 0.75 * s.longa));
      for (let j = 1; j <= q; j++) ts.push(j > 1 && j === q ? comPiques(km, zn, 'Só para soltar as pernas antes do teste.') : leveDe(km, zn));
      ts.push(testeDe(teste, zn, prova.metaSeg && Math.floor(riegel(prova.metaSeg, prova.km, teste) * (1 + 0.0045 * (fim - n)) / 5) * 5, alvoTempo));
    } else {
      s.outras.slice(0, -1).forEach(km => ts.push(leveDe(km, zn)));
      const roda = fase(n) < 0.62 ? ['progressivo', 'ritmo', 't400', 'ritmo'] : longe ? ['t800', 'ritmo', 'blocos', 't1000'] : ['t800', 'prova', 't1000', 'ritmo'];
      if (ultimoKm) ts.push(!puxa ? (ts.length || s.longa < 5 ? comPiques : leveDe)(ultimoKm, zn) : forteDe(n === fim - 1 ? 'lembrar' : s.leve ? 'curto' : n === penultima ? 'prova' : roda[i++ % roda.length], ultimoKm, zn, prova, alvo));
      ts.push(longaDe(s.longa, zn, { leve: s.leve, maior: s.longa === maior && n === penultima, alvo, fim: longe && !s.leve && n !== penultima && fase(n) >= 0.62 && s.longa >= 12 && (penultima - n) % 2 ? prova.km > 30 ? 5 : 3 : 0 }));
    }
    /* os dias: a longa e o teste por último, de preferência no fim de semana */
    const vagas = dias.filter(d => d >= ctx.hoje && g.diasLivres.includes(diaSem(d)) && !noDia(ctx.corridas, d).length && (!s.prova || d < soma(prova.data, -1))); while (ts.length > vagas.length) ts.splice(ts.length > 1 ? ts.length - 2 : 0, 1);
    const perto = s.prova || difDias(dias[6], prova.data) < 3 ? prova.data : '', arrumar = () => encaixar(ts, vagas, duroAntes, perto, s.prova ? -1 : ts.length - 1); let ds = arrumar();
    if (!teste) for (const tipo of ['forte', 'longo']) if (ds.colados) { ts.forEach((t, j) => { if (t.tipo === tipo) ts[j] = leveDe(t.km, zn); }); ds = arrumar(); } // sem dia no meio para descansar, o treino puxado vira leve
    ts.forEach((t, j) => novos.push({ ...t, data: ds.dias[j] })); if (s.prova) novos.push({ ...diaDaProva(prova, zn, alvoTempo), data: prova.data });
    duroAntes = novos.filter(t => TIPOS[t.tipo].forte).map(t => t.data).sort().pop() || duroAntes;
  }
  /* os treinos que faltavam dão lugar aos novos, semana por semana, com o mesmo nome no banco */
  const ficam = ctx.treinos.filter(t => t.status !== 'planejado' || (semanaDe(ctx, t.data) < desde && !(t.tipo === 'prova' && t.data >= ctx.hoje))), livres = ctx.treinos.filter(t => !ficam.includes(t)).sort((a, b) => a.data < b.data ? -1 : 1), usados = new Set(ctx.treinos.map(t => t.id));
  const nomeado = novos.sort((a, b) => a.data < b.data ? -1 : 1).map(t => { const doDia = livres.findIndex(v => v.data === t.data), j = doDia < 0 ? livres.findIndex(v => semanaDe(ctx, v.data) === semanaDe(ctx, t.data) && !novos.some(o => o.data === v.data)) : doDia; let id = j < 0 ? `m-${t.data}` : livres.splice(j, 1)[0].id; while (j < 0 && usados.has(id)) id += 'b'; usados.add(id); return { id, ...t }; });
  return { treinos: aparar({ ...ctx, cfg: g, treinos: [...ficam, ...nomeado] }, desde), sem, testes, maior, config: { prova, semanas: fim } };
}

/* ---------- a meta nova ----------
   meta: { nome, km, data, metaSeg }. Sem data, o app escolhe a primeira em que dá para chegar bem. Vale da próxima segunda em diante. */
const proximaSegunda = ctx => Math.max(1, semanaDe(ctx, ctx.hoje) + (diaSem(ctx.hoje) === 1 && !noDia(ctx.corridas, ctx.hoje).length ? 0 : 1));
function novaMeta(ctx, meta, desde = proximaSegunda(ctx)) {
  const g = ctx.cfg, dia = meta.dia ?? [0, 6].find(d => g.diasLivres.includes(d)) ?? Math.max(...g.diasLivres), quer = pede(meta.km), antes = historico(ctx, desde);
  const agora = preverProva(ctx, meta.km)?.seg || null, falta = meta.metaSeg && agora ? 1 - meta.metaSeg / agora : 0, dataDe = n => diasSemana(ctx, n).find(d => diaSem(d) === dia), longaAte = data => Math.max(...Object.values(volumes(ctx, { ...meta, data }, desde, antes)).map(s => s.longa));
  let minima = '', boa = '';
  for (let n = desde + 2; n < desde + 40 && !boa; n++) { const data = dataDe(n), maior = longaAte(data), T = n - desde + 1; if (!minima && maior >= quer.minima) minima = data; if ((maior >= 0.93 * quer.longa && T >= quer.semanas && T >= Math.min(falta, 0.13) / 0.0052) || n === desde + 39) boa = data; } // para baixar o tempo, umas duas semanas a cada 1%, até 25 semanas
  const data = meta.data || boa; if (semanaDe(ctx, data) < desde + 2) return { cedo: dataDe(desde + 2), minima, boa };
  const prova = { nome: meta.nome || nomeProva(meta.km), km: meta.km, data, metaSeg: meta.metaSeg || null }, r = montarAte(ctx, prova, desde), kms = Object.values(r.sem).filter(s => !s.prova).map(s => s.total);
  return { mudancas: diferenca(ctx.treinos, r.treinos), config: r.config, desde, semanas: r.config.semanas - desde + 1, de: kms[0], ate: Math.max(...kms), maior: r.maior, testes: Object.entries(r.testes).map(([n, km]) => ({ n: +n, km })), agora, falta, minima, boa, curto: r.maior < quer.minima };
}
/* As configurações de quem ainda não tem plano. O plano começa na segunda que vem, ou hoje, se hoje é segunda. */
function planoNovo(ctx, livres, semanaKm, longaKm) {
  const falta = (8 - (diaSem(ctx.hoje) || 7)) % 7 || (noDia(ctx.corridas, ctx.hoje).length ? 7 : 0);
  return { inicio: soma(ctx.hoje, falta), semanas: 0, diasLivres: livres, regras: { longaPct: 10, semanaPct: 10, leveCada: 4, descansoMin: 2 }, base: { semanaKm, longaKm }, status: 'ativo', pausa: null };
}
/* O tempo que a pessoa escreveu. "1:55" numa meia maratona é 1h55, e "48" em 10 km são 48 minutos. */
const lerMeta = (texto, km) => { const s = lerTempo(texto), seg = s && s / km < 120 ? s * 60 : s; return seg && seg / km >= 150 && seg / km <= 900 ? seg : null; };
/* A meta nova em palavras, com o que a pessoa precisa saber antes de dizer sim */
function contarMeta(ctx, r, escolheu) {
  const { prova } = r.config, { km, metaSeg: meta } = prova, minutos = s => fmtMeta(Math.round(s / 60) * 60), nome = prova.nome === nomeProva(km) ? prova.nome.toLowerCase() : prova.nome, dif = meta && r.agora ? r.agora - meta : 0, porSemana = r.falta / r.semanas;
  const longe = r.falta > 0.17 || porSemana > 0.0075, atencao = [];
  if (r.curto) atencao.push({ nome: escolheu ? 'Data perto demais' : 'Distância grande demais por agora', texto: `Até lá, a corrida mais longa chega a ${fmtKm(r.maior)} km. Para esta distância, o seguro é chegar a pelo menos ${fmtKm(pede(km).minima)} km. ${r.minima ? `A primeira data segura é ${dataLonga(r.minima)}${dt(r.minima).getFullYear() === dt(ctx.hoje).getFullYear() ? '' : ` de ${dt(r.minima).getFullYear()}`}.` : 'Que tal uma distância menor antes?'}` });
  if (longe) atencao.push({ nome: 'Tempo difícil demais para esta data', texto: `Hoje você faria em cerca de ${minutos(r.agora)}. Até lá, algo perto de ${minutos(r.agora * (1 - Math.min(0.15, 0.005 * r.semanas)))} é mais realista.` });
  const hoje = !r.agora ? meta ? 'Falta uma corrida recente de 3 km ou mais para saber se esse tempo é realista.' : '' : !meta ? `Sem um tempo como meta, o plano prepara você para a distância. Hoje você faria em cerca de ${minutos(r.agora)}.` : longe ? '' : dif <= 0 ? `Hoje você já faria em cerca de ${minutos(r.agora)}. Se quiser um desafio maior, escolha um tempo menor.`
    : `Hoje você faria em cerca de ${minutos(r.agora)}. Baixar ${dif < 90 ? `${Math.round(dif)} segundos` : `${Math.round(dif / 60)} minutos`} em ${r.semanas} semanas ${porSemana > 0.0035 ? 'é ambicioso, mas possível' : 'é um passo realista'}.`;
  const [t, u] = r.testes, testes = u ? `Dois testes no caminho, de ${t.km} e de ${u.km} km, mostram ${meta ? 'se a meta segue de pé' : 'como você está'}.` : t ? `Um teste de ${t.km} km, na semana ${t.n}, mostra ${meta ? 'se a meta segue de pé' : 'como você está'}.` : '';
  const quando = `${dataLonga(prova.data)} de ${dt(prova.data).getFullYear()}`, oque = `${nome}${prova.nome === nomeProva(km) ? '' : `, ${nomeProva(km).toLowerCase()}`}${meta ? ` em ${fmtMeta(meta)}` : ''}`;
  return { atencao, resumo: `Meta nova: ${oque}, dia ${quando}.`, fala: [`${cap(oque)}. Data: ${DIAS[diaSem(prova.data)]}, ${quando}${escolheu ? '' : r.curto ? '' : ', a primeira em que dá para chegar bem'}.`,
    `O plano ${ctx.cfg.prova ? 'muda a partir de' : 'começa em'} ${dataLonga(diasSemana(ctx, r.desde)[0])}. São ${r.semanas} semanas, de ${fmtKm(r.de)} a ${fmtKm(r.ate)} km por semana, e a corrida mais longa tem ${fmtKm(r.maior)} km.`, [hoje, testes].filter(Boolean).join(' ')].filter(Boolean).join('\n') };
}
/* ---------- volta de uma pausa ----------
   Até 6 dias parado, o plano segue de onde está e o que passou fica como perdido. Depois disso, a volta é aos poucos e dura cerca do tempo
   parado: começa na metade do que a pessoa corria (um terço, se parou mais de um mês), só com corridas leves, e o plano continua de onde parou,
   mais para a frente. Se parou mais de quatro semanas, só empurrar não basta: o plano chegaria à meta com corridas curtas demais. Aí o resto é
   montado de novo, com a mesma meta. Se a data ficou perto demais, ela passa para a primeira segura. */
function voltar(ctx) {
  const g = ctx.cfg, desde = g.pausa?.desde || ctx.hoje, feitas = ctx.corridas.filter(k => k.km && k.data <= ctx.hoje).sort(porDia), ultima = feitas[feitas.length - 1]?.data || desde;
  const parado = difDias(ultima, ctx.hoje), faltam = ctx.treinos.filter(t => t.status === 'planejado' && t.data >= desde).sort(porDia), livre = { status: 'ativo', pausa: null };
  if (parado <= 6 || !faltam.length) {
    const nova = ctx.treinos.map(t => faltam.includes(t) && t.data < ctx.hoje && t.tipo !== 'prova' ? { ...t, status: 'perdido', motivo: 'Pausa' } : t);
    return { parado, mudancas: diferenca(ctx.treinos, aparar({ ...ctx, treinos: nova })), config: livre, voltando: 0, adiou: 0 };
  }
  const nParou = semanaDe(ctx, faltam[0].data), agora = semanaDe(ctx, ctx.hoje), livresDe = n => diasSemana(ctx, n).filter(d => d >= ctx.hoje && g.diasLivres.includes(diaSem(d))), refazer = parado > 28, perda = parado <= 28 ? 1 : parado <= 56 ? 0.85 : 0.7;
  const inicio = livresDe(agora).length > 1 ? agora : agora + 1, voltando = Math.min(8, Math.round(parado / 7));
  const antes = naBase(ctx, nParou) ? g.base : {}, corria = Math.max(antes.semanaKm || 0, ...[0, 1, 2, 3, 4].map(i => kmFeito(ctx, semanaDe(ctx, desde) - i))) || kmPlanejado(ctx, nParou);
  const maior = Math.max(antes.longaKm || 0, ...feitas.filter(k => difDias(k.data, desde) <= 30).map(k => k.km)) || corria / 2, base = { semanaKm: decimo(corria * perda), longaKm: decimo(maior * perda), de: inicio, ate: inicio + voltando }, volta = [], comeco = refazer ? 0.35 : 0.5;
  for (let i = 0; i < voltando; i++) {
    const km = base.semanaKm * (comeco + (0.85 - comeco) * (voltando > 1 ? i / (voltando - 1) : 0.3)), dias = livresDe(inicio + i), q = Math.min(dias.length, km < 6 ? 2 : 3), fatias = [[], [1], [0.45, 0.55], [0.3, 0.3, 0.4]][q];
    fatias.forEach((f, j) => { const data = dias[q > 1 ? Math.round(j * (dias.length - 1) / (q - 1)) : 0]; volta.push({ id: `v-${data}`, ...corridaLeve(ctx, data, Math.max(1.5, decimo(km * f)), 'Volta aos poucos: corra solto e, se precisar, caminhe um pouco.') }); });
  }
  const { prova } = g, pronto = (treinos, config, adiou, resto) => ({ parado, voltando, adiou, mudancas: diferenca(ctx.treinos, treinos), config: { ...livre, base, ...config }, ...resto });
  if (!refazer) {
    /* a última semana da volta vale pela semana em que o plano parou, a não ser que nela houvesse um teste ou a prova */
    const daParada = faltam.filter(t => semanaDe(ctx, t.data) === nParou), trocar = !daParada.some(t => t.tipo === 'prova' || /teste/i.test(t.titulo)), adiou = Math.max(0, inicio + voltando - nParou - (trocar ? 1 : 0));
    const nova = ctx.treinos.filter(t => !trocar || !daParada.includes(t)).map(t => faltam.includes(t) ? { ...t, data: soma(t.data, adiou * 7) } : t), config = { semanas: g.semanas + adiou, prova: { ...prova, data: soma(prova.data, adiou * 7) } };
    return pronto(aparar({ ...ctx, cfg: { ...g, ...livre, base, ...config }, treinos: [...nova, ...volta] }), config, adiou);
  }
  const c = { ...ctx, cfg: { ...g, ...livre, base: null }, perda: parado <= 56 ? 1.04 : 1.07, treinos: aparar({ ...ctx, cfg: { ...g, ...livre, base, semanas: inicio + voltando - 1 }, treinos: [...ctx.treinos.filter(t => !faltam.includes(t)), ...volta] }) }; // perda: o ritmo também cai numa pausa longa
  const { minima, boa } = novaMeta(c, { ...prova, data: null, dia: diaSem(prova.data) }, inicio + voltando), segura = minima || boa, m = novaMeta(c, { ...prova, data: prova.data > segura ? prova.data : segura }, inicio + voltando);
  return pronto(aplicar(c.treinos, m.mudancas), m.config, Math.round(difDias(prova.data, m.config.prova.data) / 7), { refeito: { semanas: m.semanas, ate: m.ate } });
}
if (typeof module !== 'undefined') module.exports = { voltar, pede, nomeProva, montarAte, novaMeta, planoNovo, lerMeta, contarMeta };
