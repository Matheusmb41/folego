/* Telas e ações. Usa regras.js (contas e regras), dados.js (loja, gravar, mudar, apagar, imagens), ia.js (perguntar ao Claude aqui) e copia.js (baixar uma cópia). */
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
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const FALTA = `<span class="tag falta">${ic('espera')}Falta avaliação do Claude</span>`;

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
    ${mini(t.tipo, t.km)}<span><strong>${e(t.titulo)}</strong><span class="peq">${e(sub)}</span>${k && !k.avaliacao ? FALTA : ''}</span>
    ${k ? ic('certo') : t.status === 'perdido' ? ic('x') : ic('indo')}</button></li>`;
}

/* O que está esperando o Claude, na conversa ou aqui */
const porEm = (a, b) => a.em < b.em ? -1 : 1;
function pendentes(c) {
  const fechada = c.cfg?.status === 'ativo' ? Math.min(semanaDe(c, c.hoje) - 1, c.cfg.semanas) : 0, ultima = lista('mudancas').filter(m => m.quem === 'claude').map(m => m.em).sort().pop() || '';
  return {
    recados: lista('recados').filter(r => r.aberto).sort(porEm), corridas: c.corridas.filter(k => !k.avaliacao).sort(porData),
    semana: fechada >= 1 && !loja.semanas.has(String(fechada)) ? fechada : 0, minhas: c.cfg ? lista('mudancas').filter(m => m.quem === 'voce' && m.em > ultima).sort(porEm) : [],
  };
}
function pendencias(c) {
  const p = pendentes(c);
  return [...p.recados.map(r => r.texto), ...p.corridas.map(k => `Corrida de ${dataMini(k.data)}, ${nomeCorrida(k)}${k.km ? `, ${fmtKm(k.km, 2)} km` : ''}: falta avaliação${k.imagem ? ' (tem imagem)' : ''}`),
    ...(p.semana ? [`Semana ${p.semana}: falta a revisão`] : []), ...(p.minhas.length ? [`Mudei o plano no app: ${p.minhas.map(m => m.texto.replace(/\.$/, '')).join('; ')}`] : [])];
}
const blocoClaude = c => {
  const p = pendencias(c);
  return !p.length ? '' : `<section class="chama"><h2>Para o Claude</h2><ul>${p.slice(0, 3).map(x => `<li>${e(x)}</li>`).join('')}${p.length > 3 ? `<li>E mais ${p.length - 3}</li>` : ''}</ul>
    <button class="bt" id="bLevar" data-a="levar">Pedir avaliação</button></section>`;
};

/* ---------- Hoje ---------- */
function peito(t, c) {
  const k = t.corridaId && loja.corridas.get(t.corridaId), pr = partePrincipal(t), dia = loja.dias.get(t.data), id = e(t.id);
  const quando = t.data === c.hoje ? 'hoje' : t.data < c.hoje ? 'antes' : 'depois', km = k ? k.km : t.km, seg = segTreino(t);
  const num = km ? `<b>${fmtKm(km)}</b> km` : `<b>?</b> km`;
  const dl = k ? [['Tempo', k.seg ? fmtTempo(k.seg) : 'na imagem'], ['Ritmo por km', ritmoDe(k) ? fmtRitmo(ritmoDe(k)) : 'na imagem']]
    : [['Ritmo por km', pr?.ritmo ? fmtFaixa(pr.ritmo) : 'livre'], ['Tempo', cerca(seg)]];
  const ver = `<button class="bt b2" data-a="treino" data-id="${id}">Ver treino</button>`;
  let acao;
  if (k) acao = `${k.avaliacao ? `<p>${e(k.avaliacao.texto)}</p>` : `<div>${FALTA}</div>`}
      <div class="bts">${k.avaliacao ? '' : '<button class="bt" data-a="levar">Pedir avaliação</button>'}<button class="bt b2" data-a="corrida" data-id="${e(k.id || t.corridaId)}">Ver corrida</button></div>`;
  else if (t.status === 'perdido') acao = `<p><strong>Treino perdido${t.motivo ? ': ' + e(t.motivo.toLowerCase()) : ''}.</strong> O Claude leva isso em conta na próxima proposta.</p><div class="bts">${ver}<button class="bt b2" data-a="desperder" data-id="${id}">Eu fiz, sim</button></div>`;
  else if (quando === 'antes') acao = `<h3>Você fez este treino?</h3><div class="bts"><button class="bt" data-a="registrar" data-id="${id}">Registrar</button><button class="bt b2" data-a="perdi" data-id="${id}">Não fiz</button></div>`;
  else if (quando === 'depois') acao = `<div class="bts">${ver}<button class="bt b2" data-a="mover" data-id="${id}">Mudar de dia</button></div>`;
  else if (!dia) acao = `<h3>Você está bem para ${t.tipo === 'prova' ? 'a prova' : 'treinar'}?</h3><div class="bts"><button class="bt" data-a="estouBem">Sim, estou bem</button><button class="bt b2" data-a="naoBem" data-id="${id}">Não estou bem</button></div>
      <div class="bts"><button class="lk" data-a="treino" data-id="${id}">Ver treino completo</button><button class="lk" data-a="mover" data-id="${id}">Mudar de dia</button></div>`;
  else if (dia.bem) acao = `<p><strong>Bom treino!</strong> Grave a corrida no Strava e depois envie a imagem aqui.</p><div class="bts"><button class="bt" data-a="registrar" data-id="${id}">Registrar</button>${ver}</div>`;
  else acao = `<p><strong>Treino em espera.</strong> Conte ao Claude, e ele propõe um ajuste para você aprovar.</p><div class="bts"><button class="bt" data-a="levar">Pedir ajuste</button><button class="bt b2" data-a="estouBem">Já estou bem</button></div>`;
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
    <div class="pilha">${blocoClaude(c)}
      ${semReg.length ? `<section class="bloco"><h2>Sem registro</h2><ul class="linhas">${semReg.map(t => linhaTreino(t)).join('')}</ul></section>` : ''}
      ${prox.length ? `<section class="bloco"><h2>${d === c.hoje ? 'A seguir' : 'Depois deste dia'}</h2><ul class="linhas">${prox.slice(0, 3).map(t => linhaTreino(t)).join('')}</ul></section>` : ''}</div></div></div>`;
}

