/* O pedido que o app faz ao Claude, aqui dentro, e a leitura da resposta. O Claude propõe, plano.js confere e o plano só muda com o sim da
   pessoa. Quando ela quer outra meta ou outros dias, o Claude só entende o pedido: quem monta o plano inteiro é montar.js. Funções puras: quem pergunta e quem salva é telas.js. p: { recados, corridas, semana, minhas }, o que está pendente. */
if (typeof module !== 'undefined') Object.assign(globalThis, require('./montar.js'));

const limiteIA = c => { const fim = diasSemana(c, c.cfg.semanas)[6], vespera = soma(c.cfg.prova.data, -1); return vespera >= c.hoje && vespera < fim ? vespera : fim; }; // o Claude mexe de hoje até a véspera da prova

/* falas: a conversa até aqui, [{ de: 'voce' ou 'claude', texto }]. imagens: ids das corridas que vão com imagem, na ordem.
   recusa: as regras que a proposta anterior não respeitou. torta: a resposta anterior não serviu. negadas: as propostas que a pessoa não quis, [{ dia, proposta }] */
function pedidoIA(c, p, { falas = [], revisoes = [], imagens = [], recusa = [], torta = false, negadas = [] } = {}) {
  const g = c.cfg, n = semanaDe(c, c.hoje), ate = limiteIA(c), perto = soma(c.hoje, 20), dia = d => `${d} (${DIAS[diaSem(d)]})`, porData = (a, b) => a.data < b.data ? -1 : 1;
  const treinos = c.treinos.filter(t => t.data >= soma(c.hoje, -14) && t.data <= perto).sort(porData)
    .map(t => ({ id: t.id, dia: dia(t.data), tipo: t.tipo, titulo: t.titulo, km: t.km, ritmo: fmtFaixa(partePrincipal(t)?.ritmo), partes: (t.partes || []).map(x => `${x.nome}: ${x.vezes ? x.vezes + ' x ' : ''}${x.km} km`), status: t.status, ...(t.motivo && { motivo: t.motivo }) }));
  const depois = c.treinos.filter(t => t.data > perto).sort(porData).map(t => `${t.id}, ${dia(t.data)}, ${t.titulo}, ${t.km} km`);
  const corridas = c.corridas.filter(k => k.data >= soma(c.hoje, -30) || !k.avaliacao).sort(porData)
    .map(k => ({ id: k.id, dia: dia(k.data), treino: k.treinoId, km: k.km, tempo: k.seg && fmtTempo(k.seg), ritmo: ritmoDe(k) && fmtRitmo(ritmoDe(k)), comoFoi: SENT[k.sentimento], dor: k.dor, nota: k.nota, avaliacao: k.avaliacao?.texto || null }));
  const semanas = Array.from({ length: Math.max(0, g.semanas - Math.max(n, 1) + 1) }, (_, i) => Math.max(n, 1) + i), faltam = s => somaKm(c.treinos.filter(t => t.status === 'planejado' && t.data >= c.hoje && diasSemana(c, s).includes(t.data))), limites = semanas.slice(0, 2).map(s => `Semana ${s}${s === n ? `, a de agora (já correu ${fmtKm(kmFeito(c, s))} km e ainda faltam ${fmtKm(faltam(s))} km do plano)` : ''}: ${conferir(c, s).map(r => `${r.nome}: ${r.texto}`).join(' ')}`);
  const fora = semanas.flatMap(s => conferir(c, s).filter(r => !r.ok).map(r => `Semana ${s}, ${r.nome}: ${r.texto}`));
  const pendente = [...p.recados.map(r => r.texto), ...p.corridas.map(k => `Avaliar a corrida ${k.id}`), ...(p.semana ? [`Fazer a revisão da semana ${p.semana}, que já fechou`] : []), ...p.minhas.map(m => `A pessoa mudou o plano no app: ${m.texto}`)];
  return `Você é o treinador de corrida da pessoa que usa este app, e a conversa acontece dentro dele. Fale com ela em português do Brasil, com frases curtas e simples.

Hoje é ${dia(c.hoje)}. Meta: ${g.prova.nome}, ${fmtKm(g.prova.km)} km, em ${g.prova.data}${g.prova.metaSeg ? `, em ${fmtMeta(g.prova.metaSeg)}` : ''}. Dias livres para correr: ${g.diasLivres.map(d => DIAS[d]).join(', ')}.${g.status === 'ativo' ? '' : ` O plano está parado desde ${g.pausa?.desde || c.hoje}${g.pausa?.motivo ? ` (${g.pausa.motivo})` : ''}: não proponha mudança nenhuma.`}

Pendente:
${pendente.length ? pendente.map(x => `- ${x}`).join('\n') : '- Nada.'}
${negadas.length ? `\nA pessoa não quis estas propostas suas. Não repita a mesma, a não ser que ela peça ou que apareça dor. Se o limite continua estourado por isso, só lembre em uma frase:\n${negadas.map(x => `- ${dia(x.dia)}: ${x.proposta}`).join('\n')}\n` : ''}${falas.length ? `\nA conversa até aqui, da fala mais antiga para a mais nova. O que você propôs antes só aconteceu se já aparece nos dados. ${falas[falas.length - 1].de === 'voce' ? 'Responda à última fala da pessoa' : 'Agora a pessoa pediu para você olhar de novo o que está pendente'}:\n${falas.map(f => JSON.stringify({ [f.de === 'claude' ? 'você' : 'pessoa']: f.texto })).join('\n')}\n` : ''}${recusa.length ? `\nA sua proposta passou dos limites, e o app não deixou aprovar. Faça outra que caiba neles, ou explique por que não dá:\n${recusa.slice(0, 6).map(r => `- ${r.nome}: ${r.texto}`).join('\n')}\n` : ''}${torta ? '\nA sua resposta anterior veio fora do formato. Siga o formato do fim desta mensagem.\n' : ''}
Regras:
1. Você só propõe. O app confere os limites, e a pessoa aprova ou não numa tela. Em "fala", diga o que propõe e por quê, sem dizer que já mudou. Ao falar de km, separe o que ela já correu do que ainda está no plano.
2. Só mude o plano por dor, mal-estar, treino perdido, limite estourado, pedido da pessoa ou na revisão da semana. Se nada precisa mudar, deixe "mudancas" e "novos" vazios e diga que o plano segue igual. Treino perdido não se compensa.
3. Só mexa em treino "planejado", de ${c.hoje} a ${ate}. Pode mudar o dia, o km e o ritmo, tirar um treino ou criar um. Um treino por dia, nos dias livres, a não ser que a pessoa peça outro dia. Mexa no mínimo: esta semana e a próxima. Mais longe, só se a pessoa pedir. Menos km agora baixa o limite das semanas seguintes: o app encolhe essas semanas sozinho, junta isso à sua proposta e mostra os números à pessoa. Por isso, se tirar ou encurtar um treino, não diga que o resto do plano segue igual.
4. Limites desta semana e da próxima: ${limites.join(' ') || 'o plano já terminou.'} Os mesmos limites valem para as outras semanas.${fora.length ? ` Já está fora do limite, sem nenhuma mudança sua: ${fora.slice(0, 4).join(' ')} Proponha o menor ajuste que resolva.` : ''}
5. Com dor forte, dor no peito ou falta de ar fora do normal, não proponha treino: mande procurar um médico.
6. Numa corrida, compare com o treino pedido: distância, ritmo, como a pessoa se sentiu e dor. A média da corrida inteira inclui aquecimento e volta à calma. A avaliação fica guardada na corrida mesmo se a pessoa não aprovar a sua proposta: em "plano", diga como a semana fica com esta corrida, sem citar a proposta.
7. ${imagens.length ? `As imagens são das corridas ${imagens.join(', ')}, nesta ordem. Leia nelas a distância e o tempo que faltarem.` : 'Não há imagem nesta conversa.'} Não invente número: se faltar e não der para ler, use null e diga isso no texto.
8. Se faltar algo que só a pessoa sabe e que muda a sua resposta, faça uma pergunta só, em "pergunta", com até quatro respostas curtas em "opcoes", e deixe "mudancas" e "novos" vazios. Não pergunte o que está nos dados, nem se pode propor: proponha.
9. Nunca mande a pessoa para outra conversa nem prometa fazer algo depois: tudo o que você decidir vai nesta resposta. No app ela mesma pode editar uma corrida, mudar um treino de dia e, em Ajustes, pausar o plano.
10. Se a pessoa quiser outra meta (distância, tempo ou data), preencha "meta". O que ela não mudou fica igual à meta de agora, mas o tempo de uma distância não serve para outra. "tempo" é null se ela não falou em tempo, e "data" é null se ela não tem um dia certo: o app escolhe o primeiro em que dá para chegar bem. Se os dias livres dela mudaram, preencha "dias" com todos os dias em que ela pode correr. Nos dois casos deixe "mudancas" e "novos" vazios: o app monta o plano inteiro, mostra os números logo abaixo da sua fala e pede o sim. Na fala, só diga se o pedido faz sentido, sem citar km nem datas que você não sabe.

Dados: ${JSON.stringify({ treinos, depois, corridas, revisoes })}

Responda só com um JSON neste formato:
{"fala": "uma a três frases para a pessoa", "pergunta": {"texto": "uma pergunta curta", "opcoes": ["uma resposta", "outra resposta"]}, "corridas": [{"id": "…", "km": 5.2, "tempo": "35:30", "texto": "uma ou duas frases", "pontos": [{"ok": true, "texto": "Distância certa"}], "plano": "Com esta corrida, a semana soma 12 km."}], "mudancas": [{"id": "id do treino", "dia": "AAAA-MM-DD", "km": 5, "ritmo": ["6:15", "7:00"], "tirar": false}], "novos": [{"dia": "AAAA-MM-DD", "tipo": "leve, forte ou longo", "titulo": "Corrida leve", "km": 4, "ritmo": ["6:15", "7:00"]}], "meta": {"km": 10, "tempo": "50:00", "data": "AAAA-MM-DD"}, "dias": ["terça", "quinta", "domingo"], "resumo": "uma linha com o que muda no plano, ou vazio", "revisao": "o resumo da semana que fechou, ou vazio"}
Sem pergunta, use "pergunta": null. Se a meta ou os dias livres não mudam, use null neles. Em "corridas", só estas: ${p.corridas.map(k => k.id).join(', ') || 'nenhuma'}. Em "pontos", até três. ${p.semana ? `Em "revisao", compare o planejado e o feito na semana ${p.semana}, conte como a pessoa se sentiu e o que ficou combinado.` : 'Deixe "revisao" vazio.'}`;
}

