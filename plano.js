/* Mudanças no plano: como uma proposta é guardada e conferida, e as que mexem no plano inteiro (rotina nova e volta de uma pausa).
   Funções puras, como as de regras.js: recebem ctx = { cfg, treinos, corridas, hoje } e devolvem a proposta. Quem mostra e salva é telas.js. */
if (typeof module !== 'undefined') Object.assign(globalThis, require('./regras.js'));

/* ---------- a proposta: [{ id, antes, depois }] ----------
   depois só tem os campos que mudam, e antes diz como eles estavam. Treino novo: antes é null. Treino que sai: depois é null. */
const NOTAR = ['data', 'km', 'status', 'titulo', 'tipo']; // sempre em antes: dizem se o treino ainda é o mesmo de quando a proposta foi feita
const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const pegar = (t, campos) => Object.fromEntries(campos.map(k => [k, t[k] ?? null]));
function diferenca(antes, depois) {
  const novos = new Map(depois.map(t => [t.id, t])), velhos = new Set(antes.map(t => t.id)), sem = ({ id, ...t }) => t;
  return [...antes.flatMap(t => {
    const n = novos.get(t.id); if (!n) return [{ id: t.id, antes: sem(t), depois: null }];
    const campos = Object.keys(n).filter(k => k !== 'id' && !igual(n[k], t[k]));
    return campos.length ? [{ id: t.id, antes: pegar(t, [...new Set([...NOTAR, ...campos])]), depois: pegar(n, campos) }] : [];
  }), ...depois.filter(t => !velhos.has(t.id)).map(t => ({ id: t.id, antes: null, depois: sem(t) }))];
}
const aplicar = (treinos, mudancas) => [...treinos.flatMap(t => { const m = mudancas.find(x => x.id === t.id); return !m ? [t] : m.depois ? [{ ...t, ...m.depois }] : []; }),
  ...mudancas.filter(m => !m.antes).map(m => ({ id: m.id, ...m.depois }))];

/* O que passa dos limites por causa da proposta, desta semana até o fim do plano: menos km agora também baixa o limite das semanas seguintes. */
function conferirProposta(ctx, mudancas, config) {
  const depois = { ...ctx, cfg: { ...ctx.cfg, ...config }, treinos: aplicar(ctx.treinos, mudancas) }, saida = [];
  for (let n = Math.max(1, semanaDe(depois, ctx.hoje)); n <= depois.cfg.semanas; n++) {
    const antes = config?.semanas ? [] : conferir(ctx, n);
    for (const x of conferir(depois, n)) { const a = antes.find(y => y.id === x.id); if (!x.ok && (!a || a.ok || x.passa > a.passa + 0.05)) saida.push({ nome: x.nome, texto: `Semana ${n}: ${x.texto}` }); }
  }
  const abertos = depois.treinos.filter(t => t.status === 'planejado' && t.data >= ctx.hoje), dois = abertos.find(t => mudancas.some(m => m.id === t.id && m.depois?.data) && abertos.some(o => o.id !== t.id && o.data === t.data));
  if (dois) saida.push({ nome: 'Um treino por dia', texto: `${cap(dataCurta(dois.data))} já tem outro treino.` });
  return saida;
}
/* A proposta ainda vale? Não, se um dos treinos mudou depois dela ou se o dia já passou. */
const venceu = (ctx, mudancas) => mudancas.some(m => {
  const t = ctx.treinos.find(x => x.id === m.id); if (!m.antes) return !!t || m.depois.data < ctx.hoje;
  return !t || ['data', 'km', 'status'].some(k => !igual(t[k], m.antes[k])) || (m.depois?.data && m.depois.data < ctx.hoje);
});