function telaPausa(c) {
  const p = c.cfg.pausa || {}, volta = c.cfg.status === 'voltando', dias = diasSemana(c, semanaDe(c, c.hoje));
  return pista('folga', `${topo()}<div class="cab"><div><h1 tabindex="-1">Plano parado</h1><p>Desde ${p.desde ? dataLonga(p.desde) : 'hoje'}, por ${PAUSAS[p.motivo] || 'pausa'}</p></div></div>${raiasDias(c, dias, true)}`)
  + `<div class="miolo"><div class="corpo solto duas"><div class="peitoW"><article class="peito t-folga"><header></header><p class="descanso"><b>${volta ? 'Quase de volta' : 'Pode descansar'}</b></p>
      <p>${volta ? 'Falta o Claude propor uma volta aos poucos. Você aprova, e os treinos reaparecem aqui.' : p.motivo === 'dor' ? 'Só volte a correr depois da avaliação de um médico.' : 'Sem treinos e sem cobrança até você dizer que pode voltar.'}</p>
      <div class="bts">${volta ? '<button class="bt" data-a="levar">Pedir a volta</button>' : '<button class="bt" data-a="voltar">Já posso voltar</button>'}</div>
      <button class="lk" data-a="despausar">Foi engano, desfazer a pausa</button></article></div>${volta ? '' : blocoClaude(c)}</div></div>`;
}

/* ---------- Plano ---------- */
function telaPlano(c) {
  const g = c.cfg, atual = Math.min(Math.max(semanaDe(c, c.hoje), 1), g.semanas), n = est.sem ?? atual, dias = diasSemana(c, n), f = difDias(c.hoje, g.prova.data);
  const kms = Array.from({ length: g.semanas }, (_, i) => ({ n: i + 1, p: kmPlanejado(c, i + 1), f: kmFeito(c, i + 1) })), max = Math.max(1, ...kms.map(k => Math.max(k.p, k.f)));
  const s = kms[n - 1], rev = loja.semanas.get(String(n))?.revisao, regras = conferir(c, n), nProva = semanaDe(c, g.prova.data);
  const mud = lista('mudancas').sort((a, b) => a.em < b.em ? 1 : -1);
  const linhas = dias.map(d => {
    const ts = noDia(c.treinos, d), ex = noDia(c.corridas, d).filter(k => !treinoDa(k));
    const dn = `<span class="diaN ${d === c.hoje ? 'hoje' : ''}"><small>${DIAS3[diaSem(d)]}</small><b>${dt(d).getDate()}</b></span>`;
    if (ts.length || ex.length) return ts.map(t => linhaTreino(t)).join('') + ex.map(k => linhaCorrida(k, true)).join('');
    return d < c.hoje ? `<li class="linha comDia folga">${dn}<span class="mini"></span><span class="peq">Descanso</span></li>`
      : `<li><button class="linha comDia folga" id="v-${d}" data-a="adicionar" data-d="${d}" aria-label="${DIAS[diaSem(d)]}, dia ${dt(d).getDate()}: descanso. Adicionar treino">${dn}<span class="mini"></span><span class="peq">Descanso</span>${ic('mais')}</button></li>`;
  }).join('');
  return pista('prova', `${topo()}<div class="cab"><div><h1 tabindex="-1">${f > 1 ? `${f} dias para a prova` : f === 1 ? 'A prova é amanhã' : f === 0 ? 'A prova é hoje' : 'Plano concluído'}</h1>
      <p>${e(g.prova.nome)}, ${dataLonga(g.prova.data)} de ${dt(g.prova.data).getFullYear()}${g.prova.metaSeg ? `. Meta: ${horas(g.prova.metaSeg)}` : ''}</p></div></div>
    <div class="raias estreitas" role="group" aria-label="Semanas do plano, em km">${kms.map(k => `<button class="raia ${k.n === atual ? 'hoje' : ''}" id="s-${k.n}" data-a="semana" data-n="${k.n}" aria-pressed="${k.n === n}" aria-label="Semana ${k.n}: ${fmtKm(k.p)} km planejados${k.f ? `, ${fmtKm(k.f)} feitos` : ''}${semanaLeve(c, k.n) ? ', leve' : ''}${k.n === nProva ? ', semana da prova' : ''}">
      ${k.n === nProva ? '<span class="xadrez"></span>' : ''}${k.n === n ? `<span class="km">${fmtKm(Math.round(k.p))}<small>km</small></span>` : ''}<span class="b" style="height:${Math.round(Math.max(k.p, k.f) / max * 92)}px">${k.f ? `<i style="height:${Math.round(k.f / Math.max(k.p, k.f) * 100)}%"></i>` : ''}</span><span class="n"><b>${k.n}</b></span></button>`).join('')}</div>`)
  + `<div class="miolo"><div class="corpo duas"><div class="pilha">
    <section class="bloco"><header><div><h2>Semana ${n}</h2><p class="peq">${intervalo(dias[0], dias[6])}</p></div><div class="setas"><button class="ic" id="sAnt" data-a="semana" data-n="${n - 1}" aria-label="Semana anterior" ${n <= 1 ? 'disabled' : ''}>${ic('volta')}</button><button class="ic" id="sProx" data-a="semana" data-n="${n + 1}" aria-label="Próxima semana" ${n >= g.semanas ? 'disabled' : ''}>${ic('indo')}</button></div></header>
      <p>${fmtKm(s.p)} km planejados${s.f ? `, ${fmtKm(s.f)} feitos` : ''}.${semanaLeve(c, n) ? ' Semana leve.' : ''}${n === nProva ? ' Semana da prova.' : ''}</p>
      <ul class="linhas">${linhas}</ul></section></div>
    <div class="pilha">
      ${rev ? `<section class="bloco"><h2>Revisão do Claude</h2><p class="papel">${e(rev)}</p></section>` : ''}
      <section class="bloco"><div><h2>Regras de segurança</h2><p class="peq">O app confere cada semana. O Claude também não passa destes limites.</p></div>
        <ul class="linhas">${regras.map(r => `<li class="regra ${r.ok ? '' : 'ruim'}">${ic(r.ok ? 'ok' : 'alerta')}<div><h3>${r.nome}${r.ok ? '' : ': fora do limite'}</h3><p class="peq">${e(r.texto)}</p></div></li>`).join('')}</ul></section>
      ${loja.ia && c.cfg.status === 'ativo' ? '<section class="chama"><div><h2>Quer mudar algo?</h2><p class="peq">Escreva o pedido, e o Claude propõe a mudança aqui.</p></div><button class="bt" data-a="levar">Pedir ao Claude</button></section>' : ''}
      ${mud.length ? `<section class="bloco"><h2>O que mudou no plano</h2><ul class="linhas">${mud.slice(0, 5).map(m => `<li class="regra" style="display:block"><p>${e(m.texto)}</p><p class="peq">${m.quem === 'claude' ? 'Claude' : 'Você'}, ${dataMini(iso(new Date(m.em)))}</p></li>`).join('')}</ul></section>` : ''}</div></div></div>`;
}

