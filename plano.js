/* Mudanças no plano: como uma proposta é guardada e conferida, a rotina nova, que mexe no plano inteiro. Funções puras,
   como as de regras.js: recebem ctx = { cfg, treinos, corridas, hoje } e devolvem a proposta. Quem mostra e salva é telas.js. */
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
  const depois = { ...ctx, cfg: { ...ctx.cfg, ...config }, treinos: aplicar(ctx.treinos, mudancas) }, saida = [], primeira = Math.min(...mudancas.flatMap(m => [m.antes, m.depois]).filter(x => x?.data).map(x => semanaDe(ctx, x.data)));
  for (let n = Math.max(1, semanaDe(depois, ctx.hoje)); n <= depois.cfg.semanas; n++) {
    const antes = config?.semanas && n >= primeira ? [] : conferir(ctx, n); // plano novo: as semanas dele têm de caber por si, não só não piorar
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
/* O melhor dia para cada treino. duroAntes: o último treino puxado antes destes. longa: qual deles prefere o fim de semana.
   colados: não houve jeito, e dois puxados ficaram em dias seguidos. */
function encaixar(ts, vagas, duroAntes, prova, longa) {
  const fimDeSemana = vagas.some(d => diaSem(d) % 6 === 0), juntos = l => l.filter((d, i) => i && difDias(l[i - 1], d) < 2).length, duros = ds => [duroAntes, ...ts.flatMap((t, i) => TIPOS[t.tipo].forte ? [ds[i]] : []), prova].filter(Boolean).sort();
  const custo = ds => juntos(duros(ds)) * 100 + juntos([...ds].sort()) * 2 + ts.reduce((a, t, i) => a + (t.data ? Math.abs(difDias(t.data, ds[i])) : 0) + (i === longa && fimDeSemana && diaSem(ds[i]) % 6 ? 40 : 0) + ds.slice(0, i).filter(d => d > ds[i]).length * 4, 0);
  const dias = arranjos(ts.length, vagas).map(ds => [custo(ds), ds]).sort((a, b) => a[0] - b[0])[0][1]; return { dias, colados: juntos(duros(dias)) > 0 };
}
function novaRotina(ctx, livres) {
  const novos = new Map(ctx.treinos.map(t => [t.id, t])), valor = t => ({ leve: 0, forte: 1, longo: 2 }[t.tipo] ?? 3) * 100 + t.km;
  const desde = Math.max(1, semanaDe(ctx, ctx.hoje) + (diaSem(ctx.hoje) === 1 ? 0 : 1)); let sairam = 0, duroAntes = '';
  for (let n = desde; n <= ctx.cfg.semanas; n++) {
    const dias = diasSemana(ctx, n), prova = ctx.treinos.find(t => t.tipo === 'prova' && dias.includes(t.data)), daqui = ctx.treinos.filter(t => dias.includes(t.data) && t.status === 'planejado' && t !== prova).sort(porDia);
    const vagas = dias.filter(d => d >= ctx.hoje && livres.includes(diaSem(d)) && (!prova || d < prova.data) && !noDia(ctx.corridas, d).length);
    while (daqui.length > vagas.length) { const sai = daqui.reduce((a, t) => valor(t) < valor(a) ? t : a); daqui.splice(daqui.indexOf(sai), 1); novos.delete(sai.id); sairam++; }
    if (!daqui.length) continue;
    const { dias: melhor, colados } = encaixar(daqui, vagas, duroAntes, prova?.data, daqui.findIndex(t => t.tipo === 'longo'));
    /* sem dia no meio para descansar, o treino forte vira leve */
    daqui.forEach((t, i) => novos.set(t.id, colados && t.tipo === 'forte' ? { ...t, ...corridaLeve(ctx, melhor[i], t.km, 'Num ritmo em que dá para conversar.') } : { ...t, data: melhor[i] }));
    duroAntes = [...daqui.map(t => novos.get(t.id)), ...(prova ? [prova] : [])].filter(t => TIPOS[t.tipo].forte).map(t => t.data).sort().pop() || duroAntes;
  }
  const mudancas = diferenca(ctx.treinos, aparar({ ...ctx, treinos: [...novos.values()] }));
  return { mudancas, sairam, desde, config: { diasLivres: livres } };
}
const emOrdem = dias => [...dias].sort((a, b) => (a || 7) - (b || 7)), osDias = dias => { const nomes = emOrdem(dias).map(d => DIAS[d]); return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`; }; // de segunda a domingo
const contarRotina = (ctx, r) => { const quais = osDias(r.config.diasLivres); return { resumo: `Rotina nova: ${quais}.`, fala: !r.mudancas.length ? 'Nenhum treino precisa mudar de dia. O plano fica igual.'
  : `Os treinos passam para ${quais}, a partir de ${dataLonga(diasSemana(ctx, r.desde)[0])}. ${r.sairam ? `Como sobram menos dias, ${r.sairam === 1 ? 'uma corrida leve sai' : `${r.sairam} corridas leves saem`} do plano, e algumas das outras encolhem para caber nos limites.` : 'O km de cada semana não muda.'}` }; };

if (typeof module !== 'undefined') module.exports = { diferenca, aplicar, conferirProposta, venceu, aparar, corridaLeve, encaixar, ritmoLeve, porDia, decimo, novaRotina, contarRotina, emOrdem, osDias, igual };
