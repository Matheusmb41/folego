/* O pedido que o app faz ao Claude aqui dentro, e a leitura da resposta. Só existe onde o Claude deixa: no computador e no navegador.
   O Claude propõe, regras.js confere e nada é salvo sem o sim da pessoa. Funções puras: quem pergunta e quem salva é telas.js.
   p: { recados, corridas, semana, minhas }, o que está pendente. */
if (typeof module !== 'undefined') Object.assign(globalThis, require('./regras.js'));

const SO_NO_CHAT = ['rotina', 'pausa', 'volta', 'dor']; // mexem no plano inteiro: ficam para a conversa
const limiteIA = c => diasSemana(c, semanaDe(c, c.hoje) + 1)[6]; // o Claude só mexe desta semana até o fim da próxima

/* imagens: ids das corridas que vão com imagem, na ordem. recusa: as regras que a proposta anterior não respeitou. torta: a resposta anterior não serviu */
function pedidoIA(c, p, { revisoes = [], conta = '', imagens = [], recusa = [], torta = false } = {}) {
  const g = c.cfg, n = semanaDe(c, c.hoje), ate = limiteIA(c), dia = d => `${d} (${DIAS[diaSem(d)]})`;
  const treinos = c.treinos.filter(t => t.data >= soma(c.hoje, -14) && t.data <= soma(ate, 14)).sort((a, b) => a.data < b.data ? -1 : 1)
    .map(t => ({ id: t.id, dia: dia(t.data), tipo: t.tipo, titulo: t.titulo, km: t.km, ritmo: fmtFaixa(partePrincipal(t)?.ritmo), partes: (t.partes || []).map(x => `${x.nome}: ${x.vezes ? x.vezes + ' x ' : ''}${x.km} km`), status: t.status, ...(t.motivo && { motivo: t.motivo }) }));
  const corridas = c.corridas.filter(k => k.data >= soma(c.hoje, -30) || !k.avaliacao)
    .map(k => ({ id: k.id, dia: dia(k.data), treino: k.treinoId, km: k.km, tempo: k.seg && fmtTempo(k.seg), ritmo: ritmoDe(k) && fmtRitmo(ritmoDe(k)), comoFoi: SENT[k.sentimento], dor: k.dor, nota: k.nota, avaliacao: k.avaliacao?.texto || null }));
  const limites = [n, n + 1].filter(s => s >= 1 && s <= g.semanas).map(s => `Semana ${s}: ${conferir(c, s).map(r => `${r.nome}: ${r.texto}`).join(' ')}`);
  const pendente = [...p.recados.map(r => r.texto), ...p.corridas.map(k => `Avaliar a corrida ${k.id}`), ...(p.semana ? [`Fazer a revisão da semana ${p.semana}, que já fechou`] : []), ...p.minhas.map(m => `A pessoa mudou o plano no app: ${m.texto}`)];
  return `Você é o treinador de corrida da pessoa que usa este app. Fale com ela em português do Brasil, com frases curtas e simples.

Hoje é ${dia(c.hoje)}. Meta: ${g.prova.nome}, ${fmtKm(g.prova.km)} km, em ${g.prova.data}${g.prova.metaSeg ? `, em ${horas(g.prova.metaSeg)}` : ''}. Dias livres para correr: ${g.diasLivres.map(d => DIAS[d]).join(', ')}.

Pendente:
${pendente.length ? pendente.map(x => `- ${x}`).join('\n') : '- Nada. A pessoa quer falar com você.'}
${conta ? `\nA pessoa acrescentou agora: ${JSON.stringify(conta)}\n` : ''}${recusa.length ? `\nA sua proposta anterior passou dos limites, e o app não deixou aprovar. Faça outra que caiba neles:\n${recusa.map(r => `- ${r.nome}: ${r.texto}`).join('\n')}\n` : ''}${torta ? '\nA sua resposta anterior veio fora do formato. Siga o formato do fim desta mensagem.\n' : ''}
Regras:
1. Você só propõe. O app confere os limites, e a pessoa aprova ou não.
2. Só mude o plano por dor, mal-estar, treino perdido, pedido da pessoa ou na revisão da semana. Se nada precisa mudar, deixe "mudancas" vazio e diga que o plano segue igual. Treino perdido não se compensa.
3. Só mexa em treino "planejado", de ${c.hoje} a ${ate}. Pode mudar o dia, o km e o ritmo, ou tirar o treino. Um treino por dia, nos dias livres.
4. Limites: ${limites.join(' ') || 'o plano ainda não começou.'}
5. Com dor forte, dor no peito ou falta de ar fora do normal, não proponha treino: mande procurar um médico.
6. Numa corrida, compare com o treino pedido: distância, ritmo, como a pessoa se sentiu e dor. A média da corrida inteira inclui aquecimento e volta à calma.
7. ${imagens.length ? `As imagens são das corridas ${imagens.join(', ')}, nesta ordem. Leia nelas a distância e o tempo que faltarem.` : 'Não há imagem nesta conversa.'} Não invente número: se faltar e não der para ler, use null e diga isso no texto.

Dados: ${JSON.stringify({ treinos, corridas, revisoes })}

Responda só com um JSON neste formato:
{"fala": "uma ou duas frases para a pessoa", "corridas": [{"id": "…", "km": 5.2, "tempo": "35:30", "texto": "uma ou duas frases", "pontos": [{"ok": true, "texto": "Distância certa"}], "plano": "O plano segue igual."}], "mudancas": [{"id": "id do treino", "dia": "AAAA-MM-DD", "km": 5, "ritmo": ["6:15", "7:00"], "tirar": false}], "resumo": "uma linha com o que muda no plano, ou vazio", "revisao": "o resumo da semana que fechou, ou vazio"}
Em "corridas", só estas: ${p.corridas.map(k => k.id).join(', ') || 'nenhuma'}. Em "pontos", até três. ${p.semana ? `Em "revisao", compare o planejado e o feito na semana ${p.semana}, conte como a pessoa se sentiu e o que ficou combinado.` : 'Deixe "revisao" vazio.'}`;
}