/* ---------- Corridas ---------- */
function linhaCorrida(k, comDia) {
  const foto = urlFoto(k.imagem);
  return `<li><button class="linha ${comDia === true ? 'comDia' : ''}" id="c-${e(k.id)}" data-a="corrida" data-id="${e(k.id)}">
    ${comDia === true ? `<span class="diaN"><small>${DIAS3[diaSem(k.data)]}</small><b>${dt(k.data).getDate()}</b></span>` : ''}${mini(tipoCorrida(k), k.km)}
    <span><strong>${e(nomeCorrida(k))}</strong><span class="peq">${dataMini(k.data)}${k.seg ? `, ${fmtTempo(k.seg)}` : ''}${ritmoDe(k) ? `, ${fmtRitmo(ritmoDe(k))} por km` : ''}</span>${k.avaliacao ? '' : FALTA}</span>
    ${foto ? `<img class="fotinha" src="${e(foto)}" alt="" loading="lazy">` : ic('indo')}</button></li>`;
}
function telaCorridas(c) {
  const todas = c.corridas.sort((a, b) => porData(b, a)), falta = todas.filter(k => !k.avaliacao), vis = est.filtro === 'falta' ? falta : todas;
  const meses = [...new Set(vis.map(k => k.data.slice(0, 7)))];
  return pista('prova', `${topo()}<div class="cab"><div><h1 tabindex="-1">${todas.length ? `${fmtKm(somaKm(todas))} km em ${todas.length} ${todas.length === 1 ? 'corrida' : 'corridas'}` : 'Suas corridas'}</h1><p>${todas.length ? `Desde ${dataLonga(todas[todas.length - 1].data)}` : 'O histórico começa na primeira que você registrar.'}</p></div></div>`)
  + `<div class="miolo"><div class="corpo">${!todas.length ? '<div class="bts"><button class="bt" data-a="registrar">Registrar corrida</button></div>' : `
    <div class="opcoes" role="group" aria-label="Mostrar">${[['todas', 'Todas'], ['falta', `Falta avaliação (${falta.length})`]].map(([v, t]) => `<button class="bt ${est.filtro === v ? '' : 'b2'}" style="min-height:44px;font-size:16px" id="f-${v}" data-a="filtro" data-v="${v}" aria-pressed="${est.filtro === v}">${t}</button>`).join('')}</div>
    ${falta.length ? `<section class="chama"><p>${falta.length === 1 ? 'Uma corrida espera' : `${falta.length} corridas esperam`} a avaliação do Claude.</p><button class="bt" data-a="levar">Pedir avaliação</button></section>` : est.filtro === 'falta' ? '<p>Nenhuma corrida esperando. Tudo avaliado.</p>' : ''}
    ${meses.map(m => `<section class="bloco"><h2>${cap(MESES[+m.slice(5) - 1])}</h2><ul class="linhas">${vis.filter(k => k.data.startsWith(m)).map(k => linhaCorrida(k)).join('')}</ul></section>`).join('')}`}</div></div>`;
}