/* ---------- peças ---------- */
const porDia = (a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : 0;
const decimo = x => Math.round(x * 10) / 10;
const ritmoLeve = (ctx, data) => partePrincipal([...ctx.treinos].filter(t => t.tipo === 'leve').sort((a, b) => Math.abs(difDias(a.data, data)) - Math.abs(difDias(b.data, data)))[0] || {})?.ritmo || [420, 460];
const corridaLeve = (ctx, data, km, objetivo) => ({ data, tipo: 'leve', titulo: 'Corrida leve', km, partes: [{ nome: 'Corrida leve', km, ritmo: ritmoLeve(ctx, data), esforco: 2 }], objetivo, status: 'planejado', corridaId: null });
/* Encolhe os treinos até caberem nos limites, semana por semana, porque cada uma serve de limite para as seguintes. Também abre uma semana
   leve quando já se passaram três sem nenhuma. Se ainda assim não couber, fica como está, e conferirProposta acusa. de: a primeira semana em que pode mexer. */
function encolher(ctx, t, km) {
  if (km >= t.km) return; km = Math.max(1.5, Math.floor(km * 10 + 0.01) / 10);
  if (/teste/i.test(t.titulo)) { // a distância do teste não muda: encolhem o aquecimento e a volta à calma. Se nem assim couber, o teste fica para outra vez
    const faceis = t.partes.filter(p => p.esforco === 1), k = 1 - (t.km - km) / (somaKm(faceis) || 1), partes = t.partes.map(p => faceis.includes(p) ? { ...p, km: Math.min(p.km, Math.max(0.5, Math.floor(p.km * k * 10) / 10)) } : p), total = decimo(partes.reduce((a, p) => a + kmParte(p), 0));
    Object.assign(t, total <= km + 0.05 ? { partes, km: total } : { ...corridaLeve(ctx, t.data, km, 'O teste fica para outra vez: o corpo ainda está voltando.'), tipo: 'longo', titulo: 'Corrida longa' }); return;
  }
  const partes = ajustarPartes(t, t.tipo, km, null);
  Object.assign(t, partes.length < t.partes.length ? { ...corridaLeve(ctx, t.data, km, t.objetivo), status: t.status, corridaId: t.corridaId } : { km, partes });
}
function aparar(ctx, de = 1) {
  const c = { ...ctx, treinos: ctx.treinos.map(t => ({ ...t })) };
  for (let n = Math.max(de, semanaDe(c, c.hoje)); n <= c.cfg.semanas; n++) {
    const dias = diasSemana(c, n), daqui = c.treinos.filter(t => dias.includes(t.data) && t.data >= c.hoje && t.status === 'planejado' && t.tipo !== 'prova'), falha = id => conferir(c, n).find(r => r.id === id && !r.ok); if (!daqui.length) continue;
    const longo = daqui.find(t => t.tipo === 'longo'), outros = daqui.filter(t => t !== longo), dividir = k => { if (k < 1) daqui.forEach(t => encolher(c, t, t.km * k)); };
    const vesperas = c.treinos.some(t => t.tipo === 'prova' && semanaDe(c, t.data) === n + 1) && !semanaLeve(c, n); // antes da prova, a semana é sempre leve
    if (vesperas || falha('leve')) dividir(0.8 * kmPlanejado(c, n - 1) / kmPlanejado(c, n));
    for (let vez = 0, x; vez < 8 && (x = falha('longa') || falha('semana')); vez++) {
      if (x.id === 'longa') { const t = daqui.reduce((a, k) => k.km > a.km ? k : a); encolher(c, t, t.km - x.passa); if (t === longo) outros.forEach(k => encolher(c, k, 0.8 * t.km)); continue; }
      const cabe = somaKm(daqui) - x.passa; if (!longo || !outros.length) { dividir(cabe / somaKm(daqui)); continue; }
      encolher(c, longo, Math.max(0.45 * cabe, cabe - somaKm(outros))); const k = (cabe - longo.km) / somaKm(outros); if (k < 1) outros.forEach(t => encolher(c, t, t.km * k)); // o longo encolhe por último
    }
  }
  return c.treinos;
}

/* ---------- rotina nova ----------
   Cada treino que falta vai para um dos novos dias livres, a partir da próxima segunda. O longo prefere o fim de semana, e dois puxados
   não ficam em dias seguidos. Se há menos dias do que treinos, sai primeiro a corrida leve mais curta. */
const arranjos = (quantos, dias) => !quantos ? [[]] : dias.flatMap((d, i) => arranjos(quantos - 1, dias.filter((_, j) => j !== i)).map(r => [d, ...r]));
function novaRotina(ctx, livres) {
  const novos = new Map(ctx.treinos.map(t => [t.id, t])), valor = t => ({ leve: 0, forte: 1, longo: 2 }[t.tipo] ?? 3) * 100 + t.km, fimDeSemana = livres.some(d => d % 6 === 0);
  const desde = Math.max(1, semanaDe(ctx, ctx.hoje) + (diaSem(ctx.hoje) === 1 ? 0 : 1)); let sairam = 0, duroAntes = '';
  for (let n = desde; n <= ctx.cfg.semanas; n++) {
    const dias = diasSemana(ctx, n), prova = ctx.treinos.find(t => t.tipo === 'prova' && dias.includes(t.data)), daqui = ctx.treinos.filter(t => dias.includes(t.data) && t.status === 'planejado' && t !== prova).sort(porDia);
    const vagas = dias.filter(d => d >= ctx.hoje && livres.includes(diaSem(d)) && (!prova || d < prova.data) && !noDia(ctx.corridas, d).length);
    while (daqui.length > vagas.length) { const sai = daqui.reduce((a, t) => valor(t) < valor(a) ? t : a); daqui.splice(daqui.indexOf(sai), 1); novos.delete(sai.id); sairam++; }
    if (!daqui.length) continue;
    const duros = ds => [duroAntes, ...daqui.flatMap((t, i) => TIPOS[t.tipo].forte ? [ds[i]] : []), prova?.data || ''].filter(Boolean).sort(), colados = l => l.filter((d, i) => i && difDias(l[i - 1], d) < 2).length;
    const custo = ds => colados(duros(ds)) * 100 + colados([...ds].sort()) * 2 + daqui.reduce((a, t, i) => a + Math.abs(difDias(t.data, ds[i])) + (t.tipo === 'longo' && fimDeSemana && diaSem(ds[i]) % 6 ? 40 : 0) + ds.slice(0, i).filter(d => d > ds[i]).length * 4, 0);
    const melhor = arranjos(daqui.length, vagas).map(ds => [custo(ds), ds]).sort((a, b) => a[0] - b[0])[0][1];
    daqui.forEach((t, i) => novos.set(t.id, { ...t, data: melhor[i] }));
    /* sem dia no meio para descansar, o treino forte vira leve */
    if (colados(duros(melhor))) daqui.forEach((t, i) => { if (t.tipo === 'forte') novos.set(t.id, { ...t, ...corridaLeve(ctx, melhor[i], t.km, 'Num ritmo em que dá para conversar.') }); });
    duroAntes = duros(melhor).filter(d => novos.size && [...novos.values()].some(t => t.data === d && TIPOS[t.tipo].forte)).pop() || duroAntes;
  }
  const mudancas = diferenca(ctx.treinos, aparar({ ...ctx, treinos: [...novos.values()] }));
  return { mudancas, sairam, desde, config: { diasLivres: livres } };
}

/* ---------- volta de uma pausa ----------
   Até 6 dias parado, o plano segue de onde está e o que passou fica como perdido. Depois disso, a volta é aos poucos e dura cerca do tempo
   parado: começa na metade do que a pessoa corria (um terço, se parou mais de um mês), só com corridas leves, e o plano continua
   de onde parou, mais para a frente. */
function voltaDaPausa(ctx) {
  const g = ctx.cfg, desde = g.pausa?.desde || ctx.hoje, feitas = ctx.corridas.filter(k => k.km && k.data <= ctx.hoje).sort(porDia), ultima = feitas[feitas.length - 1]?.data || desde;
  const parado = difDias(ultima, ctx.hoje), faltam = ctx.treinos.filter(t => t.status === 'planejado' && t.data >= desde).sort(porDia), livre = { status: 'ativo', pausa: null };
  if (parado <= 6 || !faltam.length) {
    const nova = ctx.treinos.map(t => faltam.includes(t) && t.data < ctx.hoje && t.tipo !== 'prova' ? { ...t, status: 'perdido', motivo: 'Pausa' } : t);
    return { parado, mudancas: diferenca(ctx.treinos, aparar({ ...ctx, treinos: nova })), config: livre, voltando: 0, adiou: 0 };
  }
  const nParou = semanaDe(ctx, faltam[0].data), agora = semanaDe(ctx, ctx.hoje), livresDe = n => diasSemana(ctx, n).filter(d => d >= ctx.hoje && g.diasLivres.includes(diaSem(d)));
  /* a última semana da volta vale pela semana em que o plano parou, a não ser que nela houvesse um teste ou a prova */
  const daParada = faltam.filter(t => semanaDe(ctx, t.data) === nParou), trocar = !daParada.some(t => t.tipo === 'prova' || /teste/i.test(t.titulo)), perda = parado <= 28 ? 1 : parado <= 56 ? 0.85 : 0.7;
  const inicio = livresDe(agora).length > 1 ? agora : agora + 1, voltando = Math.min(8, Math.round(parado / 7)), adiou = Math.max(0, inicio + voltando - nParou - (trocar ? 1 : 0));
  const antes = naBase(ctx, nParou) ? g.base : {}, corria = Math.max(antes.semanaKm || 0, ...[0, 1, 2, 3, 4].map(i => kmFeito(ctx, semanaDe(ctx, desde) - i))) || kmPlanejado(ctx, nParou);
  const maior = Math.max(antes.longaKm || 0, ...feitas.filter(k => difDias(k.data, desde) <= 30).map(k => k.km)) || corria / 2, base = { semanaKm: decimo(corria * perda), longaKm: decimo(maior * perda), de: inicio, ate: inicio + voltando };
  const nova = ctx.treinos.filter(t => !trocar || !daParada.includes(t)).map(t => faltam.includes(t) ? { ...t, data: soma(t.data, adiou * 7) } : t), comeco = parado <= 28 ? 0.5 : 0.35;
  for (let i = 0; i < voltando; i++) {
    const km = base.semanaKm * (comeco + (0.85 - comeco) * (voltando > 1 ? i / (voltando - 1) : 0.3)), dias = livresDe(inicio + i), q = Math.min(dias.length, km < 6 ? 2 : 3), fatias = [[], [1], [0.45, 0.55], [0.3, 0.3, 0.4]][q];
    fatias.forEach((f, j) => { const data = dias[q > 1 ? Math.round(j * (dias.length - 1) / (q - 1)) : 0]; nova.push({ id: `v-${data}`, ...corridaLeve(ctx, data, Math.max(1.5, decimo(km * f)), 'Volta aos poucos: corra solto e, se precisar, caminhe um pouco.') }); });
  }
  const config = { ...livre, semanas: g.semanas + adiou, prova: { ...g.prova, data: soma(g.prova.data, adiou * 7) }, base };
  return { parado, mudancas: diferenca(ctx.treinos, aparar({ ...ctx, cfg: { ...g, ...config }, treinos: nova })), config, voltando, adiou };
}
if (typeof module !== 'undefined') module.exports = { diferenca, aplicar, conferirProposta, venceu, aparar, corridaLeve, novaRotina, voltaDaPausa };