/* Aproveita da resposta só o que o app entende. O que já foi preenchido pela pessoa não muda, e o plano só muda dentro do combinado no pedido. */
function lerIA(c, p, r) {
  const texto = (s, max) => typeof s === 'string' ? s.trim().slice(0, max) : '', itens = x => Array.isArray(x) ? x : [], ate = limiteIA(c);
  const corridas = p.corridas.flatMap(k => {
    const a = itens(r?.corridas).find(x => x?.id === k.id), fala = texto(a?.texto, 500); if (!fala) return [];
    const km = k.km || lerKm(a.km), seg = k.seg || lerTempo(a.tempo); if (!km || !seg) return []; // sem os números não há o que comparar
    const pontos = itens(a.pontos).filter(x => texto(x?.texto)).slice(0, 3).map(x => ({ ok: x.ok !== false, texto: texto(x.texto, 120) }));
    return [{ ...k, km, seg, lida: km !== k.km || seg !== k.seg, avaliacao: { em: c.hoje, texto: fala, pontos, plano: texto(a.plano, 200) } }];
  });
  const mudancas = itens(r?.mudancas).flatMap((m, i, todas) => {
    const t = c.treinos.find(x => x.id === m?.id); if (!t || todas.findIndex(x => x?.id === t.id) < i || t.status !== 'planejado' || t.tipo === 'prova' || t.data < c.hoje || t.data > ate) return [];
    if (m.tirar === true) return [{ antes: t, depois: null }];
    const data = /^\d{4}-\d\d-\d\d$/.test(m.dia) && m.dia >= c.hoje && m.dia <= ate ? m.dia : t.data, km = lerKm(m.km) || t.km;
    const ritmo = itens(m.ritmo).map(lerTempo).filter(s => s >= 150 && s <= 900).sort((a, b) => a - b), depois = { ...t, data, km, partes: ajustarPartes(t, t.tipo, km, ritmo.length === 2 ? ritmo : null) };
    return JSON.stringify(depois) === JSON.stringify(t) ? [] : [{ antes: t, depois }];
  });
  const aplicar = l => l.flatMap(t => { const m = mudancas.find(x => x.antes.id === t.id); return !m ? [t] : m.depois ? [m.depois] : []; });
  const ctx = { ...c, corridas: c.corridas.map(k => corridas.find(x => x.id === k.id) || k) }, falhas = conferirMudanca(ctx, aplicar, mudancas.flatMap(m => [m.antes.data, (m.depois || m.antes).data]));
  const dois = aplicar(c.treinos).find((t, _, l) => mudancas.some(m => m.depois?.id === t.id && m.depois.data !== m.antes.data) && l.some(o => o.id !== t.id && o.data === t.data && o.status === 'planejado'));
  if (dois) falhas.push({ nome: 'Um treino por dia', texto: `${cap(dataCurta(dois.data))} já tem outro treino.` });
  return { fala: texto(r?.fala, 600), corridas, faltou: p.corridas.filter(k => !corridas.some(x => x.id === k.id)), mudancas, falhas, resumo: texto(r?.resumo, 200), revisao: p.semana ? texto(r?.revisao, 1200) : '' };
}
if (typeof module !== 'undefined') module.exports = { SO_NO_CHAT, pedidoIA, lerIA };