/* ---------- Evolução ---------- */
function colunas(itens, { ref, leg, cor = 'prova', todos } = {}) {
  const max = Math.max(ref ? ref.valor : 0, ...itens.flatMap(i => [i.feito || 0, i.plano || 0])) * 1.16 || 1, h = v => (v / max * 100).toFixed(1) + '%';
  const feitos = itens.filter(i => i.feito), topoV = Math.max(0, ...feitos.map(i => i.feito)), rot = i => i.feito && (todos || i.feito === topoV || i === feitos[feitos.length - 1]);
  return `<div class="graf t-${cor}"><div class="cols">${ref ? `<div class="ref" style="bottom:${h(ref.valor)}"><span>${ref.nome}</span></div>` : ''}${itens.map(i => `<button class="c" data-dica="${e(i.dica)}" aria-label="${e(i.dica.replace('|', ', '))}">
      ${i.plano ? `<span class="pl" style="height:${h(i.plano)}"></span>` : ''}${i.feito ? `<span class="ft" style="height:${h(i.feito)}"></span>` : ''}${rot(i) ? `<span class="v" style="bottom:${h(Math.max(i.feito, i.plano || 0))}">${fmtKm(i.feito)}</span>` : ''}</button>`).join('')}</div>
    <div class="eixo" aria-hidden="true">${itens.map(i => `<span>${i.rotulo}</span>`).join('')}</div>${leg ? `<div class="leg"><span><i></i>${leg[0]}</span><span><i class="pl"></i>${leg[1]}</span></div>` : ''}</div>`;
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
      <p>Conta pela sua melhor corrida recente: ${fmtKm(prev.corrida.km)} km em ${fmtTempo(prev.corrida.seg)}, em ${dataLonga(prev.corrida.data)}.${dif == null ? '' : ` Sua meta é ${horas(g.prova.metaSeg)}${dif > 0 ? `, ${dif < 60 ? dif + ' segundos' : Math.round(dif / 60) + ' min'} mais rápida` : ': você já está dentro dela'}.`}</p></div>`)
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
  return pista('leve', `${topo()}<div class="cab"><div><h1 tabindex="-1">Seu plano começa numa conversa</h1><p>O Claude pergunta, escreve o plano e, com o seu sim, grava tudo aqui.</p></div></div><div class="raias" aria-hidden="true">${'<span class="raia"></span>'.repeat(7)}</div>`)
  + `<div class="miolo"><div class="corpo solto"><div class="peitoW"><article class="peito"><header><h2>O que ele vai perguntar</h2></header><ul class="pontos">${['Qual prova e em que data', 'Em que dias você pode correr', 'Quanto você correu nas últimas semanas', 'Se sente alguma dor'].map((x, i) => `<li><b>${i + 1}</b><span>${x}</span></li>`).join('')}</ul><button class="bt" data-a="levar">Criar meu plano com o Claude</button></article></div></div></div>`;
}
function desenhar() {
  if (!pronto()) {
    if (loja.fechado) { $('#tela h1').textContent = 'Não deu para abrir os seus dados'; $('#espera').textContent = 'Eles só abrem dentro do Claude, com a sua conta. Feche o app e abra de novo.'; }
    else if (loja.semSinal) $('#espera').textContent = 'Está demorando mais que o normal. Confira a internet: o app continua tentando.';
    return pintarAbas();
  }
  const c = contexto(), html = faixa() + cola(loja.config ? { hoje: telaHoje, plano: telaPlano, corridas: telaCorridas, evolucao: telaEvolucao }[est.aba](c) : est.aba === 'corridas' && c.corridas.length ? telaCorridas(c) : telaSemPlano());
  if (html !== ultimo) {
    const foco = document.activeElement && tela.contains(document.activeElement) ? document.activeElement.id : '', y = tela.scrollTop, abertos = [...tela.querySelectorAll('details')].map(d => d.open);
    tela.innerHTML = ultimo = html; tela.querySelectorAll('details').forEach((d, i) => { d.open = !!abertos[i]; }); tela.scrollTop = y;
    if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
    $('meta[name=theme-color]').content = getComputedStyle($('.pista', tela)).backgroundColor; // a barra do iPhone acompanha a pista
    olhoRitmo.disconnect();
    if ($('#gRitmo')) { pontosRitmo = c.corridas.filter(k => k.km && k.seg && treinoDa(k)?.tipo === 'leve').sort(porData); desenharRitmo(); olhoRitmo.observe($('#gRitmo')); }
  }
  pintarAbas();
  if (folha.open && (viva || (naLevar() && !comIA !== !blocoIA()))) pintarFolha(true); // a permissão de perguntar aqui pode chegar com a folha já aberta
  if (atalho) { const id = atalho[2]; atalho = null; location.replace('#hoje'); fechar(); if (!id) acoes.registrar(); else if (loja.treinos.has(id)) abrir(folhaTreino(id)); } // o endereço volta ao normal, para o mesmo atalho valer outra vez
}
function pintarAbas() {
  const h = ABAS.map(([v, t]) => v ? `<button id="a-${v}" data-a="aba" data-v="${v}" ${est.aba === v ? 'aria-current="page"' : ''}>${ic(v)}${t}</button>` : `<button class="mais" id="a-mais" data-a="registrar">${ic('mais')}${t}</button>`).join('');
  const n = $('#abas'); if (n._h !== h) { const f = document.activeElement?.id; n.innerHTML = n._h = h; if (f?.startsWith('a-')) document.getElementById(f)?.focus(); }
}
function irPara(aba) { est.aba = aba; ultimo = ''; desenhar(); tela.scrollTop = 0; }

/* ---------- folha: telas que abrem por cima ---------- */
const folha = $('#folha'); let pilha = [], viva = false;
function abrir(fn, trocar) { if (trocar) pilha.pop(); pilha.push(fn); pintarFolha(); if (!folha.open) folha.showModal(); }
function pintarFolha(manter) {
  const f = pilha[pilha.length - 1]?.(); if (!f) return fechar();
  const y = manter ? $('.rola', folha)?.scrollTop || 0 : 0, volta = pilha.length > 1 && !f.semVolta;
  viva = !!f.viva; folha.className = f.classe || '';
  folha.innerHTML = `<div class="barra ${volta ? 'volta' : ''}">${volta ? `<button class="ic" data-a="voltarFolha" aria-label="Voltar">${ic('volta')}</button>` : ''}<h2 id="folhaTitulo" tabindex="-1" autofocus>${e(f.titulo)}</h2><button class="ic" data-a="fechar" aria-label="Fechar">${ic('x')}</button></div><div class="rola">${f.viva ? cola(f.html) : f.html}</div>`;
  $('.rola', folha).scrollTop = y; if (!manter && folha.open) $('#folhaTitulo').focus({ preventScroll: true }); f.depois?.();
}
function fechar() { pilha = []; viva = false; if (folha.open) folha.close(); }
folha.addEventListener('close', () => { ia.parar?.(); pilha = []; viva = false; folha.innerHTML = ''; });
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
  abrir(() => ({ titulo: 'Corrida salva', semVolta: true, html: `<div>${FALTA}</div>${loja.modo === 'nuvem' ? `<p>${nova.imagem ? 'A corrida e a imagem já estão' : 'A corrida já está'} no banco de dados.</p>` : ''}<p>${nova.imagem && !km ? 'O Claude lê os números na imagem e confirma com você.' : 'O Claude compara com o plano quando você abrir a conversa.'}${dor ? ' Conte também sobre a dor, sem esperar o fim da semana.' : ''}</p><div class="bts"><button class="bt" data-a="levar">Pedir avaliação</button><button class="bt b2" data-a="corrida" data-id="${e(id)}">Ver corrida</button></div>` }), true);
}

/* ---------- corrida ---------- */
const avaliacao = a => `<p>${e(a.texto)}</p>${a.pontos?.length ? `<ul class="pontos">${a.pontos.map(p => `<li class="${p.ok ? '' : 'at'}">${ic(p.ok ? 'certo' : 'alerta')}<span>${e(p.texto)}</span></li>`).join('')}</ul>` : ''}${a.plano ? `<p><strong>${e(a.plano)}</strong></p>` : ''}`;
const folhaCorrida = id => () => {
  const k = loja.corridas.get(id); if (!k) return null;
  const t = treinoDa(k), r = ritmoDe(k), foto = urlFoto(k.imagem), a = k.avaliacao, pr = t && partePrincipal(t), m = t ? Math.max(t.km, k.km || 0) : 0;
  return { titulo: nomeCorrida(k), viva: true, html: `<p class="peq">${cap(DIAS[diaSem(k.data)])}, ${dataLonga(k.data)}</p>
    ${a ? '' : `<section class="chama"><div>${FALTA}</div><p>Ele compara com o plano quando você abrir a conversa.</p><button class="bt" data-a="levar">Pedir avaliação</button></section>`}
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
  abrir(() => ({ titulo: mal.perdido ? 'Anotado' : 'Treino em espera', semVolta: true, html: `<p>${fala}</p><p>O Claude propõe um ajuste, e nada muda no plano sem o seu sim.</p><div class="bts"><button class="bt" data-a="levar">Pedir ajuste</button><button class="bt b2" data-a="fechar">Agora não</button></div>` }), true);
}
async function parar(dor, quando) {
  await tentarSalvar(async () => { await mudarConfig({ status: 'parado', pausa: { motivo: 'dor', desde: hoje(), onde: dor.onde || '' } }); await recado('dor', `Dor forte${dor.onde ? ` (${dor.onde})` : ''} ${quando}. O plano está parado desde ${dataMini(hoje())}`); });
  abrir(() => ({ titulo: 'Dor forte', classe: 'pare', semVolta: true, html: `<h3>Pare de correr por agora</h3><p>Procure um médico antes do próximo treino. O plano fica parado até você dizer que pode voltar.</p><p>Dor no peito, falta de ar fora do normal ou desmaio: ligue já para 112 em Portugal ou 192 no Brasil.</p><div class="bts"><button class="bt" data-a="fechar">Entendi</button></div>` }), true);
}
const folhaPerdi = id => () => ({ titulo: 'Treino perdido', html: `<p><strong>${e(loja.treinos.get(id)?.titulo)}, ${dataMini(loja.treinos.get(id)?.data || hoje())}.</strong> Acontece. O que houve?</p><div class="bts">${['Falta de tempo', 'Cansaço', 'Dor', 'Doente', 'Outro motivo'].map(m => `<button class="bt b2" data-a="perdido" data-id="${e(id)}" data-v="${m}">${m}</button>`).join('')}</div>` });
const folhaPausa = () => ({ titulo: 'Pausar o plano', html: `<p>Os treinos somem da tela e ninguém cobra nada. Na volta, o Claude propõe um retorno aos poucos.</p><div class="bts">${[['ferias', 'Férias'], ['doenca', 'Doença'], ['lesao', 'Lesão']].map(([v, t]) => `<button class="bt b2" data-a="pausar" data-v="${v}">${t}</button>`).join('')}</div>` });