/* Aproveita da resposta só o que o app entende. O que já foi preenchido pela pessoa não muda, e o plano só muda dentro do combinado no pedido. */
function lerIA(c, p, r) {
  const texto = (s, max) => typeof s === 'string' ? s.trim().slice(0, max) : '', itens = x => Array.isArray(x) ? x : [], ate = limiteIA(c), dia = d => /^\d{4}-\d\d-\d\d$/.test(d) && d >= c.hoje && d <= ate ? d : '';
  const faixa = x => { const l = itens(x).map(lerTempo).filter(s => s >= 150 && s <= 900).sort((a, b) => a - b); return l.length === 2 ? l : null; };
  const corridas = p.corridas.flatMap(k => {
    const a = itens(r?.corridas).find(x => x?.id === k.id), fala = texto(a?.texto, 500); if (!fala) return [];
    const km = k.km || lerKm(a.km), seg = k.seg || lerTempo(a.tempo); if (!km || !seg) return []; // sem os números não há o que comparar
    const pontos = itens(a.pontos).filter(x => texto(x?.texto, 120)).slice(0, 3).map(x => ({ ok: x.ok !== false, texto: texto(x.texto, 120) }));
    return [{ id: k.id, km, seg, lida: km !== k.km || seg !== k.seg, avaliacao: { em: c.hoje, texto: fala, pontos, plano: texto(a.plano, 200) } }];
  });
  if (c.cfg.status !== 'ativo') r = { ...r, mudancas: [], novos: [], meta: null, dias: null };
  const novos = new Map(c.treinos.map(t => [t.id, t])), mexiveis = t => t && t.status === 'planejado' && t.tipo !== 'prova' && t.data >= c.hoje;
  for (const m of itens(r?.mudancas).slice().reverse()) { // repetido: vale o primeiro
    const t = c.treinos.find(x => x.id === m?.id); if (!mexiveis(t)) continue;
    if (m.tirar === true) { novos.delete(t.id); continue; }
    const km = lerKm(m.km) || t.km; novos.set(t.id, { ...t, data: dia(m.dia) || t.data, km, partes: ajustarPartes(t, t.tipo, km, faixa(m.ritmo)) });
  }
  itens(r?.novos).slice(0, 12).forEach((m, i) => {
    const data = dia(m?.dia), km = lerKm(m?.km), tipo = ['leve', 'forte', 'longo'].includes(m?.tipo) ? m.tipo : 'leve', id = `n-${data}-${i + 1}`; if (!data || !km || km > 45 || novos.has(id)) return;
    const base = { ...corridaLeve(c, data, km, ''), tipo, titulo: texto(m.titulo, 60) || { leve: 'Corrida leve', forte: 'Treino forte', longo: 'Corrida longa' }[tipo] };
    novos.set(id, { id, ...base, partes: ajustarPartes(null, tipo, km, faixa(m.ritmo) || base.partes[0].ritmo) });
  });
  const ctx = { ...c, corridas: c.corridas.map(k => ({ ...k, ...corridas.find(x => x.id === k.id) })) }, inteiro = planoInteiro(ctx, r);
  let mudancas = inteiro ? inteiro.mudancas : diferenca(c.treinos, [...novos.values()]), falhas = inteiro ? inteiro.falhas : mudancas.length ? conferirProposta(ctx, mudancas) : [];
  if (falhas.length && !inteiro) { // as semanas depois das que o Claude mexeu encolhem sozinhas até caber. app: true marca esses treinos
    const ultima = Math.max(...mudancas.flatMap(m => [m.antes, m.depois]).filter(x => x?.data).map(x => semanaDe(c, x.data))), dele = new Set(mudancas.map(m => m.id));
    const todas = diferenca(c.treinos, aparar({ ...ctx, treinos: [...novos.values()] }, ultima + 1)).map(m => dele.has(m.id) ? m : { ...m, app: true }); if (!conferirProposta(ctx, todas).length) { mudancas = todas; falhas = []; }
  }
  const q = texto(r?.pergunta?.texto, 300), pergunta = q && !mudancas.length && !inteiro ? { texto: q, opcoes: itens(r.pergunta.opcoes).map(o => texto(o, 80)).filter(Boolean).slice(0, 4) } : null;
  return { fala: texto(r?.fala, 900) || (mudancas.length ? q : ''), pergunta, corridas, faltou: p.corridas.filter(k => !corridas.some(x => x.id === k.id)).map(k => k.id), mudancas, falhas, resumo: texto(r?.resumo, 200), ...inteiro?.conta, revisao: p.semana ? texto(r?.revisao, 1200) : '' };
}
/* A pessoa quer outra meta ou outros dias: devolve o plano novo inteiro, ou null se nada disso mudou */
function planoInteiro(c, r) {
  const { prova, diasLivres } = c.cfg, simples = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().slice(0, 3);
  const dias = emOrdem(new Set((Array.isArray(r?.dias) ? r.dias : []).map(d => DIAS.findIndex(x => simples(x) === simples(d))).filter(d => d >= 0))), outros = dias.length > 1 && !igual(dias, emOrdem(diasLivres));
  const m = r?.meta || {}, km = lerKm(m.km) || prova.km, mesma = km === prova.km, metaSeg = m.tempo === undefined && mesma ? prova.metaSeg || null : lerMeta(String(m.tempo ?? ''), km), data = m.data === undefined && mesma ? prova.data : /^\d{4}-\d\d-\d\d$/.test(m.data) ? m.data : null, nova = r?.meta && !(mesma && metaSeg === (prova.metaSeg || null) && data === prova.data);
  if (!nova && !outros) return null;
  const ctx = outros ? { ...c, cfg: { ...c.cfg, diasLivres: dias } } : c;
  if (!nova) { const n = novaRotina(c, dias), { resumo, fala } = contarRotina(c, n); return { mudancas: n.mudancas, falhas: conferirProposta(c, n.mudancas, n.config), conta: { config: n.config, resumo, detalhe: fala } }; }
  const errada = km < 3 || km > 42.2 ? 'O app monta planos de 3 a 42,2 km.' : data > soma(c.hoje, 364) ? 'A data precisa ser em até um ano.' : '', n = errada ? {} : novaMeta(ctx, { km, metaSeg, data, nome: mesma ? prova.nome : '' });
  if (errada || n.cedo) return { mudancas: [], falhas: [{ nome: 'Meta', texto: errada || `É muito perto para montar um plano. A data precisa ser ${n.cedo} ou depois.` }] };
  const config = { ...n.config, ...(outros && { diasLivres: dias }) }, { fala, ...conta } = contarMeta(ctx, n, !!data); return { mudancas: n.mudancas, falhas: conferirProposta(c, n.mudancas, config), conta: { config, detalhe: fala, ...conta } };
}
if (typeof module !== 'undefined') module.exports = { pedidoIA, lerIA };
