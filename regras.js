/* Datas, formatos e regras fixas de segurança. Funções puras: não mexem na tela nem nos dados. */

const TIPOS = {
  leve:  { nome: 'Leve',  forte: false },
  forte: { nome: 'Forte', forte: true },
  longo: { nome: 'Longo', forte: true },
  prova: { nome: 'Prova', forte: true },
};
const SENT = { facil: 'Fácil', bom: 'Bom', dificil: 'Difícil' };
const FORCA = { leve: 'leve', media: 'média', forte: 'forte' };
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const DIAS3 = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/* ---------- datas, sempre no dia local do aparelho ---------- */
const doisDig = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${doisDig(d.getMonth() + 1)}-${doisDig(d.getDate())}`;
const dt = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const soma = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
const difDias = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
const diaSem = s => dt(s).getDay();
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const dataCurta = s => `${DIAS[diaSem(s)]}, ${dt(s).getDate()} ${MESES[dt(s).getMonth()].slice(0, 3)}`;
const dataMini = s => `${DIAS3[diaSem(s)]}, ${doisDig(dt(s).getDate())}/${doisDig(dt(s).getMonth() + 1)}`;
const dataLonga = s => `${dt(s).getDate()} de ${MESES[dt(s).getMonth()]}`;
const intervalo = (a, b) => dt(a).getMonth() === dt(b).getMonth()
  ? `${dt(a).getDate()} a ${dataLonga(b)}` : `${dataLonga(a)} a ${dataLonga(b)}`;

/* ---------- números ---------- */
const fmtKm = (n, casas = 1) => n == null ? '–' : (Math.round(n * 10 ** casas) / 10 ** casas).toLocaleString('pt-BR', { maximumFractionDigits: casas });
const fmtTempo = s => {
  s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
  return h ? `${h}:${doisDig(m)}:${doisDig(r)}` : `${m}:${doisDig(r)}`;
};
const fmtRitmo = s => fmtTempo(s);
const horas = s => `${Math.floor(s / 3600)}h${doisDig(Math.round(s % 3600 / 60))}`;
const fmtMeta = s => s % 60 ? fmtTempo(s) : s >= 3600 ? horas(s) : `${s / 60} min`; // 1h55, 48 min ou 24:30
const fmtFaixa = r => !r ? '' : r[0] === r[1] ? fmtRitmo(r[0]) : `${fmtRitmo(r[0])} a ${fmtRitmo(r[1])}`;
const lerKm = t => { const n = parseFloat(String(t).replace(/\s/g, '').replace(',', '.')); return n > 0 && n < 200 ? n : null; };
/* "4530" vira 45:30 e "13530" vira 1:35:30: o teclado de números do iPhone não tem dois-pontos */
const mascaraTempo = t => {
  const d = String(t).replace(/\D/g, '').replace(/^0+/, '').slice(0, 6);
  if (!d) return '';
  const s = d.padStart(3, '0');
  return [s.slice(0, -4), s.slice(-4, -2), s.slice(-2)].filter(Boolean).join(':');
};
const lerTempo = t => {
  const p = String(t).split(':').map(Number);
  if (p.length < 2 || p.some(isNaN) || p.slice(1).some(x => x > 59)) return null;
  return p.reduce((a, x) => a * 60 + x, 0) || null;
};

/* ---------- treinos ---------- */
const kmParte = p => (p.vezes || 1) * (p.km + (p.pausaKm || 0));
const segParte = p => (p.vezes || 1) * (p.km * (p.ritmo[0] + p.ritmo[1]) / 2 + (p.pausaKm || 0) * 480);
const segTreino = t => (t.partes || []).reduce((a, p) => a + (p.ritmo ? segParte(p) : 0), 0);
/* a faixa de ritmo que resume o treino é a da parte mais exigente */
const partePrincipal = t => (t.partes || []).reduce((m, p) => !m || p.esforco > m.esforco || (p.esforco === m.esforco && kmParte(p) > kmParte(m)) ? p : m, null);
const ritmoDe = c => c.km && c.seg ? c.seg / c.km : null;
/* As partes de um treino que mudou de km ou de ritmo: cresce ou encolhe a maior parte sem tiros, e o ritmo novo vale para a parte principal.
   Se o tipo mudou ou não sobra parte para encolher, o treino vira uma corrida contínua. */
function ajustarPartes(velho, tipo, km, ritmo) {
  const partes = velho?.tipo === tipo ? (velho.partes || []).map(p => ({ ...p })) : [], dif = partes.length ? km - velho.km : 0;
  const maior = partes.filter(p => !p.vezes).sort((a, b) => b.km - a.km)[0], pr = partePrincipal({ partes });
  if (ritmo && pr) pr.ritmo = ritmo;
  if (partes.length && !dif) return partes;
  if (maior && maior.km + dif >= 0.4) { maior.km = Math.round((maior.km + dif) * 100) / 100; return partes; }
  return [{ nome: tipo === 'forte' ? 'No ritmo' : 'Corrida contínua', km, ritmo: ritmo || [420, 460], esforco: tipo === 'forte' ? 3 : 2 }];
}

/* ---------- semanas do plano ----------
   ctx = { cfg, treinos: [{id, ...}], corridas: [{id, ...}], hoje } */
const semanaDe = (ctx, data) => Math.floor(difDias(ctx.cfg.inicio, data) / 7) + 1;
const inicioSemana = (ctx, n) => soma(ctx.cfg.inicio, (n - 1) * 7);
const diasSemana = (ctx, n) => Array.from({ length: 7 }, (_, i) => soma(inicioSemana(ctx, n), i));
const noDia = (lista, d) => lista.filter(x => x.data === d);
const somaKm = l => l.reduce((a, x) => a + (x.km || 0), 0);

const kmPlanejado = (ctx, n) => { const d = diasSemana(ctx, n); return somaKm(ctx.treinos.filter(t => d.includes(t.data))); };
const kmFeito = (ctx, n) => { const d = diasSemana(ctx, n); return somaKm(ctx.corridas.filter(c => d.includes(c.data))); };
const semanaLeve = (ctx, n) => n > 1 && kmPlanejado(ctx, n) > 0 && kmPlanejado(ctx, n) <= 0.85 * kmPlanejado(ctx, n - 1);

/* O que vale para um dia: o que foi corrido, ou o que falta correr de hoje em diante */
function cargaDia(ctx, d) {
  const feitas = noDia(ctx.corridas, d).filter(c => c.km);
  if (feitas.length || d < ctx.hoje) return feitas.map(c => ({ km: c.km, tipo: (ctx.treinos.find(t => t.id === c.treinoId) || {}).tipo || 'leve' }));
  return noDia(ctx.treinos, d).filter(t => t.status !== 'perdido').map(t => ({ km: t.km, tipo: t.tipo }));
}
const cargaSemana = (ctx, n) => diasSemana(ctx, n).reduce((a, d) => a + somaKm(cargaDia(ctx, d).filter(x => x.tipo !== 'prova')), 0);
function maiorAntes(ctx, data, dias = 30) {
  let m = 0;
  for (let i = 1; i <= dias; i++) for (const x of cargaDia(ctx, soma(data, -i))) m = Math.max(m, x.km);
  return m;
}

/* config.base é o que o corpo já aguentava antes do plano, ou antes de uma pausa. Vale da semana `de` até a `ate`: sem isso, as 4 primeiras. */
const naBase = (ctx, n) => { const b = ctx.cfg.base; return !!b && n >= (b.de || 1) && n <= (b.ate || 4); };
/* a semana em que o corpo se recupera: leve no plano, parada, ou das primeiras depois de uma pausa */
const alivio = (ctx, n) => semanaLeve(ctx, n) || (n > 1 && !cargaSemana(ctx, n)) || (!!ctx.cfg.base?.de && naBase(ctx, n) && cargaSemana(ctx, n) <= 0.85 * ctx.cfg.base.semanaKm);

/* As quatro regras do fluxograma: corrida longa, km da semana, semana leve e descanso. passa: quantos km estão acima do limite */
function conferir(ctx, n) {
  const r = ctx.cfg.regras, base = naBase(ctx, n) ? ctx.cfg.base : {}, dias = diasSemana(ctx, n), saida = [];
  const doPlano = ctx.treinos.filter(t => dias.includes(t.data) && t.status !== 'perdido');

  const longo = doPlano.filter(t => t.tipo !== 'prova').sort((a, b) => b.km - a.km)[0];
  if (longo) {
    const antes = Math.max(maiorAntes(ctx, longo.data), base.longaKm || 0);
    const teto = antes * (1 + r.longaPct / 100);
    saida.push({ id: 'longa', nome: 'Corrida longa', ok: !antes || longo.km <= teto + 0.05, passa: antes ? longo.km - teto : 0,
      texto: `${fmtKm(longo.km)} km. O limite é ${fmtKm(teto)} km, ${r.longaPct}% acima da maior dos 30 dias antes.` });
  }

  const total = cargaSemana(ctx, n);
  let ref = base.semanaKm || 0;
  for (let i = Math.max(1, n - 4); i < n; i++) ref = Math.max(ref, cargaSemana(ctx, i));
  const tetoSem = ref * (1 + r.semanaPct / 100);
  if (total) saida.push({ id: 'semana', nome: 'Km da semana', ok: !ref || total <= tetoSem + 0.05, passa: ref ? total - tetoSem : 0,
    texto: `${fmtKm(total)} km. O limite é ${fmtKm(tetoSem)} km, ${r.semanaPct}% acima da maior das 4 semanas antes.` });

  let prox = n; while (prox <= ctx.cfg.semanas && !alivio(ctx, prox)) prox++;
  let ult = n; while (ult > 0 && !alivio(ctx, ult)) ult--;
  const semAlivio = n - ult;
  saida.push({ id: 'leve', nome: 'Semana leve', ok: semAlivio < r.leveCada,
    texto: ult === n ? 'Esta semana é leve, para o corpo se recuperar.'
      : prox <= ctx.cfg.semanas ? `A próxima é a semana ${prox}. Uma a cada ${r.leveCada}, no máximo.` : `Não há outra semana leve até a prova.` });

  const comCorrida = dias.filter(d => cargaDia(ctx, d).length || noDia(doPlano, d).length);
  const forteEm = d => cargaDia(ctx, d).some(x => TIPOS[x.tipo]?.forte) || noDia(ctx.treinos, d).some(t => t.status === 'planejado' && d >= ctx.hoje && TIPOS[t.tipo]?.forte);
  const colados = [];
  for (let i = -1; i < 7; i++) { const a = soma(dias[0], i), b = soma(a, 1); if (forteEm(a) && forteEm(b)) colados.push([a, b]); }
  const folgas = 7 - comCorrida.length;
  saida.push({ id: 'descanso', nome: 'Descanso', ok: folgas >= r.descansoMin && !colados.length,
    texto: colados.length ? `Dois treinos puxados seguidos: ${DIAS[diaSem(colados[0][0])]} e ${DIAS[diaSem(colados[0][1])]}.`
      : `${folgas} ${folgas === 1 ? 'dia' : 'dias'} sem correr. O mínimo é ${r.descansoMin}, sem treinos puxados em dias seguidos.` });
  return saida;
}

/* Confere uma mudança antes de salvar. mudar(lista) devolve a lista de treinos já alterada.
   Só devolve o que passa a falhar por causa da mudança. */
function conferirMudanca(ctx, mudar, datas) {
  const depois = { ...ctx, treinos: mudar(ctx.treinos.map(t => ({ ...t }))) };
  const semanas = [...new Set(datas.map(d => semanaDe(ctx, d)))].filter(n => n >= 1 && n <= ctx.cfg.semanas);
  return semanas.flatMap(n => {
    const antes = conferir(ctx, n);
    return conferir(depois, n).filter(x => !x.ok && (antes.find(a => a.id === x.id) || { ok: true }).ok);
  });
}

/* Tempo de prova pela melhor corrida dos últimos 60 dias (fórmula de Riegel) */
function preverProva(ctx, km) {
  const desde = soma(ctx.hoje, -60);
  return ctx.corridas.filter(c => c.km >= 3 && c.seg && c.data >= desde)
    .map(c => ({ seg: c.seg * (km / c.km) ** 1.06, corrida: c }))
    .sort((a, b) => a.seg - b.seg)[0] || null;
}

if (typeof module !== 'undefined') module.exports = { TIPOS, SENT, FORCA, DIAS, DIAS3, iso, dt, soma, difDias, diaSem, cap, horas, fmtMeta, alivio, maiorAntes, fmtKm, fmtTempo, fmtRitmo, fmtFaixa, lerKm, lerTempo, mascaraTempo, kmParte, segTreino, partePrincipal, ritmoDe, ajustarPartes, semanaDe, diasSemana, somaKm, kmPlanejado, kmFeito, semanaLeve, cargaSemana, naBase, conferir, noDia, conferirMudanca, preverProva, dataCurta, dataMini, dataLonga, intervalo };