/* ---------- avaliação: a mensagem para o Claude ---------- */
/* Cada semana, de segunda a domingo, tem o seu chat no projeto. Fora das semanas do plano, o nome é a data. */
const chatDaSemana = c => { const n = semanaDe(c, c.hoje), d = diasSemana(c, n); const dias = intervalo(d[0], d[6]); return n >= 1 && n <= c.cfg.semanas ? `semana ${n} (${dias})` : `semana de ${dias}`; };
const mensagem = () => {
  const c = contexto(), p = pendencias(c);
  if (!c.cfg) return `Oi, Claude. Quero criar o plano do meu app de corrida Fôlego. Faça as perguntas, confira com as regras de segurança e só grave no app depois do meu sim.${p.length ? `\n\nPendente:\n${p.map(x => `- ${x}`).join('\n')}` : ''}`;
  return `Oi, Claude. Veja os dados do meu app de corrida Fôlego e cuide do que está pendente. Use o chat da ${chatDaSemana(c)}. Se ele ainda não existir, abra um novo.\n\n${p.length ? `Pendente:\n${p.map(x => `- ${x}`).join('\n')}` : 'Nada está pendente. Só dê uma olhada geral.'}\n\nSe a corrida tiver imagem, leia os números e confirme comigo. Confira tudo com as regras de segurança e só mude o plano depois do meu sim.`;
};
const tituloLevar = c => !c.cfg ? 'Criar meu plano' : pendencias(c).length ? 'Avaliação' : 'Mudar o plano';
const folhaLevar = () => ({ titulo: tituloLevar(contexto()), html: `${comIA = blocoIA()}<p>Copie a mensagem e cole no chat do projeto. ${loja.config ? `O Claude leva para o chat da ${chatDaSemana(contexto())}. Cada semana tem o seu, e você não precisa criar nenhum.` : 'O Claude faz as perguntas lá.'}</p><p class="msg" id="msg">${e(mensagem())}</p>
    <div class="bts"><button class="bt" data-a="copiar">Copiar mensagem</button>${/^https:\/\/claude\.ai\//.test(loja.config?.conversa || '') ? `<a class="bt b2" href="${e(loja.config.conversa)}" target="_blank" rel="noopener">Abrir o projeto</a>` : ''}</div><p class="peq" id="copiou" role="status"></p>` });

