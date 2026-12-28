/* Telas e ações. Usa regras.js (contas e regras), plano.js (propostas e rotina nova), montar.js (o plano até uma meta, a volta de uma pausa),
   dados.js (loja, gravar, mudar, apagar, imagens), ia.js (o pedido ao Claude e a resposta) e copia.js (baixar uma cópia). */
{
const $ = (s, r = document) => r.querySelector(s);
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const est = { aba: 'hoje', dia: hoje(), sem: null, filtro: 'todas' };
const ABAS = [['hoje', 'Hoje'], ['plano', 'Plano'], ['', 'Registrar'], ['corridas', 'Corridas'], ['evolucao', 'Evolução']];
const PAUSAS = { ferias: 'férias', doenca: 'doença', lesao: 'lesão', dor: 'dor forte' };

const IC = {
  hoje: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M10.4 9.7 12.6 8.4v7.2"/>',
  plano: '<path d="M5 3.5v13M12 3.5v13M19 3.5v13M3 20h18"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  corridas: '<circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="5.5" r="2"/><path d="M7.5 18.5H14a3.2 3.2 0 0 0 0-6.4h-4a3.2 3.2 0 0 1 0-6.4h6.5"/>',
  evolucao: '<path d="M4 20V13M9.3 20V9.5M14.7 20v-8M20 20V4"/>',
  ajustes: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.8 2.8L16 9.6"/>',
  certo: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  alerta: '<path d="M12 4 2.8 19.5h18.4ZM12 10v4.5M12 17v.1"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  indo: '<path d="m9 5 7 7-7 7"/>', volta: '<path d="m15 5-7 7 7 7"/>',
  foto: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.5" cy="10" r="1.8"/><path d="m4 18 5.5-5 3.5 3 3-2.5 4.5 4"/>',
  espera: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.3l3.3 2"/>',
  fala: '<path d="M4 5h16v11.5H10L6 20v-3.5H4ZM8 9.2h8M8 12.4h5"/>', gira: '<path d="M12 3.5a8.5 8.5 0 1 1-8.5 8.5"/>',
};
const ic = n => `<svg class="i ${n}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const lendo = () => { const d = aberto(); return !!d && ['lendo', 'gravando'].includes(d.etapa) && (!d.erro || fazendo?.id === d.id); }; // o Claude está com um pedido
const falta = () => lendo() ? `<span class="tag">${ic('gira')}O Claude está avaliando</span>` : `<span class="tag falta">${ic('espera')}Falta avaliação do Claude</span>`;

/* ---------- pedaços usados em várias telas ---------- */
const porData = (a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : 0;
const treinoDa = k => k.treinoId && loja.treinos.get(k.treinoId);
const nomeCorrida = k => treinoDa(k)?.titulo || k.titulo || 'Corrida extra';
const tipoCorrida = k => treinoDa(k)?.tipo || 'leve';
const cerca = s => !s ? 'livre' : `cerca de ${s < 5400 ? Math.round(s / 60) + ' min' : horas(s)}`;
const topo = () => `<div class="topo"><span class="marca">Fôlego</span>${demo ? '<span class="ex">dados inventados</span>' : ''}<button class="ic" id="bAjustes" data-a="ajustes" aria-label="Ajustes">${ic('ajustes')}</button></div>`;
const pista = (tipo, dentro) => `<section class="pista t-${tipo}"><div class="miolo">${dentro}</div></section>`;
const cola = h => h.replace(/(\d) (km|min)\b/g, '$1\u00a0$2'); // o número não se separa da unidade no fim da linha
const mini = (tipo, km) => `<span class="mini t-${tipo}">${km ? `${fmtKm(km)}<small>km</small>` : '?'}</span>`;

function perfil(t) {
  const b = (km, f) => `<i class="e${f}" style="flex:${km}"></i>`;
  return `<div class="perfil t-${t.tipo}" aria-hidden="true">${(t.partes || []).map(p => p.vezes
    ? Array.from({ length: p.vezes }, () => b(p.km, p.esforco) + (p.pausaKm ? b(p.pausaKm, 0) : '')).join('') : b(p.km, p.esforco)).join('')}</div>`;
}
const resumo = t => (t.partes || []).length < 2 ? '' : cap(t.partes.map(p => (p.vezes ? p.nome : `${p.nome} ${fmtKm(p.km, 2)} km`).toLowerCase()).join(', '));

function raiasDias(c, dias, parado) {
  const plan = d => parado ? [] : noDia(c.treinos, d);
  const max = Math.max(8, ...dias.flatMap(d => [somaKm(plan(d)), somaKm(noDia(c.corridas, d))]));
  return `<div class="raias" role="group" aria-label="Dias da semana">${dias.map(d => {
    const ts = plan(d), cs = noDia(c.corridas, d), plano = somaKm(ts), feito = somaKm(cs), maior = Math.max(plano, feito);
    const perdido = ts.length && ts.every(t => t.status === 'perdido') && !cs.length;
    const fala = perdido ? 'treino perdido' : cs.length ? `${fmtKm(feito)} km corridos` : ts.length ? `${ts.map(t => t.titulo).join(' e ')}, ${fmtKm(plano)} km planejados` : 'descanso';
    return `<button class="raia ${d === c.hoje ? 'hoje' : ''}" id="d-${d}" data-a="dia" data-d="${d}" aria-pressed="${d === est.dia}" aria-label="${DIAS[diaSem(d)]}, dia ${dt(d).getDate()}: ${e(fala)}">
      ${maior ? `<span class="km">${fmtKm(feito || plano)}</span><span class="b ${perdido ? 'perdido' : ''}" style="height:${Math.round(maior / max * 64)}px">${feito ? `<i style="height:${Math.round(feito / maior * 100)}%"></i>` : ''}</span>` : ''}
      <span class="n"><small>${DIAS3[diaSem(d)]}</small><b>${dt(d).getDate()}</b></span></button>`;
  }).join('')}</div>`;
}

function linhaTreino(t, comDia = true) {
  const k = t.corridaId && loja.corridas.get(t.corridaId), pr = partePrincipal(t);
  const sub = k ? `${k.km ? fmtKm(k.km) + ' km feitos' : 'Km na imagem'}${ritmoDe(k) ? `, ${fmtRitmo(ritmoDe(k))} por km` : ''}` : t.status === 'perdido' ? `Treino perdido${t.motivo ? ': ' + t.motivo.toLowerCase() : ''}` : pr?.ritmo ? `${fmtFaixa(pr.ritmo)} por km` : `${fmtKm(t.km)} km`;
  return `<li><button class="linha ${comDia ? 'comDia' : ''}" id="t-${e(t.id)}" data-a="treino" data-id="${e(t.id)}">
    ${comDia ? `<span class="diaN ${t.data === hoje() ? 'hoje' : ''}"><small>${DIAS3[diaSem(t.data)]}</small><b>${dt(t.data).getDate()}</b></span>` : ''}
    ${mini(t.tipo, t.km)}<span><strong>${e(t.titulo)}</strong><span class="peq">${e(sub)}</span>${k && !k.avaliacao ? falta() : ''}</span>
    ${k ? ic('certo') : t.status === 'perdido' ? ic('x') : ic('indo')}</button></li>`;
}

/* O que está esperando o Claude. Pausa e dor forte não entram: param o plano, e quem volta é a pessoa. */
const FORA = ['pedido', 'pausa', 'dor', 'volta', 'rotina'];
const porEm = (a, b) => a.em < b.em ? -1 : 1;
function pendentes(c) {
  const fechada = c.cfg?.status === 'ativo' ? Math.min(semanaDe(c, c.hoje) - 1, c.cfg.semanas) : 0, ultima = lista('mudancas').filter(m => m.quem === 'claude').map(m => m.em).sort().pop() || '';
  return {
    recados: lista('recados').filter(r => r.aberto && !FORA.includes(r.tipo)).sort(porEm), corridas: c.corridas.filter(k => !k.avaliacao).sort(porData),
    semana: fechada >= 1 && !loja.semanas.has(String(fechada)) ? fechada : 0, minhas: c.cfg ? lista('mudancas').filter(m => m.quem === 'voce' && m.em > ultima).sort(porEm) : [],
  };
}
function pendencias(c) {
  const p = pendentes(c);
  return [...p.recados.map(r => r.texto), ...p.corridas.map(k => `Corrida de ${dataMini(k.data)}, ${nomeCorrida(k)}${k.km ? `, ${fmtKm(k.km, 2)} km` : ''}: falta avaliação${k.imagem ? ' (tem imagem)' : ''}`),
    ...(p.semana ? [`Semana ${p.semana}: falta a revisão`] : []), ...(p.minhas.length ? [`Mudei o plano no app: ${p.minhas.map(m => m.texto.replace(/\.$/, '')).join('; ')}`] : [])];
}
const blocoClaude = c => {
  const p = pendencias(c), d = aberto();
  return !p.length || lendo() || decide(d) ? '' : `<section class="chama"><h2>Para o Claude</h2><ul>${p.slice(0, 3).map(x => `<li>${e(x)}</li>`).join('')}${p.length > 3 ? `<li>E mais ${p.length - 3}</li>` : ''}</ul>
    <button class="bt" id="bLevar" data-a="levar">Pedir avaliação</button></section>`;
};

const proximaMeta = c => c.cfg.prova.data < c.hoje && !lendo() && !decide(aberto()) ? '<section class="chama"><div><h2>Qual é a próxima meta?</h2><p class="peq">Escolha a distância, o tempo e a data, e o app monta o plano novo.</p></div><button class="bt" data-a="meta">Escolher a meta</button></section>' : '';

/* ---------- Hoje ---------- */
function peito(t, c) {
  const k = t.corridaId && loja.corridas.get(t.corridaId), pr = partePrincipal(t), dia = loja.dias.get(t.data), id = e(t.id);
  const quando = t.data === c.hoje ? 'hoje' : t.data < c.hoje ? 'antes' : 'depois', km = k ? k.km : t.km, seg = segTreino(t);
  const num = km ? `<b>${fmtKm(km)}</b> km` : `<b>?</b> km`;
  const dl = k ? [['Tempo', k.seg ? fmtTempo(k.seg) : 'na imagem'], ['Ritmo por km', ritmoDe(k) ? fmtRitmo(ritmoDe(k)) : 'na imagem']]
    : [['Ritmo por km', pr?.ritmo ? fmtFaixa(pr.ritmo) : 'livre'], ['Tempo', cerca(seg)]];
  const ver = `<button class="bt b2" data-a="treino" data-id="${id}">Ver treino</button>`;
  let acao;
  if (k) acao = `${k.avaliacao ? `<p>${e(k.avaliacao.texto)}</p>` : `<div>${falta()}</div>`}
      <div class="bts">${k.avaliacao || lendo() ? '' : '<button class="bt" data-a="levar">Pedir avaliação</button>'}<button class="bt b2" data-a="corrida" data-id="${e(k.id || t.corridaId)}">Ver corrida</button></div>`;
  else if (t.status === 'perdido') acao = `<p><strong>Treino perdido${t.motivo ? ': ' + e(t.motivo.toLowerCase()) : ''}.</strong> O Claude leva isso em conta na próxima proposta.</p><div class="bts">${ver}<button class="bt b2" data-a="desperder" data-id="${id}">Eu fiz, sim</button></div>`;
  else if (quando === 'antes') acao = `<h3>Você fez este treino?</h3><div class="bts"><button class="bt" data-a="registrar" data-id="${id}">Registrar</button><button class="bt b2" data-a="perdi" data-id="${id}">Não fiz</button></div>`;
  else if (quando === 'depois') acao = `<div class="bts">${ver}<button class="bt b2" data-a="mover" data-id="${id}">Mudar de dia</button></div>`;
  else if (!dia) acao = `<h3>Você está bem para ${t.tipo === 'prova' ? 'a prova' : 'treinar'}?</h3><div class="bts"><button class="bt" data-a="estouBem">Sim, estou bem</button><button class="bt b2" data-a="naoBem" data-id="${id}">Não estou bem</button></div>
      <div class="bts"><button class="lk" data-a="treino" data-id="${id}">Ver treino completo</button><button class="lk" data-a="mover" data-id="${id}">Mudar de dia</button></div>`;
  else if (dia.bem) acao = `<p><strong>Bom treino!</strong> Grave a corrida no Strava e depois envie a imagem aqui.</p><div class="bts"><button class="bt" data-a="registrar" data-id="${id}">Registrar</button>${ver}</div>`;
  else acao = `<p><strong>Treino em espera.</strong> ${lendo() ? 'O Claude está lendo o seu pedido. A resposta aparece embaixo.' : decide(aberto()) ? 'O Claude já respondeu. Toque na faixa embaixo.' : 'O Claude propõe um ajuste, e você aprova aqui.'}</p><div class="bts">${lendo() || decide(aberto()) ? '' : '<button class="bt" data-a="ajuste">Pedir ajuste</button>'}<button class="bt b2" data-a="estouBem">Já estou bem</button></div>`;
  return `<div class="peitoW"><article class="peito t-${t.tipo}">
    <header><h2>${e(t.titulo)}</h2></header>
    <div class="linhaNum"><p class="num ${fmtKm(km).length > 3 ? 'med' : ''}">${num}</p><dl>${dl.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></div>
    ${k ? `<p class="peq">Planejado: ${fmtKm(t.km)} km${pr?.ritmo ? `, ${fmtFaixa(pr.ritmo)} por km` : ''}.</p>` : `<div>${perfil(t)}${resumo(t) ? `<p class="peq" style="margin-top:8px">${e(resumo(t))}.</p>` : ''}</div>`}
    ${acao}</article></div>`;
}

function telaHoje(c) {
  if (c.cfg.status !== 'ativo') return telaPausa(c);
  const d = est.dia, n = semanaDe(c, d), dias = diasSemana(c, n), ts = noDia(c.treinos, d), extras = noDia(c.corridas, d).filter(k => !treinoDa(k));
  const forte = ts.find(t => t.tipo !== 'leve') || ts[0], dentro = n >= 1 && n <= c.cfg.semanas;
  const prox = c.treinos.filter(t => t.data > d && t.status === 'planejado').sort(porData);
  const semReg = c.treinos.filter(t => t.status === 'planejado' && t.data < c.hoje && t.data !== d && difDias(t.data, c.hoje) <= 7).sort(porData);
  const folga = !ts.length && !extras.length;
  return pista(forte ? forte.tipo : 'folga', `${topo()}
    <div class="cab"><div><h1 tabindex="-1">${cap(dataCurta(d))}</h1><p>${dentro ? `Semana ${n} de ${c.cfg.semanas}${semanaLeve(c, n) ? ', leve' : ''}` : 'Fora do plano'}</p></div>
    <p class="placar"><b>${fmtKm(kmFeito(c, n))}</b> ${kmPlanejado(c, n) ? `de ${fmtKm(kmPlanejado(c, n))} ` : ''}km<br>na semana</p></div>
    ${raiasDias(c, dias)}`)
  + `<div class="miolo"><div class="corpo solto duas"><div class="pilha">${ts.map(t => peito(t, c)).join('')}
      ${extras.length ? `<ul class="linhas">${extras.map(linhaCorrida).join('')}</ul>` : ''}
      ${folga ? `<div class="peitoW"><article class="peito t-folga"><header></header><p class="descanso"><b>Descanso</b></p><p>${d < c.hoje ? 'Foi dia de recuperar as pernas.' : 'Sem corrida. É na folga que o corpo se recupera do treino.'}</p>
        ${d >= c.hoje ? !dentro ? '' : `<div class="bts"><button class="bt b2" data-a="adicionar" data-d="${d}">Adicionar treino</button></div>` : `<div class="bts"><button class="bt b2" data-a="registrar" data-d="${d}">Registrar uma corrida</button></div>`}</article></div>` : ''}</div>
    <div class="pilha">${blocoClaude(c)}${proximaMeta(c)}
      ${semReg.length ? `<section class="bloco"><h2>Sem registro</h2><ul class="linhas">${semReg.map(t => linhaTreino(t)).join('')}</ul></section>` : ''}
      ${prox.length ? `<section class="bloco"><h2>${d === c.hoje ? 'A seguir' : 'Depois deste dia'}</h2><ul class="linhas">${prox.slice(0, 3).map(t => linhaTreino(t)).join('')}</ul></section>` : ''}</div></div></div>`;
}

function telaPausa(c) {
  const p = c.cfg.pausa || {}, d = aberto(), volta = d?.etapa === 'pronto' && d.resposta.refazer === 'voltar', dias = diasSemana(c, semanaDe(c, c.hoje));
  return pista('folga', `${topo()}<div class="cab"><div><h1 tabindex="-1">Plano parado</h1><p>Desde ${p.desde ? dataLonga(p.desde) : 'hoje'}, por ${PAUSAS[p.motivo] || 'pausa'}</p></div></div>${raiasDias(c, dias, true)}`)
  + `<div class="miolo"><div class="corpo solto duas"><div class="peitoW"><article class="peito t-folga"><header></header><p class="descanso"><b>${volta ? 'Quase de volta' : 'Pode descansar'}</b></p>
      <p>${volta ? 'Falta só o seu sim. Depois dele, os treinos reaparecem aqui.' : p.motivo === 'dor' ? 'Só volte a correr depois da avaliação de um médico.' : 'Sem treinos e sem cobrança até você dizer que pode voltar.'}</p>
      <div class="bts">${volta ? '<button class="bt" data-a="claude">Ver como fica a volta</button>' : '<button class="bt" data-a="voltar">Já posso voltar</button>'}</div>
      <button class="lk" data-a="despausar">Foi engano, desfazer a pausa</button></article></div>${volta ? '' : blocoClaude(c)}</div></div>`;
}

/* ---------- Plano ---------- */
function telaPlano(c) {
  const g = c.cfg, atual = Math.min(Math.max(semanaDe(c, c.hoje), 1), g.semanas), n = Math.min(est.sem ?? atual, g.semanas), dias = diasSemana(c, n), f = difDias(c.hoje, g.prova.data);
  const kms = Array.from({ length: g.semanas }, (_, i) => ({ n: i + 1, p: kmPlanejado(c, i + 1), f: kmFeito(c, i + 1) })), max = Math.max(1, ...kms.map(k => Math.max(k.p, k.f)));
  const s = kms[n - 1], rev = loja.semanas.get(String(n))?.revisao, regras = conferir(c, n), nProva = semanaDe(c, g.prova.data);
  const mud = lista('mudancas').sort((a, b) => a.em < b.em ? 1 : -1);
  const raias = kms.slice(Math.max(0, Math.min(n - 3, g.semanas - 40))), largura = Math.min(innerWidth, 1008) / raias.length, vao = largura < 22 ? Math.ceil(26 / largura) : 1;
  const numero = k => k === atual || (Math.abs(k - atual) >= vao && (largura > 15.8 || k === n || (k % 4 === 0 && Math.abs(k - n) > 2))); // plano longo: só alguns números cabem embaixo, e o de hoje, com fundo, precisa de mais espaço
  const linhas = dias.map(d => {
    const ts = noDia(c.treinos, d), ex = noDia(c.corridas, d).filter(k => !treinoDa(k));
    const dn = `<span class="diaN ${d === c.hoje ? 'hoje' : ''}"><small>${DIAS3[diaSem(d)]}</small><b>${dt(d).getDate()}</b></span>`;
    if (ts.length || ex.length) return ts.map(t => linhaTreino(t)).join('') + ex.map(k => linhaCorrida(k, true)).join('');
    return d < c.hoje ? `<li class="linha comDia folga">${dn}<span class="mini"></span><span class="peq">Descanso</span></li>`
      : `<li><button class="linha comDia folga" id="v-${d}" data-a="adicionar" data-d="${d}" aria-label="${DIAS[diaSem(d)]}, dia ${dt(d).getDate()}: descanso. Adicionar treino">${dn}<span class="mini"></span><span class="peq">Descanso</span>${ic('mais')}</button></li>`;
  }).join('');
  return pista('prova', `${topo()}<div class="cab"><div><h1 tabindex="-1">${f > 1 ? `${f} dias para a prova` : f === 1 ? 'A prova é amanhã' : f === 0 ? 'A prova é hoje' : 'Plano concluído'}</h1>
      <p>${e(g.prova.nome)}, ${dataLonga(g.prova.data)} de ${dt(g.prova.data).getFullYear()}${g.prova.metaSeg ? `. Meta: ${fmtMeta(g.prova.metaSeg)}` : ''}</p></div></div>
    <div class="raias estreitas" role="group" aria-label="Semanas do plano, em km">${raias.map(k => `<button class="raia ${k.n === atual ? 'hoje' : ''}" id="s-${k.n}" data-a="semana" data-n="${k.n}" aria-pressed="${k.n === n}" aria-label="Semana ${k.n}: ${fmtKm(k.p)} km planejados${k.f ? `, ${fmtKm(k.f)} feitos` : ''}${semanaLeve(c, k.n) ? ', leve' : ''}${k.n === nProva ? ', semana da prova' : ''}">
      ${k.n === nProva ? '<span class="xadrez"></span>' : ''}${k.n === n ? `<span class="km">${fmtKm(Math.round(k.p))}<small>km</small></span>` : ''}<span class="b" style="height:${Math.round(Math.max(k.p, k.f) / max * 92)}px">${k.f ? `<i style="height:${Math.round(k.f / Math.max(k.p, k.f) * 100)}%"></i>` : ''}</span><span class="n">${numero(k.n) ? `<b>${k.n}</b>` : ''}</span></button>`).join('')}</div>`)
  + `<div class="miolo"><div class="corpo duas"><div class="pilha">
    <section class="bloco"><header><div><h2>Semana ${n}</h2><p class="peq">${intervalo(dias[0], dias[6])}</p></div><div class="setas"><button class="ic" id="sAnt" data-a="semana" data-n="${n - 1}" aria-label="Semana anterior" ${n <= 1 ? 'disabled' : ''}>${ic('volta')}</button><button class="ic" id="sProx" data-a="semana" data-n="${n + 1}" aria-label="Próxima semana" ${n >= g.semanas ? 'disabled' : ''}>${ic('indo')}</button></div></header>
      <p>${fmtKm(s.p)} km planejados${s.f ? `, ${fmtKm(s.f)} feitos` : ''}.${semanaLeve(c, n) ? ' Semana leve.' : ''}${n === nProva ? ' Semana da prova.' : ''}</p>
      <ul class="linhas">${linhas}</ul></section></div>
    <div class="pilha">
      ${rev ? `<section class="bloco"><h2>Revisão do Claude</h2><p class="papel">${e(rev)}</p></section>` : ''}
      <section class="bloco"><div><h2>Regras de segurança</h2><p class="peq">O app confere cada semana. O Claude também não passa destes limites.</p></div>
        <ul class="linhas">${regras.map(r => `<li class="regra ${r.ok ? '' : 'ruim'}">${ic(r.ok ? 'ok' : 'alerta')}<div><h3>${r.nome}${r.ok ? '' : ': fora do limite'}</h3><p class="peq">${e(r.texto)}</p></div></li>`).join('')}</ul></section>
      ${proximaMeta(c) || (c.cfg.status === 'ativo' && !lendo() && !decide(aberto()) ? '<section class="chama"><div><h2>Quer mudar algo?</h2><p class="peq">Escreva o pedido, e o Claude propõe a mudança aqui.</p></div><div class="bts"><button class="bt" data-a="levar" data-v="mudar">Pedir ao Claude</button><button class="bt b2" data-a="meta">Trocar a meta</button></div></section>' : '')}
      ${mud.length ? `<section class="bloco"><h2>O que mudou no plano</h2><ul class="linhas">${mud.slice(0, 5).map(m => `<li class="regra" style="display:block"><p>${e(m.texto)}</p><p class="peq">${m.quem === 'claude' ? 'Claude' : 'Você'}, ${dataMini(iso(new Date(m.em)))}</p></li>`).join('')}</ul></section>` : ''}</div></div></div>`;
}

/* ---------- Corridas ---------- */
function linhaCorrida(k, comDia) {
  const foto = urlFoto(k.imagem);
  return `<li><button class="linha ${comDia === true ? 'comDia' : ''}" id="c-${e(k.id)}" data-a="corrida" data-id="${e(k.id)}">
    ${comDia === true ? `<span class="diaN"><small>${DIAS3[diaSem(k.data)]}</small><b>${dt(k.data).getDate()}</b></span>` : ''}${mini(tipoCorrida(k), k.km)}
    <span><strong>${e(nomeCorrida(k))}</strong><span class="peq">${dataMini(k.data)}${k.seg ? `, ${fmtTempo(k.seg)}` : ''}${ritmoDe(k) ? `, ${fmtRitmo(ritmoDe(k))} por km` : ''}</span>${k.avaliacao ? '' : falta()}</span>
    ${foto ? `<img class="fotinha" src="${e(foto)}" alt="" loading="lazy">` : ic('indo')}</button></li>`;
}
function telaCorridas(c) {
  const todas = c.corridas.sort((a, b) => porData(b, a)), semAval = todas.filter(k => !k.avaliacao), vis = est.filtro === 'falta' ? semAval : todas;
  const meses = [...new Set(vis.map(k => k.data.slice(0, 7)))];
  return pista('prova', `${topo()}<div class="cab"><div><h1 tabindex="-1">${todas.length ? `${fmtKm(somaKm(todas))} km em ${todas.length} ${todas.length === 1 ? 'corrida' : 'corridas'}` : 'Suas corridas'}</h1><p>${todas.length ? `Desde ${dataLonga(todas[todas.length - 1].data)}` : 'O histórico começa na primeira que você registrar.'}</p></div></div>`)
  + `<div class="miolo"><div class="corpo">${!todas.length ? '<div class="bts"><button class="bt" data-a="registrar">Registrar corrida</button></div>' : `
    <div class="opcoes" role="group" aria-label="Mostrar">${[['todas', 'Todas'], ['falta', `Falta avaliação (${semAval.length})`]].map(([v, t]) => `<button class="bt ${est.filtro === v ? '' : 'b2'}" style="min-height:44px;font-size:16px" id="f-${v}" data-a="filtro" data-v="${v}" aria-pressed="${est.filtro === v}">${t}</button>`).join('')}</div>
    ${semAval.length && !lendo() ? `<section class="chama"><p>${semAval.length === 1 ? 'Uma corrida espera' : `${semAval.length} corridas esperam`} a avaliação do Claude.</p><button class="bt" data-a="levar">Pedir avaliação</button></section>` : est.filtro === 'falta' && !semAval.length ? '<p>Nenhuma corrida esperando. Tudo avaliado.</p>' : ''}
    ${meses.map(m => `<section class="bloco"><h2>${cap(MESES[+m.slice(5) - 1])}</h2><ul class="linhas">${vis.filter(k => k.data.startsWith(m)).map(k => linhaCorrida(k)).join('')}</ul></section>`).join('')}`}</div></div>`;
}

/* ---------- Evolução ---------- */
function colunas(itens, { ref, leg, cor = 'prova', todos } = {}) {
  const max = Math.max(ref ? ref.valor : 0, ...itens.flatMap(i => [i.feito || 0, i.plano || 0])) * 1.16 || 1, h = v => (v / max * 100).toFixed(1) + '%';
  const feitos = itens.filter(i => i.feito), topoV = Math.max(0, ...feitos.map(i => i.feito)), rot = i => i.feito && (todos || i.feito === topoV || i === feitos[feitos.length - 1]);
  return `<div class="graf t-${cor}"><div class="cols">${ref ? `<div class="ref" style="bottom:${h(ref.valor)}"><span>${ref.nome}</span></div>` : ''}${itens.map(i => `<button class="c" data-dica="${e(i.dica)}" aria-label="${e(i.dica.replace('|', ', '))}">
      ${i.plano ? `<span class="pl" style="height:${h(i.plano)}"></span>` : ''}${i.feito ? `<span class="ft" style="height:${h(i.feito)}"></span>` : ''}${rot(i) ? `<span class="v" style="bottom:${h(Math.max(i.feito, i.plano || 0))}">${fmtKm(i.feito)}</span>` : ''}</button>`).join('')}</div>
    <div class="eixo" aria-hidden="true">${itens.map((i, k) => `<span>${itens.length < 29 || k % 4 === 3 ? i.rotulo : ''}</span>`).join('')}</div>${leg ? `<div class="leg"><span><i></i>${leg[0]}</span><span><i class="pl"></i>${leg[1]}</span></div>` : ''}</div>`;
}
const tabela = (cab, linhas) => `<details><summary>Ver em tabela</summary><table><thead><tr>${cab.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map((x, i) => i ? `<td>${x}</td>` : `<th scope="row">${x}</th>`).join('')}</tr>`).join('')}</tbody></table></details>`;

function telaEvolucao(c) {
  const g = c.cfg, ks = c.corridas.filter(k => k.km).sort(porData), prev = preverProva(c, g.prova.km), atual = Math.min(semanaDe(c, c.hoje), g.semanas);
  if (ks.length < 2) return pista('prova', `${topo()}<div class="cab"><div><h1 tabindex="-1">Evolução</h1><p>Com duas corridas registradas, os gráficos aparecem aqui.</p></div></div>`) + '<div class="miolo"><div class="corpo"><div class="bts"><button class="bt" data-a="registrar">Registrar corrida</button></div></div></div>';
  const todas = Array.from({ length: Math.max(1, atual) }, (_, i) => { const n = i + 1; return { n, rotulo: n, feito: kmFeito(c, n), plano: kmPlanejado(c, n) }; }), sems = todas.slice(-10);
  const cheia = todas.reduce((m, s) => s.feito > m.feito ? s : m, todas[0]);
  const longos = Array.from({ length: g.semanas }, (_, i) => { const n = i + 1, ds = diasSemana(c, n); return { n, rotulo: n, feito: Math.max(0, ...ks.filter(k => ds.includes(k.data)).map(k => k.km)), plano: Math.max(0, ...c.treinos.filter(t => ds.includes(t.data)).map(t => t.km)) }; });
  const maior = ks.reduce((m, k) => k.km > m.km ? k : m), rapida = ks.filter(k => k.km >= 5 && k.seg).sort((a, b) => ritmoDe(a) - ritmoDe(b))[0];
  const leves = ks.filter(k => tipoCorrida(k) === 'leve' && treinoDa(k) && k.seg), ganho = leves.length > 1 ? Math.round(ritmoDe(leves[0]) - ritmoDe(leves[leves.length - 1])) : 0;
  const passados = c.treinos.filter(t => t.data < c.hoje || t.status !== 'planejado'), feitos = passados.filter(t => t.status === 'feito');
  const dif = prev && g.prova.metaSeg ? Math.round(prev.seg - g.prova.metaSeg) : null;
  return pista('prova', !prev ? `${topo()}<div class="cab"><div><h1 tabindex="-1">Evolução</h1><p>Para calcular o tempo de prova, falta uma corrida de 3 km ou mais nos últimos 60 dias.</p></div></div>`
    : `${topo()}<div style="padding:2px 0 22px"><h1 tabindex="-1" style="font:500 17px/1.4 var(--texto)">Se a prova fosse hoje, você faria em</h1>
      <p class="num" style="margin:8px 0 12px"><b style="font-size:84px">${fmtTempo(prev.seg)}</b></p>
      <p>Conta pela sua melhor corrida recente: ${fmtKm(prev.corrida.km)} km em ${fmtTempo(prev.corrida.seg)}, em ${dataLonga(prev.corrida.data)}.${dif == null ? '' : ` Sua meta é ${fmtMeta(g.prova.metaSeg)}${dif > 0 ? `, ${dif < 60 ? dif + ' segundos' : Math.round(dif / 60) + ' min'} mais rápida` : ': você já está dentro dela'}.`}</p></div>`)
  + `<div class="miolo"><div class="corpo duas">
    <section class="papel bloco"><div><h2>Sua semana mais cheia teve ${fmtKm(cheia.feito)} km</h2><p class="peq">Km por semana do plano</p></div>${colunas(sems.map(s => ({ ...s, dica: `${fmtKm(s.feito)} km feitos|Semana ${s.n}: ${fmtKm(s.plano)} km planejados` })), { leg: ['Feito', 'Planejado'], todos: sems.length <= 5 })}${tabela(['Semana', 'Feito', 'Planejado'], sems.map(s => [s.n, fmtKm(s.feito) + ' km', fmtKm(s.plano) + ' km']))}</section>
    <section class="papel bloco"><div><h2>Sua maior corrida tem ${fmtKm(maior.km)} km</h2><p class="peq">Corrida mais longa de cada semana</p></div>${colunas(longos.map(s => ({ ...s, dica: `${s.feito ? fmtKm(s.feito) + ' km feitos' : fmtKm(s.plano) + ' km'}|Semana ${s.n}: ${fmtKm(s.plano)} km planejados` })), { cor: 'longo', leg: ['Feito', 'Planejado'], ref: { valor: g.prova.km, nome: `Prova: ${fmtKm(g.prova.km)} km` } })}${tabela(['Semana', 'Feito', 'Planejado'], longos.map(s => [s.n, s.feito ? fmtKm(s.feito) + ' km' : '–', fmtKm(s.plano) + ' km']))}</section>
    ${leves.length > 1 ? `<section class="papel bloco"><div><h2>${ganho > 2 ? `Ritmo leve ${ganho} s por km mais rápido` : 'Ritmo dos treinos leves'}</h2><p class="peq">Minutos por km nos treinos leves. Mais alto é mais rápido.</p></div><svg class="lin" id="gRitmo" role="img" aria-label="Ritmo dos treinos leves, de ${fmtRitmo(ritmoDe(leves[0]))} a ${fmtRitmo(ritmoDe(leves[leves.length - 1]))} por km"></svg>${tabela(['Dia', 'Km', 'Ritmo'], leves.map(k => [dataMini(k.data), fmtKm(k.km), fmtRitmo(ritmoDe(k))]))}</section>` : ''}
    <section class="papel bloco"><h2>Recordes</h2><dl class="lado" style="gap:18px 12px">
      <div><dt>Corrida mais longa</dt><dd>${fmtKm(maior.km)} km</dd><p class="peq">${dataMini(maior.data)}</p></div>
      ${rapida ? `<div><dt>Melhor ritmo em 5 km ou mais</dt><dd>${fmtRitmo(ritmoDe(rapida))} por km</dd><p class="peq">${dataMini(rapida.data)}</p></div>` : ''}
      <div><dt>Semana mais cheia</dt><dd>${fmtKm(cheia.feito)} km</dd><p class="peq">Semana ${cheia.n}</p></div>
      <div><dt>Treinos feitos</dt><dd>${feitos.length} de ${passados.length}</dd><p class="peq">Desde o começo do plano</p></div></dl></section></div></div>`;
}

let pontosRitmo = [];
function desenharRitmo() {
  const s = $('#gRitmo'); if (!s) return;
  const w = s.clientWidth, h = s.clientHeight, p = pontosRitmo; if (!w || p.length < 2) return;
  const ys = p.map(k => ritmoDe(k)), lo = Math.floor((Math.min(...ys) - 6) / 10) * 10, hi = Math.ceil((Math.max(...ys) + 6) / 10) * 10, passo = hi - lo > 50 ? 20 : 10;
  const x0 = 44, x1 = w - 46, y0 = 12, y1 = h - 26, dias = Math.max(1, difDias(p[0].data, p[p.length - 1].data));
  const X = k => x0 + 8 + difDias(p[0].data, k.data) / dias * (x1 - x0 - 8), Y = v => y0 + (v - lo) / (hi - lo) * (y1 - y0);
  let g = ''; for (let v = lo; v <= hi; v += passo) g += `<line x1="${x0}" x2="${w}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--linha)"/><text x="0" y="${Y(v) + 4}">${fmtRitmo(v)}</text>`;
  const u = p[p.length - 1], marca = 'var(--m-leve)';
  g += `<path d="${p.map((k, i) => `${i ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(ritmoDe(k)).toFixed(1)}`).join('')}" fill="none" stroke="${marca}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  g += p.map(k => `<circle cx="${X(k)}" cy="${Y(ritmoDe(k))}" r="5" fill="${marca}" stroke="var(--papel)" stroke-width="2"/><circle cx="${X(k)}" cy="${Y(ritmoDe(k))}" r="18" fill="transparent" tabindex="0" role="img" aria-label="${dataMini(k.data)}, ${fmtRitmo(ritmoDe(k))} por km" data-dica="${fmtRitmo(ritmoDe(k))} por km|${dataMini(k.data)}, ${fmtKm(k.km)} km"/>`).join('');
  g += `<text x="${x0 + 8}" y="${h - 4}" text-anchor="middle">${dataMini(p[0].data).slice(5)}</text><text x="${X(u)}" y="${h - 4}" text-anchor="middle">${dataMini(u.data).slice(5)}</text><text class="fim" x="${X(u) + 10}" y="${Y(ritmoDe(u)) + 6}">${fmtRitmo(ritmoDe(u))}</text>`;
  s.innerHTML = g;
}
const olhoRitmo = new ResizeObserver(() => desenharRitmo());

/* ---------- desenhar ---------- */
const tela = $('#tela'); let ultimo = '';
function faixa() {
  const f = demo ? 'Vitrine do app: o plano e as corridas são inventados, e nada fica salvo.'
    : loja.fechado ? 'A ligação com os seus dados caiu. Feche o app e abra de novo antes de salvar.'
    : loja.semSinal ? 'Sem contato com o banco de dados. O que aparece aqui pode estar atrasado.' : '';
  return f && `<div class="faixa" ${demo ? '' : 'role="alert"'}>${f}</div>`;
}
function telaSemPlano() {
  return pista('leve', `${topo()}<div class="cab"><div><h1 tabindex="-1">Seu plano começa pela meta</h1><p>Você responde, o app monta o plano, e nada é salvo sem o seu sim.</p></div></div><div class="raias" aria-hidden="true">${'<span class="raia"></span>'.repeat(7)}</div>`)
  + `<div class="miolo"><div class="corpo solto"><div class="peitoW"><article class="peito"><header><h2>O que você vai responder</h2></header><ul class="pontos">${['A distância, o tempo e a data', 'Em que dias você pode correr', 'Quanto você corre hoje'].map((x, i) => `<li><b>${i + 1}</b><span>${x}</span></li>`).join('')}</ul><button class="bt" data-a="meta">Criar meu plano</button></article></div></div></div>`;
}
function desenhar() {
  if (!pronto()) {
    if (loja.fechado) { $('#tela h1').textContent = 'Não deu para abrir os seus dados'; $('#espera').textContent = 'Eles só abrem dentro do Claude, com a sua conta. Feche o app e abra de novo.'; }
    else if (loja.semSinal) $('#espera').textContent = 'Está demorando mais que o normal. Confira a internet: o app continua tentando.';
    return pintarAbas();
  }
  retomar();
  const c = contexto(), html = faixa() + cola(loja.config ? { hoje: telaHoje, plano: telaPlano, corridas: telaCorridas, evolucao: telaEvolucao }[est.aba](c) : est.aba === 'corridas' && c.corridas.length ? telaCorridas(c) : telaSemPlano());
  if (html !== ultimo) {
    const foco = document.activeElement && tela.contains(document.activeElement) ? document.activeElement.id : '', y = tela.scrollTop, abertos = [...tela.querySelectorAll('details')].map(d => d.open);
    tela.innerHTML = ultimo = html; tela.querySelectorAll('details').forEach((d, i) => { d.open = !!abertos[i]; }); tela.scrollTop = y;
    if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
    $('meta[name=theme-color]').content = getComputedStyle($('.pista', tela)).backgroundColor; // a barra do iPhone acompanha a pista
    olhoRitmo.disconnect();
    if ($('#gRitmo')) { pontosRitmo = c.corridas.filter(k => k.km && k.seg && treinoDa(k)?.tipo === 'leve').sort(porData); desenharRitmo(); olhoRitmo.observe($('#gRitmo')); }
  }
  pintarAbas(); pintarFaixa();
  if (folha.open && viva) pintarFolha(true);
  if (atalho) { const id = atalho[2]; atalho = null; location.replace('#hoje'); fechar(); if (!id) acoes.registrar(); else if (loja.treinos.has(id)) abrir(folhaTreino(id)); } // o endereço volta ao normal, para o mesmo atalho valer outra vez
}
function pintarAbas() {
  const h = ABAS.map(([v, t]) => v ? `<button id="a-${v}" data-a="aba" data-v="${v}" ${est.aba === v ? 'aria-current="page"' : ''}>${ic(v)}${t}</button>` : `<button class="mais" id="a-mais" data-a="registrar">${ic('mais')}${t}</button>`).join('');
  const n = $('#abas'); if (n._h !== h) { const f = document.activeElement?.id; n.innerHTML = n._h = h; if (f?.startsWith('a-')) document.getElementById(f)?.focus(); }
}
function irPara(aba) { est.aba = aba; ultimo = ''; desenhar(); tela.scrollTop = 0; }

/* ---------- folha: telas que abrem por cima ---------- */
const folha = $('#folha'); let pilha = [], viva = false, pintada = '';
function abrir(fn, trocar) { if (trocar) pilha.pop(); pilha.push(fn); pintarFolha(); if (!folha.open) folha.showModal(); }
/* manter: os dados mudaram com a folha aberta. Se nada muda nela, fica como está. Se muda, a pessoa continua onde estava, até no meio de um texto */
function pintarFolha(manter) {
  const f = pilha[pilha.length - 1]?.(); if (!f) return fechar();
  const volta = pilha.length > 1 && !f.semVolta, h = `<div class="barra ${volta ? 'volta' : ''}">${volta ? `<button class="ic" data-a="voltarFolha" aria-label="Voltar">${ic('volta')}</button>` : ''}<h2 id="folhaTitulo" tabindex="-1" autofocus>${e(f.titulo)}</h2><button class="ic" data-a="fechar" aria-label="Fechar">${ic('x')}</button></div><div class="rola">${f.viva ? cola(f.html) : f.html}</div>`;
  viva = !!f.viva; if (manter && h === pintada) return;
  const y = manter ? $('.rola', folha)?.scrollTop || 0 : 0, a = document.activeElement, campo = manter && a?.id && folha.contains(a) ? [a.id, a.selectionStart, a.selectionEnd] : null;
  folha.className = f.classe || ''; folha.innerHTML = pintada = h;
  $('.rola', folha).scrollTop = y; if (!manter && folha.open) $('#folhaTitulo').focus({ preventScroll: true }); f.depois?.();
  const x = campo && document.getElementById(campo[0]); if (x) { x.focus({ preventScroll: true }); if (campo[1] != null) x.setSelectionRange(campo[1], campo[2]); }
}
/* resposta lida, sem nada para decidir: a conversa termina ao fechar a tela */
function lida() { const d = pilha.includes(folhaClaude) && aberto(); if (d && d.etapa === 'pronto' && !decide(d)) guardar(d.id, { aberto: false, decisao: 'lida' }).catch(() => {}); }
function fechar() { lida(); pilha = []; viva = false; if (folha.open) folha.close(); }
folha.addEventListener('close', () => { if (folha.open) return; fechar(); folha.innerHTML = pintada = ''; }); // o aviso do navegador chega depois: nesse meio tempo outra tela pode ter aberto
folha.addEventListener('click', ev => { if (ev.target === folha) fechar(); });

let tAviso;
function avisar(texto, desfazer) {
  const a = $('#aviso'); a.innerHTML = `<div><span>${e(texto)}</span>${desfazer ? '<button id="bDesfazer">Desfazer</button>' : ''}</div>`;
  if (desfazer) $('#bDesfazer').onclick = () => { a.innerHTML = ''; tentarSalvar(desfazer, 'Desfeito.'); };
  clearTimeout(tAviso); tAviso = setTimeout(() => { a.innerHTML = ''; }, desfazer ? 8000 : 4000);
}
async function tentarSalvar(f, ok, desfazer) { try { await f(); if (ok) avisar(ok, desfazer); return true; } catch { avisar('Não deu para salvar. Confira a internet e tente de novo.'); return false; } }

/* ---------- treino ---------- */
const folhaTreino = id => () => {
  const t = loja.treinos.get(id); if (!t) return null;
  const c = contexto(), k = t.corridaId && loja.corridas.get(t.corridaId), aberto = t.status === 'planejado', fut = t.data >= c.hoje, seg = segTreino(t), pr = partePrincipal(t);
  return { titulo: cap(dataCurta(t.data)), viva: true, html: `<div class="cor t-${t.tipo}"><h3 style="font:600 28px/1.1 var(--num)">${e(t.titulo)}</h3>
      <div class="linhaNum" style="margin-top:10px"><p class="num"><b>${fmtKm(t.km)}</b> km</p><dl><div><dt>Ritmo por km</dt><dd>${pr?.ritmo ? fmtFaixa(pr.ritmo) : 'livre'}</dd></div><div><dt>Tempo</dt><dd>${cerca(seg)}</dd></div></dl></div></div>
    ${t.objetivo ? `<p>${e(t.objetivo)}</p>` : ''}
    <section class="bloco"><h2>Partes do treino</h2><ol class="linhas partes">${(t.partes || []).map(p => `<li>${perfil({ tipo: t.tipo, partes: [{ ...p, vezes: p.vezes ? Math.min(p.vezes, 4) : 0 }] })}<span><strong style="font-weight:600">${e(p.nome)}</strong><span class="peq" style="display:block">${p.ritmo ? `${fmtFaixa(p.ritmo)} por km` : ''}${p.pausaKm ? `, ${p.pausaKm * 1000} m de trote entre eles` : ''}</span></span><b>${fmtKm(kmParte(p), 2)} km</b></li>`).join('')}</ol></section>
    ${t.status === 'perdido' ? `<p><strong>Treino perdido${t.motivo ? ': ' + e(t.motivo.toLowerCase()) : ''}.</strong></p>` : ''}
    <div class="bts">${k ? `<button class="bt" data-a="corrida" data-id="${e(t.corridaId)}">Ver corrida</button>` : t.status === 'perdido' ? `<button class="bt" data-a="desperder" data-id="${e(id)}">Eu fiz, sim</button>` : t.data <= c.hoje ? `<button class="bt" data-a="registrar" data-id="${e(id)}">Registrar corrida</button>` : ''}
      ${aberto && !fut ? `<button class="bt b2" data-a="perdi" data-id="${e(id)}">Não fiz</button>` : ''}${aberto && fut && t.tipo !== 'prova' ? `<button class="bt b2" data-a="mover" data-id="${e(id)}">Mudar de dia</button>` : ''}${aberto && t.tipo !== 'prova' ? `<button class="bt b2" data-a="editar" data-id="${e(id)}">Editar</button>` : ''}</div>
    ${aberto && fut && t.tipo !== 'prova' ? `<button class="lk" data-a="excluirTreino" data-id="${e(id)}">Tirar este treino do plano</button>` : ''}` };
};

/* mudar de dia: troca os dois quando o dia já tem treino */
const trocar = (id, data) => l => { const t = l.find(x => x.id === id), o = l.find(x => x.data === data && x.id !== id && x.status === 'planejado'), de = t.data; t.data = data; if (o) o.data = de; return l; };
const folhaMover = id => () => {
  const t = loja.treinos.get(id); if (!t) return null;
  const c = contexto(), dias = diasSemana(c, semanaDe(c, t.data)).filter(d => d >= c.hoje && d !== t.data && !noDia(c.corridas, d).length);
  return { titulo: 'Mudar de dia', html: `<p><strong>${e(t.titulo)}, ${fmtKm(t.km)} km.</strong> Está em ${DIAS[diaSem(t.data)]}, ${dataLonga(t.data)}.</p>
    ${dias.length ? `<ul class="linhas">${dias.map(d => { const o = noDia(c.treinos, d).find(x => x.status === 'planejado'), r = conferirMudanca(c, trocar(id, d), [t.data, d]);
      return `<li><button class="linha" data-a="moverPara" data-id="${e(id)}" data-d="${d}"><span class="diaN"><small>${DIAS3[diaSem(d)]}</small><b>${dt(d).getDate()}</b></span><span><strong>${o ? `Trocar com ${e(o.titulo.toLowerCase())}` : 'Dia sem treino'}</strong><span class="peq">${r.length ? e(r[0].texto) : 'Dentro das regras de segurança.'}</span></span>${r.length ? `<span style="color:var(--m-forte);display:grid">${ic('alerta')}</span>` : ic('indo')}</button></li>`; }).join('')}</ul><p class="peq">Para levar o treino a outra semana, peça ao Claude.</p>`
    : '<p>Não sobrou outro dia nesta semana. Para levar o treino a outra semana, peça ao Claude.</p>'}` };
};

/* editar ou adicionar */
let ed = null;
function lerEd() { const f = id => $('#' + id, folha), g = f('e-form'); if (!g) return; Object.assign(ed, { tipo: g.elements.tipo.value, data: f('e-data').value, km: f('e-km').value, de: f('e-de').value, ate: f('e-ate').value, obs: f('e-obs').value }); }
function treinoEd() {
  const km = lerKm(ed.km), a = lerTempo(ed.de), b = lerTempo(ed.ate), ritmo = a || b ? [Math.min(a || b, b || a), Math.max(a || b, b || a)] : null, velho = ed.id && loja.treinos.get(ed.id);
  if (!km || !ed.data) return null;
  return { ...(velho || { status: 'planejado', corridaId: null }), data: ed.data, tipo: ed.tipo, titulo: velho && velho.tipo === ed.tipo ? velho.titulo : { leve: 'Corrida leve', forte: 'Treino forte', longo: 'Corrida longa' }[ed.tipo], km, partes: ajustarPartes(velho, ed.tipo, km, ritmo), objetivo: ed.obs.trim() };
}
function conferirEd() {
  const t = treinoEd(), o = $('#e-regras', folha); if (!o) return;
  if (!t) { o.innerHTML = ''; return; }
  const id = ed.id || 'novo', r = conferirMudanca(contexto(), l => [...l.filter(x => x.id !== id), { id, ...t }], [t.data, ed.id ? loja.treinos.get(ed.id).data : t.data]);
  o.innerHTML = r.length ? r.map(x => `<li class="regra ruim">${ic('alerta')}<div><h3>${x.nome}: fora do limite</h3><p class="peq">${e(x.texto)}</p></div></li>`).join('') : `<li class="regra">${ic('ok')}<div><h3>Dentro das regras de segurança</h3></div></li>`;
}
const folhaEditar = () => ({ titulo: ed.id ? 'Editar treino' : 'Adicionar treino', depois: conferirEd, html: `<form id="e-form" style="display:grid;gap:22px">
    <fieldset><legend>Tipo</legend><div class="opcoes" style="margin-top:8px">${['leve', 'forte', 'longo'].map(v => `<label><input type="radio" name="tipo" value="${v}" ${ed.tipo === v ? 'checked' : ''}><span>${TIPOS[v].nome}</span></label>`).join('')}</div></fieldset>
    <div class="lado"><div class="campo"><label for="e-data">Dia</label><input type="date" id="e-data" value="${e(ed.data)}" min="${hoje()}"></div><div class="campo"><label for="e-km">Distância (km)</label><input type="text" id="e-km" inputmode="decimal" autocomplete="off" value="${e(ed.km)}" placeholder="6"></div></div>
    <fieldset><legend>Ritmo por km</legend><div class="lado" style="margin-top:8px"><input type="text" id="e-de" inputmode="numeric" autocomplete="off" data-tempo aria-label="De, minutos por km" value="${e(ed.de)}" placeholder="7:00"><input type="text" id="e-ate" inputmode="numeric" autocomplete="off" data-tempo aria-label="Até, minutos por km" value="${e(ed.ate)}" placeholder="7:40"></div></fieldset>
    <div class="campo"><label for="e-obs">Anotação (opcional)</label><textarea id="e-obs">${e(ed.obs)}</textarea></div>
    <ul class="linhas" id="e-regras" aria-live="polite"></ul><p class="erro" id="e-erro" role="alert"></p>
    <button class="bt" type="submit">Salvar</button></form>` });

/* ---------- registrar corrida ---------- */
const CHAVE = 'folego-rascunho'; let reg = null, enviando = false, erroFoto = '';
const guardarReg = () => { if (!demo) try { reg ? localStorage.setItem(CHAVE, JSON.stringify(reg)) : localStorage.removeItem(CHAVE); } catch { /* sem rascunho neste navegador */ } };
const regVazio = () => ({ id: '', treinoId: '', data: hoje(), km: '', tempo: '', sent: '', doeu: '', onde: '', forca: '', nota: '', foto: '' });
const semCorrida = c => c.treinos.filter(t => t.status !== 'feito' && t.data <= c.hoje && difDias(t.data, c.hoje) <= 14).sort((a, b) => porData(b, a));
function iniciarReg(id, data) {
  erroFoto = ''; if (reg?.id) apagarFoto(reg.foto); // edição abandonada com imagem nova
  const c = contexto(), t = id && loja.treinos.get(id);
  if (!reg || reg.id || (id && reg.treinoId !== id)) { const foto = reg && !reg.id ? reg.foto : ''; reg = { ...regVazio(), foto }; }
  if (t) Object.assign(reg, { treinoId: id, data: t.data <= c.hoje ? t.data : c.hoje });
  else if (data) Object.assign(reg, { treinoId: '', data });
  else if (!reg.treinoId && !reg.km && !reg.foto) { const s = semCorrida(c).find(x => x.status === 'planejado'); if (s) Object.assign(reg, { treinoId: s.id, data: s.data }); }
}
const leitor = rotulo => `<input type="file" id="r-arq" accept="image/png,image/jpeg,image/webp" aria-label="${rotulo}">`;
const erroDaFoto = () => erroFoto ? `<p class="erro" role="alert" style="margin-top:10px">${e(erroFoto)}</p>` : '';
const areaFoto = () => loja.fotos === null && !reg.foto ? '<p class="papel">Aqui não dá para enviar imagem. Preencha a distância e o tempo.</p>' : enviando ? `<div class="envio" role="status">${ic('foto')}<strong>Enviando a imagem…</strong></div>`
  : reg.foto ? `<div class="foto"><button type="button" class="ver" data-a="ampliarFoto" aria-label="Ver a imagem maior ou menor"><img src="${e(urlFoto(reg.foto))}" alt="Imagem escolhida"></button><div><strong>Imagem enviada</strong><p class="peq">Toque nela e confira se dá para ler os números. O Claude vê esta mesma imagem.</p><div class="lks"><label class="lk">Trocar${leitor('Trocar a imagem')}</label><button type="button" class="lk" data-a="tirarFoto">Tirar</button></div></div></div>${erroDaFoto()}`
  : `<div class="envio">${ic('foto')}<strong>Escolher a imagem do Strava</strong><span class="peq">Com o mapa e as estatísticas</span>${leitor('Escolher a imagem do Strava')}</div>${erroDaFoto()}`;
const contaRitmo = () => { const km = lerKm(reg.km), s = lerTempo(reg.tempo); return km && s ? `Ritmo: ${fmtRitmo(s / km)} por km.` : reg.foto ? 'Pode deixar em branco: o Claude lê na imagem.' : 'Sem imagem, preencha os dois.'; };
const folhaReg = () => {
  const c = contexto(), op = semCorrida(c), at = reg.treinoId && loja.treinos.get(reg.treinoId); if (at && !op.some(t => t.id === reg.treinoId)) op.unshift({ id: reg.treinoId, ...at });
  const radio = (nome, val, txt, sub) => `<label><input type="radio" name="${nome}" value="${val}" ${reg[nome] === val ? 'checked' : ''}><span>${txt}${sub ? `<small>${sub}</small>` : ''}</span></label>`;
  return { titulo: reg.id ? 'Editar corrida' : 'Registrar corrida', html: `<form id="r-form" style="display:grid;gap:24px">
    <div id="r-foto">${areaFoto()}</div>
    <div class="campo"><label for="r-treino">Treino</label><select id="r-treino"><option value="">Corrida extra, fora do plano</option>${op.map(t => `<option value="${e(t.id)}" ${t.id === reg.treinoId ? 'selected' : ''}>${dataMini(t.data)}: ${e(t.titulo)}, ${fmtKm(t.km)} km</option>`).join('')}</select></div>
    <div class="lado"><div class="campo"><label for="r-km">Distância (km)</label><input type="text" id="r-km" inputmode="decimal" autocomplete="off" value="${e(reg.km)}" placeholder="7,0"></div><div class="campo"><label for="r-tempo">Tempo</label><input type="text" id="r-tempo" inputmode="numeric" autocomplete="off" data-tempo value="${e(reg.tempo)}" placeholder="51:20"></div><p class="peq" id="r-conta" style="grid-column:1/-1;margin-top:-4px" aria-live="polite">${contaRitmo()}</p>
      <div class="campo" style="grid-column:1/-1"><label for="r-data">Dia da corrida</label><input type="date" id="r-data" value="${e(reg.data)}" max="${hoje()}"></div></div>
    <fieldset><legend>Como foi?</legend><div class="opcoes" style="margin-top:8px">${Object.entries(SENT).map(([v, t]) => radio('sent', v, t)).join('')}</div></fieldset>
    <fieldset><legend>Doeu alguma coisa?</legend><div class="opcoes" style="margin-top:8px">${radio('doeu', 'nao', 'Não')}${radio('doeu', 'sim', 'Sim')}</div></fieldset>
    <div id="r-dor" ${reg.doeu === 'sim' ? '' : 'hidden'} style="display:grid;gap:20px">${camposDor('r', reg)}</div>
    <div class="campo"><label for="r-nota">Quer anotar algo? (opcional)</label><textarea id="r-nota" placeholder="Calor, subida, sono">${e(reg.nota)}</textarea></div>
    <p class="erro" id="r-erro" role="alert"></p><button class="bt" type="submit">Salvar corrida</button></form>` };
};
const camposDor = (p, v) => `<div class="campo"><label for="${p}-onde">Onde?</label><input type="text" id="${p}-onde" autocomplete="off" value="${e(v.onde)}" placeholder="Joelho direito"></div>
  <fieldset><legend>Quanto?</legend><div class="opcoes pilhada" style="margin-top:8px">${[['leve', 'Leve', 'Some depois que aqueço'], ['media', 'Média', 'Incomoda enquanto corro'], ['forte', 'Forte', 'Dói ao andar ou me faz mancar']].map(([a, b, s]) => `<label><input type="radio" name="forca" value="${a}" ${v.forca === a ? 'checked' : ''}><span>${b}<small>${s}</small></span></label>`).join('')}</div></fieldset>`;
function lerReg() {
  const g = $('#r-form', folha); if (!g) return;
  Object.assign(reg, { treinoId: $('#r-treino', g).value, data: $('#r-data', g).value, km: $('#r-km', g).value, tempo: $('#r-tempo', g).value, sent: g.elements.sent.value, doeu: g.elements.doeu.value, onde: $('#r-onde', g).value, forca: g.elements.forca.value, nota: $('#r-nota', g).value });
  guardarReg();
}
async function salvarReg() {
  lerReg();
  const km = reg.km.trim() ? lerKm(reg.km) : null, seg = reg.tempo.trim() ? lerTempo(reg.tempo) : null;
  const erro = enviando ? 'Espere a imagem terminar de enviar.' : reg.km.trim() && !km ? 'Confira a distância. Exemplo: 7,2.' : reg.tempo.trim() && !seg ? 'Confira o tempo. Exemplo: 51:20.'
    : !reg.foto && (!km || !seg) ? 'Envie a imagem ou preencha distância e tempo.' : !reg.data || reg.data > hoje() ? 'Confira o dia da corrida.' : !reg.sent ? 'Conte como foi: fácil, bom ou difícil.' : !reg.doeu ? 'Diga se doeu alguma coisa.' : reg.doeu === 'sim' && !reg.forca ? 'Diga quanto doeu.' : '';
  $('#r-erro', folha).textContent = erro; if (erro) return;
  const id = reg.id || (reg.novo ||= novoId('c')), velha = reg.id && loja.corridas.get(reg.id), dor = reg.doeu === 'sim' ? { onde: reg.onde.trim(), forca: reg.forca } : null;
  const nova = { ...(velha || { criado: new Date().toISOString() }), data: reg.data, treinoId: reg.treinoId || null, km, seg, sentimento: reg.sent, dor, nota: reg.nota.trim(), imagem: reg.foto || null, origem: reg.foto ? 'imagem' : 'digitado', avaliacao: null };
  /* mudou só a anotação: a avaliação do Claude continua valendo */
  if (velha && ['data', 'treinoId', 'km', 'seg', 'sentimento', 'imagem'].every(c => (velha[c] ?? null) === nova[c]) && ['onde', 'forca'].every(c => (velha.dor?.[c] || '') === (dor?.[c] || ''))) nova.avaliacao = velha.avaliacao || null;
  const b = $('button[type=submit]', folha); b.disabled = true; b.textContent = 'Salvando…';
  const deu = await tentarSalvar(async () => {
    await gravar('corridas', id, nova);
    if (velha?.treinoId && velha.treinoId !== nova.treinoId && loja.treinos.has(velha.treinoId)) await mudar('treinos', velha.treinoId, { status: 'planejado', corridaId: null });
    if (nova.treinoId && loja.treinos.has(nova.treinoId)) await mudar('treinos', nova.treinoId, { status: 'feito', corridaId: id, motivo: null });
  });
  if (!deu) { b.disabled = false; b.textContent = 'Salvar corrida'; $('#r-erro', folha).textContent = 'Não deu para salvar. O que você preencheu continua aqui.'; return; }
  if (velha && velha.imagem !== nova.imagem) apagarFoto(velha.imagem, id);
  reg = null; guardarReg();
  if (nova.avaliacao) { fechar(); return avisar('Corrida salva.'); }
  if (dor?.forca === 'forte') return parar(dor, `na corrida de ${dataMini(nova.data)}`);
  abrir(() => ({ titulo: 'Corrida salva', semVolta: true, depois: voltarFala, html: `${loja.modo === 'nuvem' ? `<p>${nova.imagem ? 'A corrida e a imagem já estão' : 'A corrida já está'} no banco de dados.${nova.imagem && !km ? ' O Claude lê os números na imagem.' : ''}</p>` : ''}<section class="papel bloco">${formAvaliar()}</section><button class="bt b2" data-a="fechar">Agora não</button>` }), true);
}

/* ---------- corrida ---------- */
const avaliacao = a => `<p>${e(a.texto)}</p>${a.pontos?.length ? `<ul class="pontos">${a.pontos.map(p => `<li class="${p.ok ? '' : 'at'}">${ic(p.ok ? 'certo' : 'alerta')}<span>${e(p.texto)}</span></li>`).join('')}</ul>` : ''}${a.plano ? `<p><strong>${e(a.plano)}</strong></p>` : ''}`;
const folhaCorrida = id => () => {
  const k = loja.corridas.get(id); if (!k) return null;
  const t = treinoDa(k), r = ritmoDe(k), foto = urlFoto(k.imagem), a = k.avaliacao, pr = t && partePrincipal(t), m = t ? Math.max(t.km, k.km || 0) : 0;
  return { titulo: nomeCorrida(k), viva: true, html: `<p class="peq">${cap(DIAS[diaSem(k.data)])}, ${dataLonga(k.data)}</p>
    ${a ? '' : `<section class="chama"><div>${falta()}</div><p>Ele compara com o plano e diz se algo muda.</p>${lendo() ? '' : '<button class="bt" data-a="levar">Pedir avaliação</button>'}</section>`}
    <dl class="nums"><div><dt>Distância</dt><dd>${k.km ? fmtKm(k.km, 2) : '?'}</dd></div><div><dt>Tempo</dt><dd>${k.seg ? fmtTempo(k.seg) : '?'}</dd></div><div><dt>Por km</dt><dd>${r ? fmtRitmo(r) : '?'}</dd></div></dl>
    ${k.km ? '' : '<p>O Claude vai ler estes números na imagem.</p>'}
    ${foto ? `<button class="grande" data-a="ampliar" aria-label="Ver a imagem inteira"><img src="${e(foto)}" alt="Imagem da corrida, com mapa e estatísticas"></button>` : ''}
    ${a ? `<section class="papel bloco"><h2>Avaliação do Claude</h2>${avaliacao(a)}</section>` : ''}
    ${t && k.km ? `<section class="papel bloco"><h2>Planejado e feito</h2><div class="versus t-${t.tipo}"><div class="f pl"><span>Planejado</span><i style="width:${t.km / m * 100}%"></i><b>${fmtKm(t.km)} km</b></div><div class="f"><span>Feito</span><i style="width:${k.km / m * 100}%"></i><b>${fmtKm(k.km, 2)} km</b></div></div>${pr?.ritmo ? `<p class="peq">${pr === t.partes[0] || t.partes.length < 2 ? 'Ritmo pedido' : `Ritmo pedido na parte principal`}: ${fmtFaixa(pr.ritmo)} por km. Sua média na corrida toda: ${r ? fmtRitmo(r) : '?'}.</p>` : ''}</section>` : ''}
    <section class="papel bloco"><h2>Como foi</h2><p>${SENT[k.sentimento] || '–'}. ${k.dor ? `Dor ${FORCA[k.dor.forca] || ''}${k.dor.onde ? `: ${e(k.dor.onde)}` : ''}.` : 'Sem dor.'}</p>${k.nota ? `<p class="peq">${e(k.nota)}</p>` : ''}</section>
    <div class="bts"><button class="bt b2" data-a="editarCorrida" data-id="${e(id)}">Editar</button><button class="bt perigo" data-a="excluirCorrida" data-id="${e(id)}">Excluir</button></div>` };
};

/* ---------- não estou bem, treino perdido, dor forte, pausa ---------- */
let mal = null;
const opcoes = (nome, ops, v) => `<div class="opcoes" style="margin-top:8px">${ops.map(([a, b]) => `<label><input type="radio" name="${nome}" value="${a}" ${v === a ? 'checked' : ''}><span>${b}</span></label>`).join('')}</div>`;
const folhaMal = () => ({ titulo: mal.perdido ? 'Treino perdido por dor' : 'Não estou bem', html: `<form id="m-form" style="display:grid;gap:22px">${mal.perdido ? '' : `<fieldset><legend>O que está acontecendo?</legend>${opcoes('motivo', [['cansaco', 'Cansaço'], ['dor', 'Dor'], ['doente', 'Doente'], ['outro', 'Outra coisa']], mal.motivo)}</fieldset>`}
    <div id="m-dor" ${mal.motivo === 'dor' ? '' : 'hidden'} style="display:grid;gap:20px">${camposDor('m', mal)}</div>
    <div class="campo"><label for="m-nota">Quer contar mais? (opcional)</label><textarea id="m-nota">${e(mal.nota)}</textarea></div><p class="erro" id="m-erro" role="alert"></p><button class="bt" type="submit">Salvar</button></form>` });
async function salvarMal() {
  const g = $('#m-form', folha); Object.assign(mal, { motivo: g.elements.motivo?.value ?? mal.motivo, onde: $('#m-onde', g).value.trim(), forca: g.elements.forca.value, nota: $('#m-nota', g).value.trim() });
  const erro = !mal.motivo ? 'Escolha uma das opções.' : mal.motivo === 'dor' && !mal.forca ? 'Diga quanto dói.' : ''; $('#m-erro', folha).textContent = erro; if (erro) return;
  const d = hoje(), t = mal.id && loja.treinos.get(mal.id), dor = mal.motivo === 'dor' ? { onde: mal.onde, forca: mal.forca } : null, nome = { cansaco: 'cansaço', dor: `dor ${FORCA[mal.forca]}${mal.onde ? ` (${mal.onde})` : ''}`, doente: 'estou doente', outro: 'outro motivo' }[mal.motivo];
  const conto = `${nome}${mal.nota ? `. ${mal.nota}` : ''}`, qual = t ? `${t.titulo}, ${fmtKm(t.km)} km` : '';
  if (!await tentarSalvar(async () => {
    if (mal.perdido) await mudar('treinos', mal.id, { status: 'perdido', motivo: 'Dor' });
    else await gravar('dias', d, { bem: false, motivo: mal.motivo, dor, nota: mal.nota, em: new Date().toISOString() });
    if (dor?.forca === 'forte') return;
    await recado(mal.perdido ? 'perdido' : 'nao-bem', mal.perdido ? `Perdi o treino de ${dataMini(t.data)}, ${qual}: ${conto}` : `Não estou bem para treinar em ${dataMini(d)}: ${conto}${t ? `. Treino do dia: ${qual}` : ''}`, { treinoId: mal.id || null });
  })) return;
  if (dor?.forca === 'forte') return parar(dor, mal.perdido ? `no dia do treino de ${dataMini(t.data)}` : 'antes do treino');
  const fala = { cansaco: 'Descanse hoje. Um treino a menos não atrapalha a prova.', dor: 'Não corra hoje. Se a dor não melhorar em alguns dias, procure um médico ou fisioterapeuta.', doente: 'Não corra hoje. Com febre, só volte quando ela tiver passado.', outro: 'Tudo bem. O treino fica em espera.' }[mal.motivo];
  abrir(() => ({ titulo: mal.perdido ? 'Anotado' : 'Treino em espera', semVolta: true, html: `<p>${fala}</p><p>O Claude propõe um ajuste, e nada muda no plano sem o seu sim.</p><div class="bts"><button class="bt" data-a="ajuste">Pedir ajuste</button><button class="bt b2" data-a="fechar">Agora não</button></div>` }), true);
}
async function parar(dor, quando) {
  await tentarSalvar(async () => { await mudarConfig({ status: 'parado', pausa: { motivo: 'dor', desde: hoje(), onde: dor.onde || '' } }); await recado('dor', `Dor forte${dor.onde ? ` (${dor.onde})` : ''} ${quando}. O plano está parado desde ${dataMini(hoje())}`); });
  abrir(() => ({ titulo: 'Dor forte', classe: 'pare', semVolta: true, html: `<h3>Pare de correr por agora</h3><p>Procure um médico antes do próximo treino. O plano fica parado até você dizer que pode voltar.</p><p>Dor no peito, falta de ar fora do normal ou desmaio: ligue já para 112 em Portugal ou 192 no Brasil.</p><div class="bts"><button class="bt" data-a="fechar">Entendi</button></div>` }), true);
}
const folhaPerdi = id => () => ({ titulo: 'Treino perdido', html: `<p><strong>${e(loja.treinos.get(id)?.titulo)}, ${dataMini(loja.treinos.get(id)?.data || hoje())}.</strong> Acontece. O que houve?</p><div class="bts">${['Falta de tempo', 'Cansaço', 'Dor', 'Doente', 'Outro motivo'].map(m => `<button class="bt b2" data-a="perdido" data-id="${e(id)}" data-v="${m}">${m}</button>`).join('')}</div>` });
const folhaPausa = () => ({ titulo: 'Pausar o plano', html: `<p>Os treinos somem da tela e ninguém cobra nada. Na volta, o app mostra um retorno aos poucos, para você aprovar.</p><div class="bts">${[['ferias', 'Férias'], ['doenca', 'Doença'], ['lesao', 'Lesão']].map(([v, t]) => `<button class="bt b2" data-a="pausar" data-v="${v}">${t}</button>`).join('')}</div>` });

/* ---------- o Claude, em segundo plano ----------
   Cada pedido é um documento em `recados`, com tipo "pedido": a conversa (falas), a resposta e a etapa. A pessoa pode fechar a tela, ou o app, e o
   pedido continua de onde parou. A avaliação é salva assim que chega. O plano só muda com o sim, dado aqui na tela.
   etapa: lendo (falta o Claude responder), gravando (salvando a avaliação), pronto (a pessoa lê ou decide) e mudando (ela disse sim).
   A rotina nova e a volta de uma pausa são contas do app: já nascem em `pronto`, com a proposta. */
const pedidos = () => lista('recados').filter(r => r.tipo === 'pedido').sort(porEm), aberto = () => pedidos().filter(d => d.aberto).pop();
const emUmaLinha = r => r.resumo || r.mudancas.filter(m => !m.app).slice(0, 3).map(m => `${(m.antes || m.depois).titulo}: ${m.depois ? comoFica({ ...loja.treinos.get(m.id), ...m.antes, ...m.depois }) : 'fora do plano'}.`).join(' '); // a proposta, contada pelo Claude ou pelo que muda
const guardar = (id, campos) => gravar('recados', id, { ...loja.recados.get(id), ...campos });
const propoe = r => r.mudancas.length > 0 || !!r.config, decide = d => d?.etapa === 'pronto' && (d.resposta.pergunta || propoe(d.resposta)); // a pessoa ainda precisa responder
const SEM_IA = ['sem_ia', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];
const ERRO_IA = {
  rate_limited: 'Você chegou ao limite de uso do Claude por agora. O pedido está guardado: tente de novo mais tarde.', session_expired: 'O Claude pede que você entre de novo na sua conta. Depois, abra o app outra vez.',
  refused: 'O Claude não respondeu a este texto. Desista deste pedido e escreva de outro jeito.', not_granted: 'O app ficou sem permissão para usar o Claude. Feche o app, abra de novo e escolha permitir.',
  sem_ia: 'Neste aparelho o Claude não responde dentro do app. O pedido está guardado, e a resposta sai sozinha quando você abrir o app no computador.', outro: 'Pode ter sido a internet. O pedido está guardado.',
};
let fazendo = null, cortar = null, trabalho = Promise.resolve(), saiu = false, rascunho = '', querMudar = false; // fazendo: { id, feito, total, desde }. saiu: o app ficou escondido enquanto o Claude lia

const temPendente = p => p.recados.length + p.corridas.length + p.semana + p.minhas.length > 0;
/* Mostra na hora e salva em seguida. Se não salvar, volta ao que era. */
async function adiantar(id, campos, ok) {
  const velho = loja.recados.get(id), novo = { ...velho, ...campos }; loja.recados.set(id, novo); desenhar();
  const deu = await tentarSalvar(() => gravar('recados', id, novo), ok);
  if (!deu) { velho ? loja.recados.set(id, velho) : loja.recados.delete(id); desenhar(); }
  return deu;
}
/* O que a pessoa manda enquanto o Claude lê, ou em resposta a ele, continua a mesma conversa. Uma conversa nova não interrompe o que está sendo salvo. */
async function enviarAoClaude(fala) {
  const d = aberto(), segue = d && !d.resposta?.conta && d.etapa !== 'mudando' && (d.etapa !== 'pronto' || decide(d) || pilha.includes(folhaClaude)), id = segue ? d.id : novoId('p');
  if (fazendo?.id === id) cortar(); else if (d && !segue && d.etapa === 'pronto' && !decide(d)) guardar(d.id, { aberto: false, decisao: 'lida' }).catch(() => {});
  const salvou = adiantar(id, { tipo: 'pedido', texto: fala ? `Pedi ao Claude: ${fala}` : `Enviei para avaliação: ${pendencias(contexto()).join('; ')}`, data: hoje(), em: segue ? d.em : new Date().toISOString(), aberto: true, etapa: 'lendo',
    falas: [...(segue ? d.falas : []), ...(fala ? [{ de: 'voce', texto: fala }] : [])], resposta: null, erro: '', aparelho: /iPhone|iPad|Android/.exec(navigator.userAgent)?.[0] || 'computador' });
  fechar(); const deu = await salvou; if (deu) rascunho = '';
  if (deu || loja.recados.get(id)?.etapa === 'lendo') processar(id); // sem salvar, o que estava sendo lido continua
}
/* Um pedido de cada vez. Se a pessoa manda mais alguma coisa enquanto o Claude lê, a leitura para e recomeça com tudo. */
function processar(id) { if (fazendo?.id === id) cortar(); trabalho = trabalho.then(() => andar(id)); return trabalho; }
async function andar(id) {
  const vez = new AbortController(), vale = etapa => !vez.signal.aborted && loja.recados.get(id)?.aberto && loja.recados.get(id).etapa === etapa;
  cortar = () => vez.abort(); fazendo = { id, desde: Date.now() }; saiu = document.hidden; desenhar(); let denovo = false;
  try {
    if (vale('lendo')) {
      const resposta = await perguntar(loja.recados.get(id), vez.signal); if (!vale('lendo')) return; // parou, mudou ou outra tela já respondeu
      await guardar(id, { etapa: 'gravando', erro: '', resposta, falas: [...loja.recados.get(id).falas, { de: 'claude', texto: [resposta.fala, resposta.resumo && `Proposta: ${resposta.resumo}`, resposta.pergunta?.texto].filter(Boolean).join(' ') }] });
    }
    if (vale('gravando')) { await gravarResposta(loja.recados.get(id)); if (vale('gravando')) await guardar(id, { etapa: 'pronto', erro: '' }); }
    if (vale('mudando')) await mudarPlano({ id, ...loja.recados.get(id) });
  } catch (er) {
    const code = er?.code || 'outro'; if (vez.signal.aborted) return; if (SEM_IA.includes(code)) loja.ia = null;
    denovo = saiu && vale('lendo') && !ERRO_IA[code]; // o iPhone corta a ligação quando o app sai da tela: na volta, tenta mais uma vez
    if (!denovo && loja.recados.get(id)) { const erro = SEM_IA.includes(code) ? 'sem_ia' : code; loja.recados.set(id, { ...loja.recados.get(id), erro }); await guardar(id, { erro }).catch(() => {}); }
  } finally { fazendo = null; cortar = null; desenhar(); }
  if (denovo) { if (document.hidden) await new Promise(ok => document.addEventListener('visibilitychange', ok, { once: true })); return andar(id); }
}
/* A leitura. A proposta que passa dos limites volta para o Claude até duas vezes, com o motivo. */
async function perguntar(d, signal) {
  if (loja.ia === undefined && !demo) await iaPronta; if (!loja.ia && !demo) throw { code: 'sem_ia' };
  const max = demo ? 0 : (await loja.ia.limits().catch(() => null))?.images?.maxCount || 0, comNumeros = k => k.km && k.seg ? 1 : 0, revisoes = lista('semanas').sort((a, b) => b.id - a.id).slice(0, 2);
  const negadas = pedidos().filter(x => x.decisao === 'nao' && !x.resposta.conta && x.data >= soma(hoje(), -14)).slice(-3).map(x => ({ dia: x.data, proposta: emUmaLinha(x.resposta) })); let recusa = [], r, p, em, cega = false;
  for (let vez = 0; vez < 3; vez++) {
    const c = contexto(); p = pendentes(c); em = new Date().toISOString();
    const vistas = cega ? [] : (await Promise.all(p.corridas.filter(k => k.imagem).sort((a, b) => comNumeros(a) - comNumeros(b)).slice(0, max).map(async k => ({ id: k.id, foto: await baixarFoto(k.imagem).catch(() => null) })))).filter(x => x.foto);
    const pedir = () => loja.ia.json(pedidoIA(c, p, { falas: d.falas, revisoes, negadas, imagens: vistas.map(x => x.id), recusa, torta: d.erro === 'invalid_json' }), { signal, ...(vistas.length && { images: vistas.map(x => x.foto) }) });
    let bruta; try { bruta = await (demo ? respostaVitrine(c, p, d.falas) : pedir()); } catch (er) { if (!['image_rejected', 'images_unavailable'].includes(er?.code) || cega) throw er; cega = true; vez--; continue; } // sem a imagem, o Claude ainda avalia o que tem números
    /* a pessoa continuou usando o app: a corrida que ela mudou espera a próxima avaliação, e a proposta é conferida com o plano de agora */
    const agora = contexto(); p = { ...p, corridas: p.corridas.filter(k => ['data', 'km', 'seg', 'treinoId', 'sentimento', 'avaliacao'].every(x => (loja.corridas.get(k.id)?.[x] ?? null) === (k[x] ?? null))) };
    r = lerIA(agora, p, bruta); if (!(r.fala || r.pergunta || r.corridas.length || r.mudancas.length || r.revisao)) throw { code: 'invalid_json' };
    if (!r.falhas.length) break; recusa = r.falhas;
  }
  const { falhas, revisao, ...resto } = r;
  return { em, nota: novoId('m'), ...resto, ...(falhas.length && { mudancas: [], config: null, resumo: '', detalhe: '', atencao: [], barrada: falhas.slice(0, 4) }), revisao: revisao ? { semana: p.semana, texto: revisao } : null, avisos: p.recados.map(x => x.id), minhas: p.minhas.length > 0 };
}
/* Tudo o que é salvo pode ser refeito: se a internet cair no meio, tentar de novo repete sem estragar nada. */
async function gravarResposta({ resposta: r }) {
  for (const k of r.corridas) { const a = loja.corridas.get(k.id); if (a && (!a.km || a.km === k.km) && (!a.seg || a.seg === k.seg)) await mudar('corridas', k.id, { km: k.km, seg: k.seg, avaliacao: k.avaliacao }); }
  if (r.revisao) await gravar('semanas', String(r.revisao.semana), { revisao: r.revisao.texto, em: r.em });
  if (!r.pergunta && !propoe(r)) await fecharAvisos(r);
}
async function fecharAvisos(r, mudou) { // conferidas: as mudanças que a pessoa fez até a hora em que o Claude leu
  if (mudou || r.minhas) await gravar('mudancas', r.nota, { em: mudou ? new Date().toISOString() : r.em, quem: r.conta ? 'app' : 'claude', texto: mudou || 'Conferi as mudanças que você fez. O plano segue assim.' });
  for (const id of r.avisos || []) if (loja.recados.get(id)?.aberto) await mudar('recados', id, { aberto: false });
}
const comCalma = async f => { for (let i = 1; ; i++) try { return await f(); } catch (er) { if (er?.code !== 'resource_exhausted' || i > 4) throw er; await new Promise(ok => setTimeout(ok, i * 1500)); } }; // o banco pede uma pausa quando muita coisa chega junta
const escrever = (id, campos) => loja.treinos.has(id) ? mudar('treinos', id, campos) : gravar('treinos', id, campos);
async function mudarPlano({ id, ...d }) {
  const r = d.resposta, falta = r.mudancas.filter(m => m.depois ? !m.antes || loja.treinos.has(m.id) : loja.treinos.has(m.id)); fazendo.total = falta.length; fazendo.feito = 0;
  for (const m of falta) { await comCalma(() => m.depois ? escrever(m.id, m.depois) : apagar('treinos', m.id)); fazendo.feito++; }
  const vazio = x => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).map(k => [k, null])) : null; // o banco junta os campos de um objeto: para desfazer, os que não existiam voltam a ser nulos
  const criou = !loja.config, antes = !criou && r.config && Object.fromEntries(Object.keys(r.config).map(k => [k, loja.config[k] && vazio(r.config[k]) ? { ...vazio(r.config[k]), ...loja.config[k] } : loja.config[k] ?? null])); if (r.config) await mudarConfig(r.config);
  const resto = r.mudancas.filter(m => m.app); await fecharAvisos(r, `${emUmaLinha(r)}${resto.length ? ` ${encurtam(contexto(), resto)} para caber nos limites.` : ''}`); await guardar(id, { aberto: false, etapa: 'pronto', erro: '', decisao: 'sim' });
  avisar(criou ? 'Pronto, este é o seu plano.' : 'Pronto, o plano mudou.', !criou && (async () => {
    for (const m of r.mudancas) await comCalma(() => !m.antes ? apagar('treinos', m.id) : m.depois ? mudar('treinos', m.id, Object.fromEntries(Object.keys(m.depois).map(k => [k, m.antes[k]]))) : gravar('treinos', m.id, m.antes));
    if (antes) await mudarConfig(antes); await apagar('mudancas', r.nota); await guardar(id, { decisao: 'desfeita' });
  }));
}
/* Uma proposta feita pelas contas do app, sem perguntar ao Claude */
async function propor(texto, r) {
  const id = novoId('p'), em = new Date().toISOString();
  if (await tentarSalvar(() => gravar('recados', id, { tipo: 'pedido', texto, data: hoje(), em, aberto: true, etapa: 'pronto', falas: [{ de: 'claude', texto: r.fala }], erro: '', resposta: { em, nota: novoId('m'), pergunta: null, corridas: [], faltou: [], revisao: null, avisos: [], minhas: false, conta: true, ...r } }))) abrir(folhaClaude, folha.open);
}
/* Na vitrine não há Claude: a resposta é um exemplo, montado com os dados da tela */
async function respostaVitrine(c, p, falas) {
  await new Promise(ok => setTimeout(ok, 2500)); const pedido = falas.some(f => f.de === 'voce'), t = pedido && !p.corridas.length && c.treinos.filter(x => x.status === 'planejado' && x.data > c.hoje && x.tipo !== 'prova').sort(porData)[0];
  return { fala: `Isto é uma vitrine, então esta resposta é só um exemplo.${t ? ' No app de verdade, o Claude lê o seu pedido e propõe a mudança, como abaixo.' : ''}`, resumo: t ? `${t.titulo} de ${dataMini(t.data)} com 1 km a menos.` : '', mudancas: t ? [{ id: t.id, km: t.km - 1 }] : [],
    corridas: p.corridas.map(k => { const a = treinoDa(k), km = k.km || a?.km || 5, dif = a ? km - a.km : 0; return { id: k.id, km, tempo: '45:00', texto: a ? `Você correu ${fmtKm(km, 2)} km, e o plano pedia ${fmtKm(a.km)}.` : `Uma corrida extra de ${fmtKm(km, 2)} km.`, pontos: [{ ok: Math.abs(dif) < 1, texto: Math.abs(dif) < 1 ? 'Distância certa' : dif > 0 ? 'Mais longa do que o pedido' : 'Mais curta do que o pedido' }], plano: 'O plano segue igual.' }; }) };
}
/* O pedido que ficou pela metade quando o app foi fechado continua sozinho, uma vez por abertura. */
let retomou = false;
function retomar() { if (retomou || demo || !confirmado()) return; retomou = true; for (const d of pedidos()) if (d.aberto && d.etapa !== 'pronto' && d.erro !== 'refused') processar(d.id); }

/* a faixa acima das abas: diz como está o pedido, em qualquer tela */
function faixaClaude() {
  const d = aberto(), r = d?.resposta; if (!d) return '';
  const [cor, icone, t, sub] = d.etapa !== 'pronto' && d.erro && fazendo?.id !== d.id ? ['sua', d.erro === 'sem_ia' ? 'espera' : 'alerta', d.erro === 'sem_ia' ? 'Pedido guardado' : d.etapa === 'lendo' ? 'O Claude não respondeu' : 'Faltou salvar uma parte', 'Toque para ver']
    : d.etapa === 'lendo' ? ['', 'gira', 'O Claude está lendo', 'Pode continuar usando o app'] : d.etapa !== 'pronto' ? ['', 'gira', d.etapa === 'mudando' ? 'Mudando o plano' : 'Salvando a avaliação', fazendo?.total > 5 ? `${fazendo.feito} de ${fazendo.total} treinos` : 'Pode continuar usando o app']
    : r.pergunta ? ['sua', 'fala', 'O Claude tem uma pergunta', r.pergunta.texto] : propoe(r) ? ['sua', 'fala', r.conta ? 'Falta o seu sim' : 'O Claude propõe uma mudança', r.resumo || r.fala] : ['', 'ok', r.corridas.length ? r.corridas.length > 1 ? 'Corridas avaliadas' : 'Corrida avaliada' : 'O Claude respondeu', r.fala];
  return `<button class="${cor}" id="bClaude" data-a="claude">${ic(icone)}<span><strong>${t}</strong><small>${e(sub)}</small></span>${ic('indo')}</button>`;
}
function pintarFaixa() { const n = $('#claude'), h = faixaClaude(); if (n._h !== h) { const f = document.activeElement?.id === 'bClaude'; n.innerHTML = n._h = h; if (f) $('#bClaude')?.focus(); } }

/* a tela: escrever, esperar, ler a resposta, responder e decidir */
const comoFica = t => `${dataMini(t.data)}, ${fmtKm(t.km, 2)} km${partePrincipal(t)?.ritmo ? `, ${fmtFaixa(partePrincipal(t).ritmo)} por km` : ''}`;
const bt = (a, t, b2, x = '') => `<button class="bt ${b2 ? 'b2' : ''}" data-a="${a}" ${x}>${t}</button>`;
const campoFala = (rotulo, exemplo, botao, falta = 'Escreva a sua mensagem.') => `<div class="campo"><label for="i-fala">${rotulo}</label><textarea id="i-fala" maxlength="1000" placeholder="${exemplo}"></textarea></div><p class="erro" id="i-erro" role="alert"></p>${bt('enviar', botao, 0, `data-falta="${falta}"`)}`;
const paragrafos = t => (t || '').split('\n').filter(Boolean).map(x => `<p>${e(x)}</p>`).join('');
const voltarFala = () => { const x = $('#i-fala', folha); if (x) x.value = rascunho; };
const formAvaliar = () => campoFala('Observações (opcional)', 'Senti as pernas pesadas. Posso correr na sexta?', 'Enviar para avaliação', '');
const folhaClaude = () => {
  const c = contexto(), d = aberto(), r = d?.resposta, bloco = (titulo, x) => ({ titulo, viva: true, depois: voltarFala, html: `<section class="papel bloco">${x}</section>` });
  if (!c.cfg && !d) return bloco('Criar meu plano', `<p>Primeiro escolha a meta. Depois do seu sim, o plano aparece aqui.</p>${bt('meta', 'Criar meu plano')}`);
  c.cfg ||= r?.config;
  if (!d) return !querMudar && temPendente(pendentes(c)) ? bloco('Avaliação', formAvaliar()) : bloco('Mudar o plano', campoFala('O que você quer mudar?', 'Posso correr na sexta em vez de quinta?', 'Enviar pedido', 'Escreva o que você quer mudar.'));
  if (d.etapa !== 'pronto' && d.erro && fazendo?.id !== d.id) return bloco(d.erro === 'sem_ia' ? 'Pedido guardado' : 'Não deu certo', d.etapa === 'lendo' ? `<p>${ERRO_IA[d.erro] || ERRO_IA.outro}</p><div class="bts">${d.erro === 'refused' ? '' : bt('tentarIA', 'Tentar de novo')}${bt('pararIA', 'Desistir', 1)}</div>` : `<p>Não deu para salvar tudo. Tente de novo: o app continua de onde parou.</p>${bt('tentarIA', 'Continuar')}`);
  if (d.etapa === 'lendo') return bloco('O Claude está lendo', `<p role="status">Pode fechar esta tela e continuar no app. O aviso aparece embaixo quando ele responder.</p><div class="bts">${bt('fechar', 'Continuar no app')}${bt('pararIA', 'Parar', 1)}</div>`);
  if (d.etapa !== 'pronto') return bloco('Salvando', '<p role="status">Pode fechar esta tela. O app termina sozinho.</p>');
  const { corridas, faltou, mudancas, pergunta, revisao, barrada, conta, atencao = [] } = r, sua = d.falas.filter(f => f.de === 'voce').pop()?.texto, vencida = mudancas.length > 0 && venceu(c, mudancas), falhas = mudancas.length && !vencida ? conferirProposta(c, mudancas, r.config) : [];
  const mais = (nome, rotulo, exemplo) => `<details><summary>${nome}</summary><div class="bloco">${campoFala(rotulo, exemplo, 'Enviar')}</div></details>`;
  return { titulo: pergunta ? 'O Claude pergunta' : conta ? 'Como o plano fica' : 'Resposta do Claude', viva: true, depois: voltarFala, html: `${sua ? `<p class="peq">Você escreveu: ${e(sua)}</p>` : ''}${paragrafos(r.fala)}${r.detalhe ? `<section class="papel bloco"><h2>Como o plano fica</h2>${paragrafos(r.detalhe)}</section>` : ''}
    ${corridas.map(k => ({ ...loja.corridas.get(k.id), ...k })).filter(k => k.data).map(k => `<section class="papel bloco"><div><h2>${e(nomeCorrida(k))}</h2><p class="peq">${dataMini(k.data)}: ${fmtKm(k.km, 2)} km em ${fmtTempo(k.seg)}, ${fmtRitmo(ritmoDe(k))} por km.</p></div>${avaliacao(k.avaliacao)}${k.lida ? `<p class="peq">O Claude leu os números na imagem. Se algum estiver errado, corrija.</p>${bt('editarCorrida', 'Corrigir os números', 1, `data-id="${e(k.id)}"`)}` : ''}</section>`).join('')}
    ${faltou.map(k => loja.corridas.get(k)).filter(k => k && !k.avaliacao).map(k => `<p>A corrida de ${dataMini(k.data)} continua sem avaliação. ${k.km && k.seg ? 'Envie de novo.' : 'Abra a corrida, toque em Editar e preencha a distância e o tempo.'}</p>`).join('')}
    ${revisao ? `<section class="papel bloco"><h2>Revisão da semana ${revisao.semana}</h2><p>${e(revisao.texto)}</p></section>` : ''}
    ${barrada ? `<section class="papel bloco"><h2>O plano segue igual</h2><p>O Claude tentou, mas toda mudança passava dos limites de segurança.</p><ul class="pontos">${barrada.map(x => `<li class="at">${ic('alerta')}<span>${x.nome}. ${e(x.texto)}</span></li>`).join('')}</ul></section>` : ''}
    ${atencao.length ? `<ul class="linhas">${atencao.map(x => `<li class="regra ruim">${ic('alerta')}<div><h3>${x.nome}</h3><p class="peq">${e(x.texto)}</p></div></li>`).join('')}</ul>` : ''}
    ${mudancas.length ? `${listaMudancas(c, r)}<ul class="linhas">${falhas.length ? falhas.slice(0, 4).map(x => `<li class="regra ruim">${ic('alerta')}<div><h3>${x.nome}: fora do limite</h3><p class="peq">${e(x.texto)}</p></div></li>`).join('') : vencida ? `<li class="regra ruim">${ic('alerta')}<div><h3>O plano mudou depois desta proposta</h3><p class="peq">Peça outra, com os dados de agora.</p></div></li>` : `<li class="regra">${ic('ok')}<div><h3>Dentro das regras de segurança</h3></div></li>`}</ul>` : ''}
    ${pergunta ? `<section class="papel bloco"><h2>${e(pergunta.texto)}</h2>${pergunta.opcoes.length ? `<div class="bts">${pergunta.opcoes.map(o => bt('responder', e(o), 1, `data-v="${e(o)}"`)).join('')}</div>` : ''}${campoFala(pergunta.opcoes.length ? 'Ou escreva a sua resposta' : 'Sua resposta', '', 'Responder', 'Escreva a sua resposta.')}</section><button class="lk" data-a="encerrar" data-v="sem resposta">Encerrar sem responder</button>`
      : propoe(r) ? `<div class="bts">${falhas.length || vencida ? bt('outraIA', conta ? 'Refazer a conta' : 'Pedir outra proposta') : bt('sim', r.sim || 'Sim, mudar o plano')}${bt('encerrar', r.nao || 'Não mudar', 1, 'data-v="nao"')}</div>${conta ? r.meta && !falhas.length && !vencida ? '<button class="lk" data-a="outraIA">Mudar a distância, o tempo ou a data</button>' : '' : mais('Prefiro outra coisa', 'O que você prefere?', 'Pode ser na sexta?')}`
      : `<div class="bts">${bt('fechar', 'Entendi')}</div>${mais('Responder', 'Sua mensagem', '')}`}` };
};
/* Os treinos que o app encolheu nas semanas seguintes. Um por um seriam dezenas de linhas: quando são muitos, conta por semana. */
const semanasDe = (c, ms) => [...new Set(ms.map(m => semanaDe(c, m.antes.data)))].sort((a, b) => a - b);
const encurtam = (c, ms) => { const ns = semanasDe(c, ms); return ms.length === 1 ? 'Mais um treino encurta' : `Mais ${ms.length} treinos encurtam${ns.length > 1 ? `, da semana ${ns[0]} à ${ns[ns.length - 1]},` : ''}`; };
function semanasCurtas(c, r, ms) {
  const d = { ...c, treinos: aplicar(c.treinos, r.mudancas) }, ns = semanasDe(c, ms), fica = n => `de ${fmtKm(kmPlanejado(c, n))} para ${fmtKm(kmPlanejado(d, n))} km`, fim = ns[ns.length - 1];
  return `<p>Para caber nos limites, as próximas semanas também encurtam: a semana ${ns[0]} vai ${fica(ns[0])}, e a ${fim}, ${fica(fim)}.</p><details><summary>Ver semana por semana</summary><ul class="pilha">${ns.map(n => { const dias = diasSemana(c, n); return `<li><h3>Semana ${n}: ${fica(n)}</h3><p class="peq">${intervalo(dias[0], dias[6])}</p></li>`; }).join('')}</ul></details>`;
}
/* poucas mudanças: uma por uma. Muitas: como ficam as semanas */
function listaMudancas(c, r) {
  const uma = ({ id, antes, depois }) => { const t = loja.treinos.get(id) || antes; return `<li><h3>${e((antes || depois).titulo)}</h3>${antes ? `<p class="peq">Agora: ${comoFica({ ...t, ...antes })}</p>` : ''}<p>${!depois ? 'Sai do plano' : depois.status === 'perdido' ? 'Fica como perdido' : `${antes ? 'Fica' : 'Treino novo'}: ${comoFica({ ...t, ...depois })}`}</p></li>`; };
  const pedidas = r.mudancas.filter(m => !m.app), doApp = r.mudancas.filter(m => m.app);
  if (pedidas.length <= 8) return `<section class="papel bloco"><h2>Mudança no plano</h2><ul class="pilha">${pedidas.map(uma).join('')}</ul>${doApp.length > 6 ? semanasCurtas(c, r, doApp) : doApp.length ? `<details><summary>${encurtam(c, doApp)} para caber nos limites</summary><ul class="pilha">${doApp.map(uma).join('')}</ul></details>` : ''}</section>`;
  const d = { ...c, cfg: { ...c.cfg, ...r.config }, treinos: aplicar(c.treinos, r.mudancas) }, datas = r.mudancas.map(m => m.depois?.data || m.antes?.data).filter(x => x >= c.hoje).sort(), n0 = Math.max(1, semanaDe(d, datas[0] || c.hoje));
  const semana = n => { const dias = diasSemana(d, n), ts = d.treinos.filter(t => dias.includes(t.data) && t.status !== 'perdido').sort(porData); return `<li class="regra" style="display:block"><h3>Semana ${n}, ${intervalo(dias[0], dias[6])}: ${fmtKm(somaKm(ts))} km</h3><p class="peq">${ts.length ? ts.map(t => `${DIAS3[diaSem(t.data)]} ${fmtKm(t.km)} km${t.tipo === 'prova' ? ' (prova)' : ''}`).join(', ') : 'Sem corrida'}</p></li>`; };
  const ns = Array.from({ length: Math.max(0, d.cfg.semanas - n0 + 1) }, (_, i) => n0 + i);
  return `<section class="bloco"><h2>As próximas semanas</h2><ul class="linhas">${ns.slice(0, 4).map(semana).join('')}</ul>${ns.length > 4 ? `<details><summary>Ver até o fim do plano</summary><ul class="linhas">${ns.slice(4).map(semana).join('')}</ul></details>` : ''}</section>`;
}

/* ---------- o que está guardado ---------- */
const comImagem = () => lista('corridas').filter(k => k.imagem).sort((a, b) => porData(b, a));
const folhaImagens = () => { const ks = comImagem(); return { titulo: 'Imagens guardadas', viva: true, html: ks.length ? `<p class="peq">Cada imagem fica junto da corrida dela. Toque para abrir.</p><ul class="galeria">${ks.map(k => `<li><button data-a="corrida" data-id="${e(k.id)}">${urlFoto(k.imagem) ? `<img src="${e(urlFoto(k.imagem))}" alt="" loading="lazy">` : '<i></i>'}<strong>${dataMini(k.data)}</strong><span class="peq">${k.km ? `${fmtKm(k.km, 2)} km` : 'Falta ler'}</span></button></li>`).join('')}</ul>` : '<p>Nenhuma imagem ainda. Elas aparecem aqui quando você registra uma corrida com a imagem do Strava.</p>' }; };
const folhaConversas = () => ({ titulo: 'Conversas com o Claude', viva: true, html: pedidos().reverse().slice(0, 30).map(d => `<section class="papel bloco"><h2>${cap(dataCurta(d.data))}</h2>${d.falas.map(f => `<p><strong>${f.de === 'voce' ? 'Você' : d.resposta?.conta ? 'App' : 'Claude'}:</strong> ${e(f.texto)}</p>`).join('') || `<p>${e(d.texto)}</p>`}${d.decisao === 'sim' ? '<p class="peq">Você aprovou a mudança.</p>' : d.decisao === 'desfeita' ? '<p class="peq">Você aprovou e depois desfez.</p>' : d.decisao === 'nao' ? '<p class="peq">Você manteve o plano como estava.</p>' : ''}</section>`).join('') || '<p>Nenhuma conversa ainda.</p>' });
const blocoBanco = () => {
  const n = [[loja.corridas.size, 'corrida', 'corridas', 'irAba', 'corridas'], [comImagem().length, 'imagem do Strava', 'imagens do Strava', 'imagens'], [loja.treinos.size, 'treino do plano', 'treinos do plano', 'irAba', 'plano'], [pedidos().length, 'conversa com o Claude', 'conversas com o Claude', 'conversas'], [pendentes(contexto()).recados.length, 'aviso esperando o Claude', 'avisos esperando o Claude', 'levar']];
  return `<section class="bloco"><div><h2>Banco de dados</h2><p class="peq">Tudo o que você salva fica aqui e aparece em qualquer aparelho com a sua conta do Claude. O Claude lê estes mesmos dados.</p></div>
      <ul class="linhas">${n.filter(x => x[0] || !['levar', 'conversas'].includes(x[3])).map(([q, um, varios, a, v]) => `<li><button class="linha dado" data-a="${a}" data-v="${v || ''}"><b>${q}</b><span>${q === 1 ? um : varios}</span>${ic('indo')}</button></li>`).join('')}</ul>${loja.descargas ? '<button class="bt b2" data-a="baixarCopia">Baixar uma cópia</button>' : ''}</section>`;
};

/* ---------- ajustes ---------- */
let livres = null;
const folhaAjustes = () => {
  const g = loja.config;
  return { titulo: 'Ajustes', html: `${g ? `<section class="papel bloco"><h2>Meta</h2><p><strong>${e(g.prova.nome)}${g.prova.metaSeg ? ` em ${fmtMeta(g.prova.metaSeg)}` : ''}</strong>, ${dataLonga(g.prova.data)} de ${dt(g.prova.data).getFullYear()}.</p>${g.status === 'ativo' ? '<button class="bt b2" data-a="meta">Trocar a meta</button>' : ''}</section>
    <section class="bloco"><div><h2>Dias livres para correr</h2><p class="peq">Sua rotina mudou? Marque os novos dias e veja como o plano fica. Nada muda sem o seu sim.</p></div>
      ${escolherDias('livre', livres)}
      <button class="bt" id="bLivres" data-a="rotina" disabled>Ver como o plano fica</button></section>
    ${g.status === 'ativo' ? `<section class="bloco"><div><h2>Pausar o plano</h2><p class="peq">Para férias, doença ou lesão.</p></div><button class="bt b2" data-a="abrirPausa">Pausar</button></section>` : ''}` : ''}
    ${demo ? '' : blocoBanco()}` };
};

/* ---------- meta nova ---------- */
const DISTANCIAS = [['5', '5 km'], ['10', '10 km'], ['21.1', 'Meia'], ['42.2', 'Maratona'], ['outra', 'Outra']], TEMPOS = { 5: '25:00', 10: '50:00', 21.1: '1:55:00', 42.2: '4:00:00' };
let alvo = null; // o que está no formulário: { dist, km, tempo, quando, data, nome }, e para criar o plano também { dias, semana, longa, tempoLonga }
function alvoDeAgora() {
  if (!loja.config) return { dist: '10', km: '', tempo: '', quando: 'app', data: '', nome: '', dias: [], semana: '', longa: '', tempoLonga: '' };
  const p = loja.config.prova, dist = DISTANCIAS.some(x => x[0] === String(p.km)) ? String(p.km) : 'outra';
  return { dist, km: dist === 'outra' ? fmtKm(p.km, 2) : '', tempo: p.metaSeg ? fmtTempo(p.metaSeg) : '', quando: p.data > soma(hoje(), 28) ? 'mesma' : 'app', data: '', nome: '' };
}
const kmDoAlvo = () => alvo.dist === 'outra' ? lerKm(alvo.km) : +alvo.dist;
const escolherDias = (nome, dias) => `<div class="opcoes dias">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label><input type="checkbox" name="${nome}" value="${d}" ${dias.includes(d) ? 'checked' : ''} aria-label="${DIAS[d]}"><span>${DIAS3[d]}</span></label>`).join('')}</div>`;
const folhaMeta = () => {
  const g = loja.config, atual = g && g.prova.data > soma(hoje(), 28) ? g.prova.data : '';
  return { titulo: !g ? 'Criar meu plano' : g.prova.data < hoje() ? 'Escolher a meta' : 'Trocar a meta', depois: pintarAlvo, html: `<form id="a-form" novalidate style="display:grid;gap:24px">
    <fieldset><legend>Distância</legend>${opcoes('dist', DISTANCIAS, alvo.dist)}</fieldset>
    <div class="campo" id="a-outra"><label for="a-km">Quantos km?</label><input type="text" id="a-km" inputmode="decimal" autocomplete="off" value="${e(alvo.km)}" placeholder="15"></div>
    <div class="campo"><label for="a-tempo">Em quanto tempo? (opcional)</label><input type="text" id="a-tempo" inputmode="numeric" autocomplete="off" data-tempo value="${e(alvo.tempo)}"><p class="peq" id="a-conta" aria-live="polite"></p></div>
    <fieldset><legend>Quando?</legend>${opcoes('quando', [...(atual ? [['mesma', dataLonga(atual)]] : []), ['app', 'Sem data'], ['outra', atual ? 'Outra data' : 'Tenho uma data']], alvo.quando)}<p class="peq" id="a-app" style="margin-top:8px">O app escolhe a primeira data em que dá para chegar bem.</p></fieldset>
    <div id="a-data" style="display:grid;gap:20px"><div class="campo"><label for="a-dia">Dia da prova</label><input type="date" id="a-dia" value="${e(alvo.data)}" min="${soma(hoje(), 21)}" max="${soma(hoje(), 364)}"></div><div class="campo"><label for="a-nome">Nome da prova (opcional)</label><input type="text" id="a-nome" maxlength="60" autocomplete="off" value="${e(alvo.nome)}"></div></div>
    ${g ? '' : `<fieldset><legend>Em que dias você pode correr?</legend><div style="margin-top:8px">${escolherDias('livreA', alvo.dias)}</div></fieldset>
    <div class="campo"><label for="a-semana">Quantos km você corre por semana hoje?</label><input type="text" id="a-semana" inputmode="decimal" autocomplete="off" value="${e(alvo.semana)}" placeholder="0, se está parado"></div>
    <fieldset><legend>Sua corrida mais longa do último mês</legend><div class="lado" style="margin-top:8px"><div class="campo"><label for="a-longa">Distância (km)</label><input type="text" id="a-longa" inputmode="decimal" autocomplete="off" value="${e(alvo.longa)}" placeholder="5"></div><div class="campo"><label for="a-tempoLonga">Tempo (opcional)</label><input type="text" id="a-tempoLonga" inputmode="numeric" autocomplete="off" data-tempo value="${e(alvo.tempoLonga)}" placeholder="35:00"></div></div></fieldset>
    <p class="peq">Com dor ou algum problema de saúde, fale com um médico antes de começar.</p>`}
    <p class="erro" id="a-erro" role="alert"></p><button class="bt" type="submit">Ver como o plano fica</button></form>` };
};
/* De onde o plano parte: o que está no app ou, para quem ainda não tem plano, o que a pessoa contou no formulário */
function comecoDoAlvo() {
  const c = contexto(), km = lerKm(alvo.longa), seg = lerTempo(alvo.tempoLonga); if (c.cfg) return c;
  if (km) c.corridas.push({ id: 'contada', data: soma(c.hoje, -1), km, seg }); return { ...c, cfg: planoNovo(contexto(), emOrdem(alvo.dias), lerKm(alvo.semana) || 0, km || 0) };
}
function pintarAlvo() {
  const g = $('#a-form', folha), km = kmDoAlvo(), seg = km && lerMeta(alvo.tempo, km), p = km && preverProva(comecoDoAlvo(), km); $('#a-outra', g).hidden = alvo.dist !== 'outra'; $('#a-data', g).hidden = alvo.quando !== 'outra'; $('#a-app', g).hidden = alvo.quando !== 'app'; $('#a-erro', g).textContent = '';
  $('#a-tempo', g).placeholder = TEMPOS[alvo.dist] || '1:15:00';
  $('#a-conta', g).textContent = [seg && `${fmtMeta(seg)}: ${fmtRitmo(seg / km)} por km.`, p && `Hoje você faria em cerca de ${fmtMeta(Math.round(p.seg / 60) * 60)}.`].filter(Boolean).join(' ');
}
function verMeta() {
  const c = comecoDoAlvo(), criar = !loja.config, prova = c.cfg.prova || {}, km = kmDoAlvo(), metaSeg = km ? lerMeta(alvo.tempo, km) : null, data = { mesma: prova.data, outra: alvo.data }[alvo.quando] || null, igualzinha = km === prova.km && metaSeg === (prova.metaSeg || null) && data === prova.data;
  let erro = !km || km < 3 || km > 42.2 ? 'Escolha uma distância de 3 a 42,2 km.' : alvo.tempo && !metaSeg ? `Confira o tempo. Exemplo: ${TEMPOS[alvo.dist] || '1:15:00'}.` : alvo.quando === 'outra' && !data ? 'Escolha o dia da prova.' : data > soma(c.hoje, 364) ? 'Escolha um dia em até um ano.' : criar && alvo.dias.length < 2 ? 'Marque pelo menos dois dias para correr.' : criar && alvo.semana.trim() && !lerKm(alvo.semana) && +alvo.semana !== 0 ? 'Confira os km por semana. Exemplo: 12.' : criar && lerKm(alvo.semana) && !lerKm(alvo.longa) ? 'Conte a sua corrida mais longa do último mês.' : igualzinha ? 'Esta já é a sua meta. Mude a distância, o tempo ou a data.' : '';
  const r = erro ? null : novaMeta(c, { km, metaSeg, data, nome: alvo.quando === 'outra' ? alvo.nome.trim() : alvo.quando === 'mesma' && km === prova.km ? prova.nome : '' }); if (r?.cedo) erro = `Muito perto para montar um plano. Escolha ${dataLonga(r.cedo)} ou depois.`;
  $('#a-erro', folha).textContent = erro; if (erro) return;
  propor(`Quero ${criar ? 'criar o plano' : 'trocar a meta'}: ${nomeProva(km).toLowerCase()}${metaSeg ? ` em ${fmtMeta(metaSeg)}` : ''}`, { refazer: 'meta', meta: { ...alvo }, sim: criar ? 'Sim, criar o plano' : 'Sim, trocar a meta', nao: criar ? 'Agora não' : 'Não trocar', mudancas: r.mudancas, config: criar ? { ...c.cfg, ...r.config } : r.config, ...contarMeta(c, r, !!data) });
}

/* ---------- ações ---------- */
const armar = (b, txt) => { if (b._armado) return true; b._armado = true; b.textContent = txt; setTimeout(() => { if (b.isConnected) { b._armado = false; b.textContent = 'Excluir'; } }, 4000); return false; };
const acoes = {
  aba: b => { if (b.dataset.v === 'hoje') est.dia = hoje(); if (b.dataset.v === 'plano') est.sem = null; if (location.hash === '#' + b.dataset.v || (!location.hash && b.dataset.v === 'hoje')) irPara(b.dataset.v); else location.hash = b.dataset.v; },
  dia: b => { est.dia = b.dataset.d; desenhar(); },
  semana: b => { est.sem = +b.dataset.n; desenhar(); },
  filtro: b => { est.filtro = b.dataset.v; desenhar(); },
  treino: b => abrir(folhaTreino(b.dataset.id)),
  corrida: b => abrir(folhaCorrida(b.dataset.id), pilha.length > 0 && !viva),
  ajustes: () => { livres = [...(loja.config?.diasLivres || [])]; abrir(folhaAjustes); },
  fechar, voltarFolha: () => { lida(); pilha.pop(); pintarFolha(); },
  ampliar: b => b.classList.toggle('aberta'),
  estouBem: () => tentarSalvar(async () => { await gravar('dias', hoje(), { bem: true, motivo: null, dor: null, nota: null, em: new Date().toISOString() }); for (const r of lista('recados')) if (r.tipo === 'nao-bem' && r.aberto && r.data === hoje()) await mudar('recados', r.id, { tipo: 'melhorou', texto: `${r.texto}. Depois marquei que já estou bem` }); }),
  naoBem: b => { mal = { id: b.dataset.id, motivo: '', onde: '', forca: '', nota: '' }; abrir(folhaMal); },
  mover: b => abrir(folhaMover(b.dataset.id)),
  moverPara: b => {
    const { id, d } = b.dataset, l = lista('treinos'), antes = new Map(l.map(t => [t.id, t.data])), t = l.find(x => x.id === id), de = t.data;
    const mexidos = trocar(id, d)(l.map(x => ({ ...x }))).filter(x => x.data !== antes.get(x.id)), nota = novoId('m'); fechar(); est.dia = d;
    const texto = mexidos.length > 1 ? `${t.titulo} trocou de dia com ${mexidos.find(x => x.id !== id).titulo.toLowerCase()}: ${dataMini(de)} e ${dataMini(d)}.` : `${t.titulo} foi de ${dataMini(de)} para ${dataMini(d)}.`;
    tentarSalvar(async () => { for (const x of mexidos) await mudar('treinos', x.id, { data: x.data }); await gravar('mudancas', nota, { em: new Date().toISOString(), quem: 'voce', texto }); }, `Agora é ${DIAS[diaSem(d)]}, ${dataLonga(d)}.`,
      async () => { for (const x of mexidos) await mudar('treinos', x.id, { data: antes.get(x.id) }); await apagar('mudancas', nota); est.dia = de; desenhar(); });
  },
  adicionar: b => { const [a, z] = [420, 460]; ed = { id: '', tipo: 'leve', data: b.dataset.d && b.dataset.d >= hoje() ? b.dataset.d : hoje(), km: '', de: fmtRitmo(a), ate: fmtRitmo(z), obs: '' }; abrir(() => folhaEditar()); },
  editar: b => { const t = loja.treinos.get(b.dataset.id), pr = partePrincipal(t); ed = { id: b.dataset.id, tipo: t.tipo, data: t.data, km: fmtKm(t.km, 2), de: pr?.ritmo ? fmtRitmo(pr.ritmo[0]) : '', ate: pr?.ritmo ? fmtRitmo(pr.ritmo[1]) : '', obs: t.objetivo || '' }; abrir(() => folhaEditar()); },
  excluirTreino: b => { const id = b.dataset.id, t = loja.treinos.get(id), nota = novoId('m'); fechar(); tentarSalvar(async () => { await apagar('treinos', id); await gravar('mudancas', nota, { em: new Date().toISOString(), quem: 'voce', texto: `Tirei ${t.titulo.toLowerCase()} de ${dataMini(t.data)}.` }); }, 'Treino tirado do plano.', async () => { await gravar('treinos', id, t); await apagar('mudancas', nota); }); },
  registrar: b => { iniciarReg(b?.dataset.id, b?.dataset.d); abrir(folhaReg); },
  ampliarFoto: b => b.closest('.foto').classList.toggle('aberta'),
  tirarFoto: () => { apagarFoto(reg.foto); erroFoto = ''; lerReg(); reg.foto = ''; guardarReg(); $('#r-foto', folha).innerHTML = areaFoto(); $('#r-conta', folha).textContent = contaRitmo(); },
  editarCorrida: b => { const id = b.dataset.id, k = loja.corridas.get(id); if (reg) apagarFoto(reg.foto); erroFoto = ''; reg = { id, treinoId: k.treinoId || '', data: k.data, km: k.km ? fmtKm(k.km, 2) : '', tempo: k.seg ? fmtTempo(k.seg) : '', sent: k.sentimento || '', doeu: k.dor ? 'sim' : 'nao', onde: k.dor?.onde || '', forca: k.dor?.forca || '', nota: k.nota || '', foto: k.imagem || '' }; abrir(folhaReg); },
  excluirCorrida: b => { if (!armar(b, 'Toque de novo para excluir')) return; const id = b.dataset.id, k = loja.corridas.get(id); fechar(); tentarSalvar(async () => { await apagar('corridas', id); if (k.treinoId && loja.treinos.has(k.treinoId)) await mudar('treinos', k.treinoId, { status: 'planejado', corridaId: null }); apagarFoto(k.imagem, id); }, 'Corrida excluída.'); },
  perdi: b => abrir(folhaPerdi(b.dataset.id)),
  perdido: b => { const { id, v } = b.dataset, t = loja.treinos.get(id), r = novoId('r');
    if (v === 'Dor') { mal = { id, motivo: 'dor', onde: '', forca: '', nota: '', perdido: true }; return abrir(folhaMal, true); }
    fechar(); tentarSalvar(async () => { await mudar('treinos', id, { status: 'perdido', motivo: v }); await gravar('recados', r, { tipo: 'perdido', treinoId: id, texto: `Perdi o treino de ${dataMini(t.data)}, ${t.titulo}, ${fmtKm(t.km)} km: ${v.toLowerCase()}`, data: hoje(), em: new Date().toISOString(), aberto: true }); }, 'Anotado. O Claude vai saber.', async () => { await mudar('treinos', id, { status: 'planejado', motivo: null }); await apagar('recados', r); }); },
  desperder: b => { const id = b.dataset.id; fechar(); tentarSalvar(async () => { await mudar('treinos', id, { status: 'planejado', motivo: null }); for (const r of lista('recados')) if (r.treinoId === id && r.tipo === 'perdido' && r.aberto) await apagar('recados', r.id); }).then(ok => { if (ok) acoes.registrar({ dataset: { id } }); }); },
  levar: b => { const d = aberto(); querMudar = b.dataset.v === 'mudar'; if (d?.etapa === 'pronto' && !decide(d)) adiantar(d.id, { aberto: false, decisao: 'lida' }); abrir(folhaClaude); },
  claude: () => abrir(folhaClaude), conversas: () => abrir(folhaConversas),
  imagens: () => abrir(folhaImagens),
  irAba: b => { fechar(); acoes.aba(b); },
  enviar: b => { const x = rascunho.trim(); if (!x && b.dataset.falta) $('#i-erro', folha).textContent = b.dataset.falta; else enviarAoClaude(x); },
  responder: b => enviarAoClaude(b.dataset.v), ajuste: () => enviarAoClaude(''),
  sim: async () => {
    const { id, resposta: r } = aberto(), c = contexto(); c.cfg ||= r.config; if (venceu(c, r.mudancas) || conferirProposta(c, r.mudancas, r.config).length) return pintarFolha();
    const salvou = adiantar(id, { etapa: 'mudando' }); fechar(); if (r.config?.status) irPara('hoje'); else if (r.config?.prova) irPara('plano'); if (await salvou) processar(id);
  },
  encerrar: async b => { const { id, resposta: r } = aberto(), v = b.dataset.v, salvou = adiantar(id, { aberto: false, decisao: v }, v === 'nao' && 'O plano segue como estava.'); fechar(); if (await salvou && !r.conta) tentarSalvar(() => fecharAvisos(r)); },
  outraIA: async () => { const { id, resposta: r } = aberto(); if (!r.conta) return enviarAoClaude('Faça outra proposta, com os dados de agora.'); livres = r.config.diasLivres || livres; if (await adiantar(id, { aberto: false, decisao: 'refeita' })) acoes[r.refazer](r.meta); },
  meta: x => { alvo = x?.dist ? { ...x } : alvoDeAgora(); abrir(folhaMeta, pilha[pilha.length - 1] === folhaClaude); },
  tentarIA: () => { const { id } = aberto(); fechar(); processar(id); },
  pararIA: () => { const { id, falas } = aberto(), ultima = falas[falas.length - 1]; if (fazendo?.id === id) cortar(); if (ultima?.de === 'voce') rascunho = ultima.texto; adiantar(id, { aberto: false, decisao: 'parou' }); fechar(); },
  abrirPausa: () => abrir(folhaPausa),
  pausar: b => { const v = b.dataset.v; fechar(); est.aba = 'hoje'; est.dia = hoje(); tentarSalvar(async () => { await mudarConfig({ status: 'parado', pausa: { motivo: v, desde: hoje(), onde: '' } }); await recado('pausa', `Pausei o plano em ${dataMini(hoje())}: ${PAUSAS[v]}`); }); desenhar(); },
  voltar: () => {
    const c = contexto(), r = voltar(c), g = c.cfg, dias = `${r.parado} ${r.parado === 1 ? 'dia' : 'dias'}`, avisos = lista('recados').filter(x => x.aberto && ['pausa', 'volta', 'dor'].includes(x.tipo)).map(x => x.id);
    if (!r.mudancas.length) return tentarSalvar(async () => { await mudarConfig(r.config); for (const a of avisos) await mudar('recados', a, { aberto: false }); }, 'O plano voltou.');
    const novo = { ...c, cfg: { ...g, ...r.config }, treinos: aplicar(c.treinos, r.mudancas) }, primeira = r.voltando ? fmtKm(kmPlanejado(novo, r.config.base.de)) : '';
    propor('Já posso voltar a correr', { refazer: 'voltar', avisos, sim: 'Sim, voltar assim', nao: 'Ainda não', mudancas: r.mudancas, config: r.config, resumo: r.voltando ? `Volta de ${dias} parado: ${r.voltando === 1 ? 'uma semana leve' : `${r.voltando} semanas leves`} e o plano continua.` : `Volta de ${dias} parado: o plano segue de onde estava.`,
      fala: r.voltando ? `Você ficou ${dias} sem correr. A volta é aos poucos: ${r.voltando === 1 ? 'uma semana só' : `${r.voltando} semanas`} com corridas leves, começando por ${primeira} km. ${r.refeito ? `Depois o app monta o plano de novo até a meta: ${r.refeito.semanas} semanas, chegando a ${fmtKm(r.refeito.ate)} km por semana.` : 'Depois o plano continua de onde parou.'}${r.adiou ? ` Com isso, a data da meta passa de ${dataLonga(g.prova.data)} para ${dataLonga(r.config.prova.data)}.` : ''}` : `Você ficou ${dias} sem correr, e isso não tira a sua forma. O plano segue de onde está, e o que passou fica como perdido.` });
  },
  despausar: () => tentarSalvar(async () => { await mudarConfig({ status: 'ativo', pausa: null }); for (const r of lista('recados')) if (['pausa', 'volta', 'dor'].includes(r.tipo) && r.aberto) await apagar('recados', r.id); if (loja.dias.get(hoje())?.dor?.forca === 'forte') await apagar('dias', hoje()); }, 'O plano voltou.'),
  rotina: () => {
    const c = contexto(), r = novaRotina(c, emOrdem(livres));
    if (!r.mudancas.length) { fechar(); return tentarSalvar(() => mudarConfig(r.config), 'Dias salvos. Nenhum treino precisou mudar.'); }
    propor(`Minha rotina mudou. Agora posso correr em: ${osDias(livres)}`, { refazer: 'rotina', mudancas: r.mudancas, config: r.config, ...contarRotina(c, r) });
  },
  baixarCopia: async b => {
    b.disabled = true; b.textContent = 'Preparando…';
    const emTexto = f => new Promise((ok, nao) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = nao; l.readAsDataURL(f); });
    try {
      const imagens = Object.fromEntries(await Promise.all(comImagem().map(async k => [k.imagem, await emTexto(await baixarFoto(k.imagem))]))), d = { config: loja.config, ...Object.fromEntries(COLECOES.map(x => [x, lista(x)])) };
      await loja.descargas.save({ filename: `folego-${hoje()}.html`, data: new Blob([paginaCopia(d, imagens, hoje())], { type: 'text/html' }) });
    } catch (er) { if (er?.code !== 'declined') avisar(er?.code === 'host_unavailable' ? 'Este aplicativo não salva arquivos. Baixe pelo computador.' : 'Não deu para baixar a cópia. Tente de novo.'); }
    if (b.isConnected) { b.disabled = false; b.textContent = 'Baixar uma cópia'; }
  },
};
document.addEventListener('click', ev => {
  const d = ev.target.closest('[data-dica]'); if (d) mostrarDica(d); else esconderDica();
  const b = ev.target.closest('[data-a]'); if (b && !b.disabled) acoes[b.dataset.a]?.(b);
});
document.addEventListener('submit', async ev => {
  ev.preventDefault();
  if (ev.target.id === 'r-form') return salvarReg();
  if (ev.target.id === 'm-form') return salvarMal();
  if (ev.target.id === 'a-form') return verMeta();
  if (ev.target.id !== 'e-form') return;
  lerEd(); const t = treinoEd(), er = $('#e-erro', folha), dentro = t && semanaDe(contexto(), t.data) >= 1 && semanaDe(contexto(), t.data) <= loja.config.semanas;
  er.textContent = !t ? 'Preencha o dia e a distância.' : t.data < hoje() ? 'Escolha hoje ou um dia depois.' : !dentro ? 'Este dia fica fora das semanas do plano.' : ''; if (er.textContent) return;
  const id = ed.id || novoId('t'), velho = ed.id && loja.treinos.get(ed.id), nota = novoId('m'); fechar(); est.dia = t.data; est.sem = semanaDe(contexto(), t.data);
  tentarSalvar(async () => { await gravar('treinos', id, t); await gravar('mudancas', nota, { em: new Date().toISOString(), quem: 'voce', texto: velho ? `Editei ${t.titulo.toLowerCase()} de ${dataMini(t.data)}: ${velho.km !== t.km ? `de ${fmtKm(velho.km)} para ${fmtKm(t.km)} km` : `${fmtKm(t.km)} km`}.` : `Adicionei ${t.titulo.toLowerCase()} em ${dataMini(t.data)}, ${fmtKm(t.km)} km.` }); },
    velho ? 'Treino salvo.' : 'Treino adicionado.', async () => { velho ? await gravar('treinos', id, velho) : await apagar('treinos', id); await apagar('mudancas', nota); });
});
folha.addEventListener('input', ev => {
  const x = ev.target;
  if (x.hasAttribute('data-tempo')) { x.value = mascaraTempo(x.value); x.setSelectionRange(x.value.length, x.value.length); }
  if (x.closest('#e-form')) {
    if (x.name === 'tipo') { const p = { leve: [420, 460], longo: [420, 460], forte: [375, 385] }[x.value]; $('#e-de', folha).value = fmtRitmo(p[0]); $('#e-ate', folha).value = fmtRitmo(p[1]); }
    lerEd(); conferirEd();
  } else if (x.closest('#r-form') && x.type !== 'file') {
    lerReg(); $('#r-conta', folha).textContent = contaRitmo(); $('#r-dor', folha).hidden = reg.doeu !== 'sim'; $('#r-erro', folha).textContent = '';
    if (x.id === 'r-treino' && reg.treinoId) { const t = loja.treinos.get(reg.treinoId); if (t && t.data <= hoje()) { $('#r-data', folha).value = reg.data = t.data; guardarReg(); } }
  } else if (x.closest('#m-form')) { mal.motivo = x.form.elements.motivo?.value ?? mal.motivo; $('#m-dor', folha).hidden = mal.motivo !== 'dor'; $('#m-erro', folha).textContent = ''; }
  else if (x.closest('#a-form')) { const g = x.form.elements; alvo = { dist: g.dist.value, quando: g.quando.value, km: g['a-km'].value, tempo: g['a-tempo'].value, data: g['a-dia'].value, nome: g['a-nome'].value, ...(g['a-semana'] && { dias: [...folha.querySelectorAll('[name=livreA]:checked')].map(i => +i.value), semana: g['a-semana'].value, longa: g['a-longa'].value, tempoLonga: g['a-tempoLonga'].value }) }; pintarAlvo(); }
  else if (x.id === 'i-fala') { rascunho = x.value; $('#i-erro', folha).textContent = ''; }
  else if (x.name === 'livre') { livres = [...folha.querySelectorAll('[name=livre]:checked')].map(i => +i.value); const o = loja.config.diasLivres; $('#bLivres', folha).disabled = livres.length < 2 || (livres.length === o.length && livres.every(d => o.includes(d))); }
});
folha.addEventListener('change', async ev => {
  if (ev.target.id !== 'r-arq' || !ev.target.files[0]) return;
  const arq = ev.target.files[0], dono = reg, pinta = () => { const a = $('#r-foto', folha); if (a && reg === dono) { a.innerHTML = areaFoto(); $('#r-conta', folha).textContent = contaRitmo(); } };
  enviando = true; erroFoto = ''; pinta();
  try { const nova = await enviarFoto(arq); apagarFoto(dono.foto); dono.foto = nova; if (reg === dono) guardarReg(); }
  catch { erroFoto = 'A imagem não foi enviada. Tente de novo ou digite os dados.'; }
  enviando = false; pinta();
});

/* ---------- dica dos gráficos ---------- */
const dica = $('#dica');
function mostrarDica(el) {
  const [a, b] = el.dataset.dica.split('|'); dica.replaceChildren(Object.assign(document.createElement('b'), { textContent: a }), b || ''); dica.hidden = false;
  const r = el.getBoundingClientRect(), w = dica.offsetWidth; dica.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; dica.style.top = Math.max(8, r.top - dica.offsetHeight - 6) + 'px';
}
const esconderDica = () => { dica.hidden = true; };
for (const t of ['pointerover', 'focusin']) document.addEventListener(t, ev => { const d = ev.target.closest?.('[data-dica]'); if (d) mostrarDica(d); else if (t === 'pointerover' && ev.pointerType === 'mouse') esconderDica(); });
document.addEventListener('focusout', esconderDica); tela.addEventListener('scroll', esconderDica, { passive: true });

/* ---------- começar ----------
   O endereço pode terminar no nome de uma aba. Os atalhos do widget também usam #registrar e #treino-ID, que abrem por cima de Hoje. */
const lerHash = () => { const h = location.hash.slice(1); return ABAS.some(a => a[0] && a[0] === h) ? h : 'hoje'; };
const lerAtalho = () => /^#(registrar|treino-(.+))$/.exec(location.hash);
let atalho = lerAtalho();
addEventListener('hashchange', () => {
  if (lerAtalho()) { atalho = lerAtalho(); if (pronto()) desenhar(); }
  else if (lerHash() !== est.aba) { irPara(lerHash()); $('h1', tela)?.focus({ preventScroll: true }); }
});
let diaAberto = hoje();
document.addEventListener('visibilitychange', () => {
  if (fazendo) { if (document.hidden) saiu = true; else if (Date.now() - fazendo.desde > 18e4 && lendo()) processar(fazendo.id); } // três minutos sem resposta: a ligação morreu enquanto o app estava fechado
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && hoje() !== diaAberto) { if (est.dia === diaAberto) est.dia = hoje(); diaAberto = hoje(); desenhar(); } });
if (!demo) try { reg = JSON.parse(localStorage.getItem(CHAVE)) || null; if (reg?.foto?.startsWith('blob:')) reg.foto = ''; } catch { reg = null; }
est.aba = lerHash(); pintarAbas(); abrirDados(desenhar);
}