/* ---------- perguntar ao Claude aqui ----------
   Só onde ele responde dentro do app: no computador e no navegador. No resto, loja.ia é null e vale a mensagem. */
const SEM_IA = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];
const ERRO_IA = {
  rate_limited: 'Você chegou ao limite de uso do Claude por agora. Tente mais tarde.', session_expired: 'O Claude pede que você entre de novo na conta. Recarregue a página.',
  image_rejected: 'O Claude não abriu a imagem. Preencha a distância e o tempo na corrida e tente de novo.', refused: 'O Claude não respondeu a este pedido. Mude o texto ou leve pela conversa.',
};
const iaVazia = () => ({ conta: '', erro: '', parar: null, r: null, torta: false }); // o que a pessoa escreveu, o que deu errado, como parar, a resposta, e se a última não serviu
let ia = iaVazia(), comIA = '';
const paraCa = c => { const p = pendentes(c); return { ...p, recados: p.recados.filter(r => !SO_NO_CHAT.includes(r.tipo)) }; };
const temPendente = p => p.recados.length + p.corridas.length + p.semana + p.minhas.length > 0;
const blocoIA = () => {
  const c = contexto(); if (!loja.ia || c.cfg?.status !== 'ativo') return '';
  const avaliar = temPendente(paraCa(c)), so = lista('recados').some(r => r.aberto && SO_NO_CHAT.includes(r.tipo));
  return `<section class="papel bloco">${ia.parar ? '<div role="status"><h2>O Claude está lendo</h2><p class="peq">Ele olha as corridas, o plano e os limites. Pode levar um ou dois minutos.</p></div><button class="bt b2" data-a="pararIA">Parar</button>'
    : `<div class="campo"><label for="i-conta">${avaliar ? 'Observações (opcional)' : 'O que você quer mudar?'}</label><textarea id="i-conta" maxlength="1000" placeholder="${avaliar ? 'Senti as pernas pesadas. Posso correr na sexta?' : 'Posso correr na sexta em vez de quinta?'}">${e(ia.conta)}</textarea></div>
    ${ia.erro ? `<p class="erro" role="alert">${e(ia.erro)}</p>` : ''}<button class="bt" data-a="perguntar">Perguntar ao Claude</button>`}</section><h2>Ou pela conversa</h2>${so ? '<p>O aviso sobre a rotina ou a pausa mexe no plano inteiro e fica para a conversa.</p>' : ''}`;
};
const naLevar = () => folha.open && pilha[pilha.length - 1] === folhaLevar;
async function perguntar(recusa = []) {
  const c = contexto(), p = paraCa(c), conta = ia.conta.trim(), vez = new AbortController();
  ia.erro = !conta && !temPendente(p) ? 'Escreva o que você quer mudar.' : ''; if (ia.erro) return pintarFolha(true);
  ia.parar = () => vez.abort(); pintarFolha(true); $('[data-a=pararIA]', folha)?.focus();
  try {
    const max = (await loja.ia.limits().catch(() => null))?.images?.maxCount || 0, comNumeros = k => k.km && k.seg ? 1 : 0;
    const vistas = (await Promise.all(p.corridas.filter(k => k.imagem).sort((a, b) => comNumeros(a) - comNumeros(b)).slice(0, max).map(async k => ({ id: k.id, foto: await baixarFoto(k.imagem).catch(() => null) })))).filter(x => x.foto);
    const revisoes = lista('semanas').sort((a, b) => b.id - a.id).slice(0, 2), pedido = pedidoIA(c, p, { revisoes, conta, imagens: vistas.map(x => x.id), recusa, torta: ia.torta });
    const r = lerIA(c, p, await loja.ia.json(pedido, { signal: vez.signal, ...(vistas.length && { images: vistas.map(x => x.foto) }) }));
    if (vez.signal.aborted) return;
    ia.torta = !(r.fala || r.corridas.length || r.mudancas.length || r.revisao); if (ia.torta) throw new Error('A resposta veio vazia ou fora do formato.');
    ia.r = { ...r, p, nota: novoId('m') };
    abrir(folhaResposta);
  } catch (er) {
    if (vez.signal.aborted) return;
    if (SEM_IA.includes(er?.code)) { loja.ia = null; avisar('Aqui o Claude não pode responder. Copie a mensagem.'); } else ia.erro = ERRO_IA[er?.code] || 'O Claude não respondeu. Tente de novo ou copie a mensagem.';
  } finally { ia.parar = null; if (naLevar()) pintarFolha(true); }
}
const comoFica = t => `${dataMini(t.data)}, ${fmtKm(t.km, 2)} km${partePrincipal(t)?.ritmo ? `, ${fmtFaixa(partePrincipal(t).ritmo)} por km` : ''}`;
const folhaResposta = () => {
  const { fala, corridas, faltou, mudancas, falhas, revisao, p } = ia.r, resto = corridas.length || revisao, muda = mudancas.length > 0, bt = (a, t, b2) => `<button class="bt ${b2 ? 'b2' : ''}" data-a="${a}">${t}</button>`;
  return { titulo: 'Resposta do Claude', html: `${fala ? `<p>${e(fala)}</p>` : ''}
    ${corridas.map(k => `<section class="papel bloco"><div><h2>${e(nomeCorrida(k))}</h2><p class="peq">${dataMini(k.data)}: ${fmtKm(k.km, 2)} km em ${fmtTempo(k.seg)}, ${fmtRitmo(ritmoDe(k))} por km${k.lida ? '. O Claude leu na imagem: confira antes de salvar' : ''}.</p></div>${avaliacao(k.avaliacao)}</section>`).join('')}
    ${faltou.map(k => `<p>A corrida de ${dataMini(k.data)} continua sem avaliação. ${k.km && k.seg ? 'Pergunte de novo ou leve pela conversa.' : 'Abra a corrida, toque em Editar e preencha a distância e o tempo.'}</p>`).join('')}
    ${muda ? `<section class="papel bloco"><h2>Mudança no plano</h2><ul class="pilha">${mudancas.map(({ antes, depois }) => `<li><h3>${e(antes.titulo)}</h3><p class="peq">Agora: ${comoFica(antes)}</p><p>${depois ? `Fica: ${comoFica(depois)}` : 'Sai do plano'}</p></li>`).join('')}</ul></section>
      <ul class="linhas">${falhas.length ? falhas.map(x => `<li class="regra ruim">${ic('alerta')}<div><h3>${x.nome}: fora do limite</h3><p class="peq">${e(x.texto)}</p></div></li>`).join('') : `<li class="regra">${ic('ok')}<div><h3>Dentro das regras de segurança</h3></div></li>`}</ul>` : ''}
    ${revisao ? `<section class="papel bloco"><h2>Revisão da semana ${p.semana}</h2><p>${e(revisao)}</p></section>` : ''}
    <p class="erro" id="i-erro" role="alert"></p>
    <div class="bts">${muda && falhas.length ? bt('outraIA', 'Pedir outra proposta') + (resto ? bt('salvarSemPlano', 'Salvar sem mudar o plano', 1) : '')
      : muda ? bt('salvarComPlano', 'Sim, mudar o plano') + (resto ? bt('salvarSemPlano', 'Salvar sem mudar o plano', 1) : '') : resto ? bt('salvarSemPlano', 'Salvar') : temPendente(p) ? bt('salvarSemPlano', 'Combinado') : ''}${
      muda || resto ? bt('fechar', 'Não salvar', 1) : temPendente(p) ? bt('fechar', 'Deixar pendente', 1) : bt('fechar', 'Entendi')}</div>` };
};
/* Os passos ficam em ia.r: se a internet cair no meio, tentar de novo continua de onde parou. */
async function salvarResposta(comPlano, b) {
  const { corridas, mudancas, resumo, revisao, p, nota } = ia.r, em = new Date().toISOString(), igual = (a, b, campos) => a && campos.every(x => (a[x] ?? null) === (b[x] ?? null));
  if (!ia.r.passos) {
    if (corridas.some(k => !igual(loja.corridas.get(k.id), p.corridas.find(x => x.id === k.id), ['data', 'km', 'seg', 'treinoId', 'avaliacao'])) || mudancas.some(m => !igual(loja.treinos.get(m.antes.id), m.antes, ['data', 'km', 'status'])))
      { $('#i-erro', folha).textContent = 'Os dados mudaram enquanto o Claude respondia. Feche e pergunte de novo.'; return; }
    const mexer = comPlano ? mudancas : [], texto = mexer.length ? resumo || mexer.map(m => `${m.antes.titulo} de ${dataMini(m.antes.data)}: ${m.depois ? comoFica(m.depois) : 'saiu do plano'}.`).join(' ') : p.minhas.length ? 'Conferi as mudanças que você fez. O plano segue assim.' : '';
    ia.r.passos = [
      ...mexer.map(({ antes: { id }, depois }) => () => { if (!depois) return apagar('treinos', id); const { id: _, ...t } = depois; return gravar('treinos', id, t); }),
      ...(texto ? [() => gravar('mudancas', nota, { em, quem: 'claude', texto })] : []),
      ...corridas.map(k => () => mudar('corridas', k.id, { km: k.km, seg: k.seg, avaliacao: k.avaliacao })),
      ...(revisao ? [() => gravar('semanas', String(p.semana), { revisao, em })] : []),
      ...(comPlano || !mudancas.length ? p.recados.map(r => () => mudar('recados', r.id, { aberto: false })) : []), // sem a mudança, o aviso continua aberto
    ];
  }
  const bs = [...folha.querySelectorAll('.bts .bt')]; bs.forEach(x => { x.disabled = true; });
  if (await tentarSalvar(async () => { while (ia.r.passos.length) { await ia.r.passos[0](); ia.r.passos.shift(); } }, comPlano ? 'Salvo. O plano já mudou.' : 'Salvo.')) { ia = iaVazia(); return fechar(); }
  b.disabled = false; $('#i-erro', folha).textContent = 'Não deu para salvar tudo. Tente de novo: o app continua de onde parou.';
}

/* ---------- o que está guardado ---------- */
const comImagem = () => lista('corridas').filter(k => k.imagem).sort((a, b) => porData(b, a));
const folhaImagens = () => { const ks = comImagem(); return { titulo: 'Imagens guardadas', viva: true, html: ks.length ? `<p class="peq">Cada imagem fica junto da corrida dela. Toque para abrir.</p><ul class="galeria">${ks.map(k => `<li><button data-a="corrida" data-id="${e(k.id)}">${urlFoto(k.imagem) ? `<img src="${e(urlFoto(k.imagem))}" alt="" loading="lazy">` : '<i></i>'}<strong>${dataMini(k.data)}</strong><span class="peq">${k.km ? `${fmtKm(k.km, 2)} km` : 'Falta ler'}</span></button></li>`).join('')}</ul>` : '<p>Nenhuma imagem ainda. Elas aparecem aqui quando você registra uma corrida com a imagem do Strava.</p>' }; };
const blocoBanco = () => {
  const n = [[loja.corridas.size, 'corrida', 'corridas', 'irAba', 'corridas'], [comImagem().length, 'imagem do Strava', 'imagens do Strava', 'imagens'], [loja.treinos.size, 'treino do plano', 'treinos do plano', 'irAba', 'plano'], [lista('recados').filter(r => r.aberto).length, 'aviso esperando o Claude', 'avisos esperando o Claude', 'levar']];
  return `<section class="bloco"><div><h2>Banco de dados</h2><p class="peq">Tudo o que você salva fica aqui e aparece em qualquer aparelho com a sua conta do Claude. O Claude lê estes mesmos dados.</p></div>
      <ul class="linhas">${n.filter(x => x[0] || x[3] !== 'levar').map(([q, um, varios, a, v]) => `<li><button class="linha dado" data-a="${a}" data-v="${v || ''}"><b>${q}</b><span>${q === 1 ? um : varios}</span>${ic('indo')}</button></li>`).join('')}</ul>${loja.descargas ? '<button class="bt b2" data-a="baixarCopia">Baixar uma cópia</button>' : ''}</section>`;
};

/* ---------- ajustes ---------- */
let livres = null;
const folhaAjustes = () => {
  const g = loja.config;
  return { titulo: 'Ajustes', html: `${g ? `<section class="papel bloco"><h2>Prova</h2><p><strong>${e(g.prova.nome)}</strong>, ${dataLonga(g.prova.data)} de ${dt(g.prova.data).getFullYear()}${g.prova.metaSeg ? `. Meta: ${horas(g.prova.metaSeg)}` : ''}.</p><p class="peq">Para trocar a prova ou a meta, fale com o Claude.</p></section>
    <section class="bloco"><div><h2>Dias livres para correr</h2><p class="peq">Sua rotina mudou? Marque os novos dias. O plano só muda depois da proposta do Claude e do seu sim.</p></div>
      <div class="opcoes dias">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label><input type="checkbox" name="livre" value="${d}" ${livres.includes(d) ? 'checked' : ''} aria-label="${DIAS[d]}"><span>${DIAS3[d]}</span></label>`).join('')}</div>
      <button class="bt" id="bLivres" data-a="salvarLivres" disabled>Salvar e avisar o Claude</button></section>
    ${g.status === 'ativo' ? `<section class="bloco"><div><h2>Pausar o plano</h2><p class="peq">Para férias, doença ou lesão.</p></div><button class="bt b2" data-a="abrirPausa">Pausar</button></section>` : ''}` : ''}
    ${demo ? '' : blocoBanco()}` };
};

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
  fechar, voltarFolha: () => { ia.parar?.(); pilha.pop(); pintarFolha(); },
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
  levar: () => abrir(folhaLevar),
  imagens: () => abrir(folhaImagens),
  irAba: b => { fechar(); acoes.aba(b); },
  copiar: async () => { const m = $('#copiou', folha); try { await navigator.clipboard.writeText(mensagem()); m.textContent = 'Copiada. Agora cole no chat do projeto.'; } catch { const s = getSelection(), r = document.createRange(); r.selectNodeContents($('#msg', folha)); s.removeAllRanges(); s.addRange(r); m.textContent = 'A mensagem está selecionada. Toque nela e escolha Copiar.'; } },
  abrirPausa: () => abrir(folhaPausa),
  pausar: b => { const v = b.dataset.v; fechar(); est.aba = 'hoje'; est.dia = hoje(); tentarSalvar(async () => { await mudarConfig({ status: 'parado', pausa: { motivo: v, desde: hoje(), onde: '' } }); await recado('pausa', `Pausei o plano em ${dataMini(hoje())}: ${PAUSAS[v]}`); }); desenhar(); },
  voltar: () => tentarSalvar(async () => { await mudarConfig({ status: 'voltando' }); await recado('volta', `Já posso voltar a correr desde ${dataMini(hoje())}. O plano estava parado por ${PAUSAS[loja.config.pausa?.motivo] || 'pausa'}`); }),
  despausar: () => tentarSalvar(async () => { await mudarConfig({ status: 'ativo', pausa: null }); for (const r of lista('recados')) if (['pausa', 'volta', 'dor'].includes(r.tipo) && r.aberto) await apagar('recados', r.id); if (loja.dias.get(hoje())?.dor?.forca === 'forte') await apagar('dias', hoje()); }, 'O plano voltou.'),
  salvarLivres: () => { const d = [...livres].sort((a, b) => (a || 7) - (b || 7)); fechar(); tentarSalvar(async () => { await mudarConfig({ diasLivres: d }); await recado('rotina', `Minha rotina mudou. Agora posso correr em: ${d.map(x => DIAS[x]).join(', ')}`); }, 'Salvo. O Claude propõe a nova semana na conversa.'); },
  perguntar: () => perguntar(), pararIA: () => ia.parar?.(), outraIA: () => { const { falhas } = ia.r; acoes.voltarFolha(); perguntar(falhas); },
  salvarComPlano: b => salvarResposta(true, b), salvarSemPlano: b => salvarResposta(false, b),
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
  else if (x.id === 'i-conta') ia.conta = x.value;
  else if (x.name === 'livre') { livres = [...folha.querySelectorAll('[name=livre]:checked')].map(i => +i.value); const o = loja.config.diasLivres; $('#bLivres', folha).disabled = !livres.length || (livres.length === o.length && livres.every(d => o.includes(d))); }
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
document.addEventListener('visibilitychange', () => { if (!document.hidden && hoje() !== diaAberto) { if (est.dia === diaAberto) est.dia = hoje(); diaAberto = hoje(); desenhar(); } });
if (!demo) try { reg = JSON.parse(localStorage.getItem(CHAVE)) || null; if (reg?.foto?.startsWith('blob:')) reg.foto = ''; } catch { reg = null; }
est.aba = lerHash(); pintarAbas(); abrirDados(desenhar);
}
