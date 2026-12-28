/* O app dentro do Claude: o que ele grava por fora aparece, o que a pessoa faz fica salvo, o pedido corre em segundo plano, o plano só muda com o sim, e sem sinal nada se perde.
   node testes/app.js */
const assert = require('assert/strict'), fs = require('fs'), path = require('path');
const { rodar, exemplo, clicar, marcar, texto, folha, dados, FOTO } = require('./ver');
const FIGURINHA = path.join(__dirname, 'figurinhas', 'branca.png');
const conversa = (p, onde, d) => p.evaluate(([o, x]) => x ? window.teste.gravar(o, x) : window.teste.apagar(o), [onde, d]).then(() => p.waitForTimeout(80)); // o Claude grava pela conversa
const enviar = async p => { await clicar(p, '#r-form button[type=submit]'); await p.waitForTimeout(250); };
/* o Claude de mentira: o que ele responde, o que o app pediu, e a faixa acima das abas */
const resposta = (p, r) => p.evaluate(x => { window.teste.resposta = x; }, r), pedidos = p => p.evaluate(() => window.teste.pedidos), espera = (p, ms = 500) => p.waitForTimeout(ms);
const faixa = p => p.locator('#claude').innerText().then(t => t.replace(/\s+/g, ' ').trim()), ver = p => clicar(p, '#bClaude'), conversas = async banco => Object.entries(await banco()).filter(([, d]) => d.tipo === 'pedido').map(([onde, d]) => ({ onde, ...d }));
const pedir = async (p, r, fala) => { await resposta(p, r); if (fala) await p.fill('#i-fala', fala); await clicar(p, '#folha [data-a=enviar]'); await espera(p); }; // manda e espera a resposta, sem abrir nada
const nota1224 = { id: 'c-1224', texto: 'Boa.', pontos: [], plano: '' }, avaliada = () => ({ ...exemplo()['corridas/c-1224'], avaliacao: { em: '2026-12-24', texto: 'Boa.', pontos: [], plano: '' } });
const plano = (extra = {}) => ({ status: 'ativo', pausa: null, prova: { nome: 'Meia maratona', km: 21.1, data: '2027-03-06', metaSeg: 7200 }, inicio: '2026-12-21', semanas: 11, diasLivres: [2, 4, 0], base: { semanaKm: 20, longaKm: 8 }, regras: { longaPct: 10, semanaPct: 10, leveCada: 4, descansoMin: 2 }, ...extra });
const treino = (data, km, extra = {}) => ({ data, tipo: 'leve', titulo: 'Corrida leve', km, partes: [{ nome: 'Corrida leve', km, ritmo: [360, 390], esforco: 2 }], objetivo: '', status: 'planejado', corridaId: null, ...extra });
const corrida = (data, extra = {}) => ({ data, treinoId: null, km: 8, seg: 2765, sentimento: 'bom', dor: null, nota: '', imagem: null, origem: 'imagem', avaliacao: null, criado: `${data}T10:00:00Z`, ...extra });

rodar([
  ['o caminho inteiro: plano, corrida com imagem, avaliação e mudanças', { docs: {} }, async (p, { banco, imagens, foto }) => {
    assert.match(await texto(p), /Seu plano começa numa conversa/);
    await conversa(p, 'corridas/antiga', corrida('2026-12-25')); await clicar(p, '#a-corridas'); assert.match(await texto(p), /8 km em 1 corrida/); // antes do plano, as corridas já aparecem
    await conversa(p, 'corridas/antiga');

    /* o plano gravado pela conversa aparece sozinho */
    await conversa(p, 'app/config', plano()); await conversa(p, 'treinos/hoje', treino('2026-12-26', 8, { titulo: 'Corrida longa', tipo: 'longo' })); await conversa(p, 'treinos/depois', treino('2026-12-31', 5)); await conversa(p, 'mudancas/m1', { em: '2026-12-26T09:00:00Z', quem: 'claude', texto: 'Plano criado.' });
    await clicar(p, '#a-hoje'); assert.match(await texto(p), /Corrida longa/); assert.match(await texto(p), /Semana 1 de 11/); await clicar(p, '#a-plano'); assert.match(await texto(p), /70 dias para a prova.*Plano criado\./); await clicar(p, '#a-hoje');

    await clicar(p, '[data-a=estouBem]'); assert.equal((await banco())['dias/2026-12-26'].bem, true); assert.match(await texto(p), /Bom treino!/);
    await clicar(p, '.peito [data-a=registrar]'); await p.setInputFiles('#r-arq', FIGURINHA); await p.waitForSelector('.foto img'); await marcar(p, 'sent', 'bom'); await marcar(p, 'doeu', 'nao'); await foto('app-registrar'); await enviar(p);
    assert.match(await folha(p), /Corrida salva.*já estão no banco de dados.*lê os números na imagem\. Observações \(opcional\) Enviar para avaliação Agora não$/); await foto('app-corrida-salva'); await clicar(p, '#folha .b2[data-a=fechar]'); assert.match(await texto(p), /Para o Claude Corrida de .*Corrida longa: falta avaliação \(tem imagem\) Pedir avaliação/);
    let b = await banco(); const [caminho, k] = Object.entries(b).find(([o]) => o.startsWith('corridas/')), id = caminho.slice(9);
    assert.deepEqual([k.treinoId, k.sentimento, k.km, k.origem, b['treinos/hoje'].status, b['treinos/hoje'].corridaId], ['hoje', 'bom', null, 'imagem', 'feito', id]); assert.equal(imagens.get(k.imagem).subarray(0, 2).toString('hex'), 'ffd8', 'a imagem guardada é um JPEG');

    await conversa(p, caminho, { ...k, km: 8, seg: 2765, avaliacao: { em: '2026-12-26', texto: 'Longa no ritmo pedido.', pontos: [{ ok: true, texto: 'Distância certa' }], plano: 'O plano segue igual.' } }); assert.match(await texto(p), /Longa no ritmo pedido/);
    await p.reload(); await p.waitForTimeout(700); assert.match(await texto(p), /46:05/); await clicar(p, '#a-corridas'); assert.ok(await p.evaluate(() => document.querySelector('.fotinha')?.naturalWidth > 100), 'a miniatura abre depois de recarregar');

    /* mudar de dia, editar, tirar e desfazer */
    await clicar(p, '#a-plano'); await clicar(p, '#sProx'); await clicar(p, '#t-depois'); await clicar(p, '#folha [data-a=mover]'); await clicar(p, '#folha [data-a=moverPara]');
    b = await banco(); assert.notEqual(b['treinos/depois'].data, '2026-12-31'); assert.equal(Object.values(b).filter(d => d.quem === 'voce').length, 1); await clicar(p, '#bDesfazer'); b = await banco(); assert.equal(b['treinos/depois'].data, '2026-12-31'); assert.equal(Object.values(b).filter(d => d.quem === 'voce').length, 0);
    await clicar(p, '#a-plano'); await clicar(p, '#sProx'); await clicar(p, '#t-depois'); await clicar(p, '#folha [data-a=editar]'); await p.fill('#e-km', '6,5'); await clicar(p, '#e-form button[type=submit]'); b = await banco(); assert.equal(b['treinos/depois'].km, 6.5); assert.equal(b['treinos/depois'].partes[0].km, 6.5);
    await clicar(p, '#t-depois'); await clicar(p, '#folha [data-a=excluirTreino]'); assert.equal((await banco())['treinos/depois'], undefined); await clicar(p, '#bDesfazer'); assert.equal((await banco())['treinos/depois'].km, 6.5);

    /* excluir a corrida apaga a imagem e devolve o treino */
    await clicar(p, '#a-corridas'); await clicar(p, `#c-${id}`); await clicar(p, '#folha [data-a=excluirCorrida]'); await clicar(p, '#folha [data-a=excluirCorrida]'); await p.waitForTimeout(200);
    b = await banco(); assert.equal(b[caminho], undefined); assert.deepEqual([b['treinos/hoje'].status, b['treinos/hoje'].corridaId], ['planejado', null]); assert.equal(imagens.has(k.imagem), false); assert.equal(imagens.has(FOTO), true);
  }],
  ['rotina nova: o app mostra como o plano fica, e só muda com o sim', {}, async (p, { banco, foto, sobra }) => {
    const dia = d => p.locator(`#folha label:has(input[value="${d}"])`).click(), quais = async () => (await banco())['app/config'].diasLivres;
    await clicar(p, '#bAjustes'); assert.match(await folha(p), /qualquer aparelho com a sua conta do Claude/); assert.doesNotMatch(await folha(p), /Sair|senha|e-mail/i); const antes = await banco(), eram = antes['app/config'].diasLivres;
    for (const d of eram) await dia(d); assert.equal(await p.locator('#bLivres').isDisabled(), true, 'com menos de dois dias não há plano'); for (const d of [1, 3, 5]) await dia(d); await clicar(p, '#bLivres'); await espera(p, 300);
    assert.match(await folha(p), /^Fechar Como o plano fica|^Como o plano fica/); assert.match(await folha(p), /Os treinos passam para segunda, quarta e sexta.*As próximas semanas.*Dentro das regras de segurança Sim, mudar o plano Não mudar$/); assert.equal(await sobra(), 0); await foto('claude-rotina'); assert.deepEqual(await quais(), eram);
    await clicar(p, '#folha [data-a=encerrar]'); await espera(p, 300); assert.deepEqual(await quais(), eram); assert.equal(await faixa(p), ''); assert.equal((await pedidos(p)).length, 0, 'é conta do app: o Claude não é chamado');
    await clicar(p, '#bAjustes'); for (const d of eram) await dia(d); for (const d of [1, 3, 5]) await dia(d); await clicar(p, '#bLivres'); await espera(p, 300); await clicar(p, '#folha [data-a=fechar]'); assert.match(await faixa(p), /Falta o seu sim Rotina nova: segunda, quarta e sexta/); await foto('claude-falta-sim');
    await ver(p); await clicar(p, '#folha [data-a=sim]'); assert.match(await faixa(p), /Mudando o plano/); await p.waitForFunction(() => !document.querySelector('#claude button'), null, { timeout: 15000 }); const b = await banco(); assert.deepEqual(b['app/config'].diasLivres, [1, 3, 5]);
    assert.ok(Object.entries(b).filter(([o, t]) => o.startsWith('treinos/') && t.status === 'planejado' && t.tipo !== 'prova' && t.data >= '2026-12-28').every(([, t]) => [1, 3, 5].includes(new Date(t.data + 'T12:00').getDay()))); assert.ok(Object.values(b).some(d => d.quem === 'app' && /Rotina nova/.test(d.texto)));
    await clicar(p, '#bDesfazer'); await p.waitForFunction(() => /Desfeito/.test(document.querySelector('#aviso').innerText), null, { timeout: 15000 }); const c = await banco(), so = x => Object.fromEntries(Object.entries(x).filter(([o]) => /^(treinos|app|mudancas)\//.test(o))); assert.deepEqual(so(c), so(antes), 'desfazer volta tudo ao que era');
  }],
  ['pausa e volta: o app propõe a volta aos poucos, e só muda com o sim', {}, async (p, { banco, foto, sobra }) => {
    const cfg = async () => (await banco())['app/config']; await clicar(p, '#bAjustes'); await clicar(p, '#folha [data-a=abrirPausa]'); await clicar(p, '#folha [data-v=ferias]'); assert.match(await texto(p), /Plano parado/); assert.deepEqual((await cfg()).pausa, { motivo: 'ferias', desde: '2026-12-26', onde: '' }); await foto('app-pausa');
    await clicar(p, '[data-a=despausar]'); assert.deepEqual([(await cfg()).status, (await cfg()).pausa], ['ativo', null]);
    /* parar por dor e depois por férias: o lugar da dor não sobra na pausa nova */
    await clicar(p, '[data-a=naoBem]'); await marcar(p, 'motivo', 'dor'); await p.fill('#m-onde', 'Joelho'); await marcar(p, 'forca', 'forte'); await clicar(p, '#m-form button[type=submit]'); await clicar(p, '#folha .bts [data-a=fechar]'); assert.equal((await cfg()).pausa.onde, 'Joelho'); assert.doesNotMatch(await texto(p), /Pedir ajuste/);
    /* três semanas depois */
    const antes = await cfg(); await p.clock.setFixedTime(new Date('2027-01-18T09:00:00')); await p.reload(); await espera(p, 700); await clicar(p, '[data-a=voltar]'); await espera(p, 300);
    assert.match(await folha(p), /Como o plano fica.*Você ficou 25 dias sem correr\. A volta é aos poucos: 4 semanas com corridas leves.*Dentro das regras de segurança Sim, voltar assim Ainda não$/); assert.equal(await sobra(), 0); await foto('claude-volta'); await clicar(p, '#folha [data-a=fechar]'); assert.match(await texto(p), /Quase de volta/); assert.equal((await cfg()).status, 'parado');
    await clicar(p, '#tela [data-a=claude]'); await clicar(p, '#folha [data-a=sim]'); await p.waitForFunction(() => !document.querySelector('#claude button'), null, { timeout: 15000 }); const b = await banco(), g = b['app/config']; assert.deepEqual([g.status, g.pausa], ['ativo', null]); assert.ok(g.prova.data > antes.prova.data && g.semanas > antes.semanas); assert.match(await texto(p), /Segunda, 18 jan/); assert.ok(!Object.values(b).some(d => d.aberto), 'nada fica em aberto');
  }],
  ['o atalho #registrar abre o registro, e vale de novo', { rota: '#registrar' }, async p => {
    assert.match(await folha(p), /Registrar corrida/); assert.equal(await p.evaluate(() => location.hash), '#hoje'); await clicar(p, '#folha [data-a=fechar]'); await clicar(p, '#a-plano');
    await p.evaluate(() => { location.hash = '#registrar'; }); await p.waitForTimeout(200); assert.match(await folha(p), /Registrar corrida/); await clicar(p, '#folha [data-a=fechar]'); assert.match(await texto(p), /Sábado, 26 dez/);
    await p.evaluate(() => { location.hash = '#plano'; }); await p.waitForTimeout(200); assert.match(await texto(p), /85 dias para a prova/);
  }],
  ['o atalho #treino-ID abre aquele treino; se ele saiu do plano, fica em Hoje', { rota: '#treino-s05-leve' }, async p => {
    assert.match(await folha(p), /Terça, 29 dez.*6 km.*Partes do treino/); await clicar(p, '#folha [data-a=fechar]'); await clicar(p, '#a-corridas');
    await p.evaluate(() => { location.hash = '#treino-que-saiu'; }); await p.waitForTimeout(200); assert.equal(await p.locator('#folha[open]').count(), 0); assert.match(await texto(p), /Sábado, 26 dez/); assert.equal(await p.evaluate(() => location.hash), '#hoje');
  }],

  /* ---------- sem sinal ---------- */
  ['sem rede: avisa na hora e guarda o que foi preenchido', {}, async (p, a) => {
    await clicar(p, '#a-mais'); await p.fill('#r-km', '7'); await p.fill('#r-tempo', '5000'); await marcar(p, 'sent', 'facil'); await marcar(p, 'doeu', 'nao'); await a.ctx.setOffline(true); const t = Date.now(); await enviar(p);
    assert.match(await texto(p, '#r-erro'), /O que você preencheu continua aqui/); assert.ok(Date.now() - t < 1500); assert.equal(Object.keys(await a.banco()).filter(o => o.startsWith('corridas/')).length, 11); await a.ctx.setOffline(false); await p.reload(); await p.waitForTimeout(700);
    await clicar(p, '#a-mais'); assert.equal(await p.inputValue('#r-km'), '7'); await enviar(p); assert.match(await folha(p), /Corrida salva/); assert.equal(Object.keys(await a.banco()).filter(o => o.startsWith('corridas/')).length, 12);
  }],
  ['falha que passa: o app tenta mais uma vez sozinho', {}, async (p, { banco }) => {
    await p.evaluate(() => { window.teste.erro = 'unavailable'; setTimeout(() => { window.teste.erro = null; }, 300); }); await clicar(p, '[data-a=estouBem]'); await p.waitForTimeout(1500); assert.equal((await banco())['dias/2026-12-26'].bem, true); assert.equal(await texto(p, '#aviso'), '');
  }],
  ['dados sem confirmação: mostra o que tem e avisa', {}, async (p, { foto }) => {
    await p.evaluate(() => { window.teste.cache = true; window.teste.avisar(); }); await p.clock.runFor(11000); await p.waitForTimeout(200); assert.match(await texto(p), /Sem contato com o banco de dados/); assert.match(await texto(p), /Longo curto/); await foto('app-sem-sinal');
    await p.evaluate(() => { window.teste.cache = false; window.teste.avisar(); }); await p.waitForTimeout(200); assert.doesNotMatch(await texto(p), /Sem contato/);
  }],
  ['ligação que cai e volta: o app escuta de novo', {}, async p => {
    await p.evaluate(() => window.teste.derrubar('unavailable')); await p.clock.runFor(5200); await p.waitForTimeout(150); await conversa(p, 'mudancas/nova', { em: '2026-12-26T12:00:00Z', quem: 'claude', texto: 'Chegou depois.' }); await clicar(p, '#a-plano'); assert.match(await texto(p), /Chegou depois/); assert.doesNotMatch(await texto(p), /caiu/);
  }],
  ['ligação que o Claude fechou: pede para abrir de novo', {}, async p => { await p.evaluate(() => window.teste.derrubar('revoked')); await p.waitForTimeout(150); assert.match(await texto(p), /ligação com os seus dados caiu/); }],
  ['sem banco nesta tela: explica onde abrir', { sem: ['db'] }, async p => { assert.match(await texto(p), /Não deu para abrir os seus dados.*com a sua conta/); }],
  ['sem envio de imagem nesta tela: pede os números', { sem: ['assets'] }, async p => { await clicar(p, '#a-mais'); assert.match(await folha(p), /Aqui não dá para enviar imagem/); assert.equal(await p.locator('#r-arq').count(), 0); }],

  /* ---------- o Claude, em segundo plano ---------- */
  ['avaliar em segundo plano: lê a imagem, salva sozinho e avisa na faixa', { docs: { ...exemplo(), 'corridas/c-1224': { ...exemplo()['corridas/c-1224'], km: null, seg: null } } }, async (p, { banco, foto, sobra }) => {
    await clicar(p, '#a-corridas'); await clicar(p, '.chama [data-a=levar]'); assert.match(await folha(p), /^(Fechar )?Avaliação (Fechar )?Observações \(opcional\) Enviar para avaliação$/); await foto('claude-enviar');
    await p.fill('#i-fala', 'Pernas pesadas.'); await clicar(p, '#folha [data-a=enviar]'); assert.equal(await p.locator('#folha[open]').count(), 0, 'a tela fecha e a pessoa continua no app'); assert.match(await faixa(p), /O Claude está lendo Pode continuar usando o app/); assert.match(await texto(p), /O Claude está avaliando/); assert.equal(await p.locator('#tela [data-a=levar]').count(), 0); await foto('claude-lendo');
    for (const a of ['hoje', 'plano', 'evolucao', 'corridas']) { await clicar(p, `#a-${a}`); assert.match(await faixa(p), /está lendo/); assert.equal(await sobra(), 0); } assert.deepEqual((await conversas(banco)).map(d => [d.aberto, d.etapa, d.falas.length, d.aparelho]), [[true, 'lendo', 1, 'computador']]);
    await p.evaluate(r => window.teste.responder(r), { fala: 'Boa corrida, <b>parabéns</b>.', corridas: [{ id: 'c-1224', km: 4.1, tempo: '28:05', texto: 'Ritmo firme.', pontos: [{ ok: true, texto: 'Distância certa' }, { ok: false, texto: 'Começo rápido' }], plano: 'O plano segue igual.' }, { id: 'c-1217', texto: 'Intrusa' }], mudancas: [], resumo: '', revisao: 'Não pedi' }); await espera(p, 300);
    const [q] = await pedidos(p); assert.equal(q.imagens.length, 1); assert.match(q.texto, /Avaliar a corrida c-1224/); assert.match(q.texto, /Hoje é 2026-12-26 \(sábado\)/); assert.match(q.texto, /Responda à última fala da pessoa:\n\{"pessoa":"Pernas pesadas\."\}/);
    const k = (await banco())['corridas/c-1224']; assert.deepEqual([k.km, k.seg, k.avaliacao.texto, k.avaliacao.pontos.length, k.sentimento], [4.1, 1685, 'Ritmo firme.', 2, exemplo()['corridas/c-1224'].sentimento], 'a avaliação é salva sozinha'); assert.match(await faixa(p), /Corrida avaliada Boa corrida/); assert.match(await texto(p), /Falta avaliação \(0\)/); await foto('claude-pronto');
    await ver(p); const t = await folha(p); assert.match(t, /Você escreveu: Pernas pesadas\./); assert.match(t, /<b>parabéns<\/b>/, 'o texto do Claude não vira página'); assert.match(t, /4,1 km em 28:05, 6:51 por km\..*O Claude leu os números na imagem.*Corrigir os números/); assert.doesNotMatch(t, /Intrusa|Não pedi/); assert.equal(await sobra(), 0); await foto('claude-resposta');
    await clicar(p, '#folha .bts [data-a=fechar]'); await espera(p, 200); assert.equal(await faixa(p), '', 'lida, a conversa termina'); assert.deepEqual((await conversas(banco)).map(d => [d.aberto, d.decisao]), [[false, 'lida']]); await clicar(p, '#bAjustes'); await clicar(p, '#folha [data-a=conversas]'); assert.match(await folha(p), /Conversas com o Claude.*Você: Pernas pesadas\. Claude: Boa corrida/); await foto('claude-conversas');
  }],
  ['registrar e já enviar: da corrida salva direto para a avaliação', { docs: { ...exemplo(), 'corridas/c-1224': avaliada() } }, async (p, { banco }) => {
    await clicar(p, '#a-mais'); await p.fill('#r-km', '7'); await p.fill('#r-tempo', '5000'); await marcar(p, 'sent', 'bom'); await marcar(p, 'doeu', 'nao'); await enviar(p); await clicar(p, '#folha [data-a=enviar]'); assert.match(await faixa(p), /está lendo/);
    const id = Object.keys(await banco()).find(o => o.startsWith('corridas/c-') && !exemplo()[o]).slice(9); await p.evaluate(r => window.teste.responder(r), { fala: 'Muito bem.', corridas: [{ id, texto: 'Longa no ritmo.', pontos: [], plano: '' }] }); await espera(p, 300);
    assert.equal((await banco())['corridas/' + id].avaliacao.texto, 'Longa no ritmo.'); assert.match((await conversas(banco))[0].texto, /^Enviei para avaliação: Corrida de/); assert.doesNotMatch((await pedidos(p))[0].texto, /A conversa até aqui/); await clicar(p, '#a-hoje'); assert.match(await texto(p), /Longa no ritmo\./);
  }],
  ['imagem que o Claude não consegue ler: a corrida continua pendente', { docs: { ...exemplo(), 'corridas/c-1224': { ...exemplo()['corridas/c-1224'], km: null, seg: null } } }, async (p, { banco }) => {
    await clicar(p, '#a-corridas'); await clicar(p, '.chama [data-a=levar]'); await pedir(p, { fala: 'Não consegui ler.', corridas: [{ id: 'c-1224', km: null, tempo: null, texto: 'Sem números.', pontos: [], plano: '' }] }); assert.match(await faixa(p), /O Claude respondeu/); await ver(p); assert.match(await folha(p), /continua sem avaliação\. Abra a corrida, toque em Editar/); assert.equal((await banco())['corridas/c-1224'].avaliacao, null);
  }],
  ['imagem recusada: o app pede de novo sem ela', {}, async (p, { banco }) => {
    await p.evaluate(r => { const T = window.teste; T.resposta = { code: 'image_rejected' }; const f = setInterval(() => { if (T.pedidos.length) { T.resposta = r; clearInterval(f); } }, 5); }, { fala: 'Certo.', corridas: [nota1224] }); await clicar(p, '#a-corridas'); await clicar(p, '.chama [data-a=levar]'); await clicar(p, '#folha [data-a=enviar]'); await espera(p, 700);
    assert.deepEqual((await pedidos(p)).map(q => q.imagens.length), [1, 0]); assert.ok((await banco())['corridas/c-1224'].avaliacao);
  }],
  ['mudança de plano: a proposta espera o sim, e dá para desfazer', {}, async (p, { banco, foto, sobra }) => {
    await clicar(p, '#a-plano'); assert.match(await texto(p), /Quer mudar algo\?/); await clicar(p, '.chama [data-a=levar]'); assert.match(await folha(p), /Mudar o plano.*O que você quer mudar\?/); const antes = await banco();
    await pedir(p, { fala: 'Pode sim.', corridas: [nota1224], mudancas: [{ id: 's05-leve', dia: '2026-12-30', km: 5, ritmo: ['7:00', '7:40'], tirar: false }, { id: 's01-leve', dia: '2026-12-30', km: 40 }], resumo: 'A leve da semana 5 foi para quarta, com 5 km.' }, 'Posso correr na quarta?');
    assert.match(await faixa(p), /O Claude propõe uma mudança A leve da semana 5/); assert.ok((await banco())['corridas/c-1224'].avaliacao, 'a avaliação não espera'); assert.equal((await banco())['treinos/s05-leve'].km, 6, 'o plano espera'); await foto('claude-propoe');
    await ver(p); const t = await folha(p); assert.match(t, /Agora: ter, 29\/12, 6 km, 7:00 a 7:40 por km Fica: qua, 30\/12, 5 km, 7:00 a 7:40 por km/); assert.match(t, /Mais \d+ treinos encurtam para caber nos limites.*Dentro das regras de segurança/, 'com 1 km a menos, as semanas seguintes encolhem'); assert.equal((t.match(/Agora:/g) || []).length, 1, 'treino passado não muda'); assert.equal(await sobra(), 0); await foto('claude-mudanca');
    await clicar(p, '#folha .barra [data-a=fechar]'); assert.match(await faixa(p), /propõe uma mudança/, 'fechar não decide'); await ver(p); await clicar(p, '#folha [data-a=sim]'); await espera(p, 400); const b = await banco(), l = b['treinos/s05-leve']; assert.deepEqual([l.data, l.km, l.partes[0].km, l.id], ['2026-12-30', 5, 5, undefined]); assert.ok(Object.values(b).some(d => d.quem === 'claude' && /^A leve da semana 5 foi para quarta, com 5 km\. Mais \d+ treinos encurtam/.test(d.texto))); assert.match(await texto(p), /A leve da semana 5 foi para quarta/); assert.equal(await faixa(p), ''); assert.match(await texto(p, '#aviso'), /Pronto, o plano mudou\. Desfazer/);
    await clicar(p, '#bDesfazer'); await espera(p, 300); const c = await banco(), so = x => Object.fromEntries(Object.entries(x).filter(([o]) => /^(treinos|mudancas)\//.test(o))); assert.deepEqual(so(c), so(antes));
  }],
  ['proposta acima do limite: o app devolve ao Claude sozinho, até duas vezes', { docs: { ...exemplo(), 'recados/r1': { tipo: 'perdido', treinoId: 's04-forte', texto: 'Perdi o treino', data: '2026-12-24', em: '2026-12-24T20:00:00Z', aberto: true } } }, async (p, { banco, foto }) => {
    await clicar(p, '.chama [data-a=levar]'); await pedir(p, { fala: 'Vamos aumentar.', corridas: [nota1224], mudancas: [{ id: 's05-leve', dia: '2026-12-29', km: 25 }], resumo: 'Mais km.' }); await espera(p, 300);
    const q = await pedidos(p); assert.equal(q.length, 3); assert.doesNotMatch(q[0].texto, /passou dos limites/); assert.match(q[1].texto, /passou dos limites.*\n- Corrida longa: Semana 5: 25 km/); assert.match(await faixa(p), /Corrida avaliada/); await ver(p); assert.match(await folha(p), /O plano segue igual O Claude tentou, mas toda mudança passava dos limites de segurança.*Corrida longa.*25 km/); assert.equal(await p.locator('[data-a=sim]').count(), 0); await foto('claude-barrada');
    const b = await banco(); assert.equal(b['treinos/s05-leve'].km, 6); assert.ok(b['corridas/c-1224'].avaliacao); assert.equal(b['recados/r1'].aberto, false);
  }],
  ['pergunta do Claude: a resposta é dada no app, e a conversa continua', { docs: { ...exemplo(), 'corridas/c-1224': avaliada() } }, async (p, { banco, foto, sobra }) => {
    await clicar(p, '#a-plano'); await clicar(p, '.chama [data-a=levar]'); await pedir(p, { fala: 'Posso ajustar.', pergunta: { texto: 'Prefere quarta ou sexta?', opcoes: ['Quarta', 'Sexta'] } }, 'Terça não dá.'); assert.match(await faixa(p), /O Claude tem uma pergunta Prefere quarta ou sexta\?/); await foto('claude-pergunta-faixa');
    await ver(p); assert.match(await folha(p), /O Claude pergunta.*Você escreveu: Terça não dá\. Posso ajustar\. Prefere quarta ou sexta\? Quarta Sexta Ou escreva a sua resposta Responder Encerrar sem responder$/); assert.equal(await sobra(), 0); await foto('claude-pergunta'); await clicar(p, '#folha [data-a=enviar]'); assert.match(await folha(p), /Escreva a sua resposta\./);
    await resposta(p, { fala: 'Combinado.', mudancas: [{ id: 's05-leve', dia: '2026-12-30' }], resumo: 'Leve na quarta.' }); await clicar(p, '#folha [data-v=Quarta]'); await espera(p); const q = await pedidos(p); assert.match(q[1].texto, /\{"pessoa":"Terça não dá\."\}\n\{"você":"Posso ajustar\. Prefere quarta ou sexta\?"\}\n\{"pessoa":"Quarta"\}/); assert.equal((await conversas(banco)).length, 1, 'é a mesma conversa');
    /* em vez do sim, outra ideia */
    await ver(p); await p.locator('#folha details summary').click(); await pedir(p, { fala: 'Fica como estava.' }, 'Pensando bem, deixa.'); assert.match((await pedidos(p))[2].texto, /Proposta: Leve na quarta\./); await ver(p); assert.match(await folha(p), /Fica como estava\. Entendi/); await clicar(p, '#folha .bts [data-a=fechar]'); await espera(p, 200); assert.equal((await banco())['treinos/s05-leve'].data, '2026-12-29'); assert.equal(await faixa(p), '');
  }],
  ['não mudar: o plano fica como está e o aviso termina', { docs: { ...exemplo(), 'recados/r1': { tipo: 'nao-bem', texto: 'Cansaço', data: '2026-12-26', em: '2026-12-26T08:00:00Z', aberto: true }, 'dias/2026-12-26': { bem: false, motivo: 'cansaco', dor: null, nota: '', em: '2026-12-26T08:00:00Z' } } }, async (p, { banco }) => {
    await resposta(p, { fala: 'Descanse.', corridas: [nota1224], mudancas: [{ id: 's04-longo', tirar: true }], resumo: '' }); await clicar(p, '.peito [data-a=ajuste]'); await espera(p); assert.match(await texto(p), /Treino em espera\. O Claude já respondeu/); await ver(p); assert.match(await folha(p), /Sai do plano/); await clicar(p, '#folha [data-a=encerrar]'); await espera(p, 250);
    const b = await banco(); assert.ok(b['treinos/s04-longo']); assert.equal(b['recados/r1'].aberto, false); assert.ok(b['corridas/c-1224'].avaliacao); assert.equal(await faixa(p), ''); assert.match(await texto(p, '#aviso'), /segue como estava/);
  }],
  ['o plano mudou depois da proposta: o app não aplica, e pede outra', { docs: { ...exemplo(), 'corridas/c-1224': avaliada() } }, async (p, { banco }) => {
    await clicar(p, '#a-plano'); await clicar(p, '.chama [data-a=levar]'); await pedir(p, { fala: 'Pode.', mudancas: [{ id: 's05-leve', dia: '2026-12-30' }], resumo: 'Leve na quarta.' }, 'Quarta?'); await conversa(p, 'treinos/s05-leve', { ...exemplo()['treinos/s05-leve'], km: 4 }); await ver(p);
    assert.match(await folha(p), /O plano mudou depois desta proposta.*Pedir outra proposta/); assert.equal(await p.locator('[data-a=sim]').count(), 0); await resposta(p, { fala: 'Agora sim.', mudancas: [{ id: 's05-leve', dia: '2026-12-30' }], resumo: 'Leve na quarta.' }); await clicar(p, '#folha [data-a=outraIA]'); await espera(p); assert.equal((await pedidos(p)).length, 2); await ver(p); await clicar(p, '#folha [data-a=sim]'); await espera(p, 400); const t = (await banco())['treinos/s05-leve']; assert.deepEqual([t.data, t.km], ['2026-12-30', 4]);
  }],
  ['fechar o app no meio: o pedido continua quando ele abre de novo', { docs: { ...exemplo(), 'corridas/c-1224': avaliada() } }, async (p, { banco }) => {
    await clicar(p, '#a-plano'); await clicar(p, '.chama [data-a=levar]'); await p.fill('#i-fala', 'Quarta?'); await clicar(p, '#folha [data-a=enviar]'); assert.match(await faixa(p), /está lendo/); await p.reload(); await p.evaluate(r => { window.teste.resposta = r; }, { fala: 'Pode.', mudancas: [{ id: 's05-leve', dia: '2026-12-30' }], resumo: 'Leve na quarta.' }); await espera(p, 900);
    assert.match(await faixa(p), /propõe uma mudança Leve na quarta/); await ver(p); await clicar(p, '#folha [data-a=sim]'); await espera(p, 400); assert.equal((await banco())['treinos/s05-leve'].data, '2026-12-30');
  }],
  ['o app sai da tela e a ligação cai: tenta mais uma vez na volta', { docs: { ...exemplo(), 'corridas/c-1224': avaliada() } }, async p => {
    const visivel = v => p.evaluate(x => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => !x }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await clicar(p, '#a-plano'); await clicar(p, '.chama [data-a=levar]'); await p.fill('#i-fala', 'Oi'); await clicar(p, '#folha [data-a=enviar]'); await visivel(false); await p.evaluate(() => window.teste.responder({ code: 'upstream_error' })); await espera(p, 200); assert.match(await faixa(p), /está lendo/); assert.equal((await pedidos(p)).length, 1, 'fora da tela não insiste');
    await visivel(true); await espera(p, 200); assert.equal((await pedidos(p)).length, 2); await p.evaluate(() => window.teste.responder({ code: 'upstream_error' })); await espera(p, 200); assert.match(await faixa(p), /O Claude não respondeu Toque para ver/); assert.equal((await pedidos(p)).length, 2, 'e só uma vez');
  }],
  ['revisão da semana que fechou', { data: '2026-12-28T08:00:00' }, async (p, { banco }) => {
    await clicar(p, '.chama [data-a=levar]'); await pedir(p, { fala: 'Semana boa.', corridas: [], mudancas: [], revisao: 'Três treinos, sem dor.' }); assert.equal((await banco())['semanas/4'].revisao, 'Três treinos, sem dor.'); await ver(p); assert.match(await folha(p), /Revisão da semana 4 Três treinos/);
  }],
  ['parar, falhar e negar: o pedido fica guardado e o app volta ao normal', { docs: { ...exemplo(), 'corridas/c-1224': avaliada() } }, async (p, { banco, foto }) => {
    const denovo = async r => { await resposta(p, r); await ver(p); await clicar(p, '#folha [data-a=tentarIA]'); await espera(p); };
    await clicar(p, '#a-plano'); await clicar(p, '.chama [data-a=levar]'); await clicar(p, '#folha [data-a=enviar]'); assert.match(await folha(p), /Escreva o que você quer mudar/); await p.fill('#i-fala', 'Oi'); await clicar(p, '#folha [data-a=enviar]'); await ver(p); assert.match(await folha(p), /O Claude está lendo.*Continuar no app Parar$/); await foto('claude-esperar'); await clicar(p, '[data-a=pararIA]'); await espera(p, 200); assert.equal(await faixa(p), '');
    await clicar(p, '.chama [data-a=levar]'); assert.equal(await p.inputValue('#i-fala'), 'Oi', 'o texto volta'); await pedir(p, { code: 'rate_limited' }); assert.match(await faixa(p), /O Claude não respondeu/); await ver(p); assert.match(await folha(p), /chegou ao limite de uso.*Tentar de novo Desistir$/); await foto('claude-erro'); await clicar(p, '#folha .barra [data-a=fechar]');
    await denovo({ code: 'invalid_json' }); await denovo({ fala: 7, mudancas: 'x', corridas: {} }); assert.match((await pedidos(p)).pop().texto, /fora do formato/); assert.match(await faixa(p), /não respondeu/, 'resposta fora do formato'); await denovo({ code: 'internal' }); await ver(p); assert.match(await folha(p), /Pode ter sido a internet\. O pedido está guardado/); await clicar(p, '#folha .barra [data-a=fechar]');
    await denovo({ fala: 'Agora sim.' }); assert.match(await faixa(p), /O Claude respondeu Agora sim\./); await ver(p); await p.locator('#folha details summary').click(); await pedir(p, { code: 'not_granted' }, 'E na sexta?'); await ver(p); assert.match(await folha(p), /sem permissão/); await clicar(p, '#folha [data-a=pararIA]'); await espera(p, 200); assert.equal(await faixa(p), ''); assert.deepEqual((await conversas(banco)).map(d => d.aberto), [false, false]);
  }],
  ['sem o Claude neste aparelho: o pedido fica guardado', { sem: ['sample', 'downloads'], docs: { ...exemplo(), 'corridas/c-1224': avaliada() } }, async (p, { banco, foto }) => {
    await clicar(p, '#a-plano'); await clicar(p, '.chama [data-a=levar]'); await p.fill('#i-fala', 'Quarta?'); await clicar(p, '#folha [data-a=enviar]'); await espera(p, 300); assert.match(await faixa(p), /Pedido guardado/); await ver(p); assert.match(await folha(p), /Neste aparelho o Claude não responde dentro do app/); await foto('claude-guardado'); assert.deepEqual((await conversas(banco)).map(d => [d.aberto, d.erro]), [[true, 'sem_ia']]);
    /* a resposta gravada por fora aparece aqui */
    const [{ onde, ...d }] = await conversas(banco); await clicar(p, '#folha .barra [data-a=fechar]'); await conversa(p, onde, { ...d, etapa: 'pronto', erro: '', resposta: { em: '2026-12-26T13:00:00Z', nota: 'm-x', fala: 'Pode.', pergunta: null, corridas: [], faltou: [], mudancas: [], resumo: '', revisao: null, avisos: [], minhas: false } }); assert.match(await faixa(p), /O Claude respondeu Pode\./); await clicar(p, '#bAjustes'); assert.doesNotMatch(await folha(p), /Baixar uma cópia/);
  }],
  ['sem rede ao enviar: avisa e devolve o texto', { docs: { ...exemplo(), 'corridas/c-1224': avaliada() } }, async (p, a) => {
    await clicar(p, '#a-plano'); await clicar(p, '.chama [data-a=levar]'); await p.fill('#i-fala', 'Quarta?'); await a.ctx.setOffline(true); await clicar(p, '#folha [data-a=enviar]'); await espera(p, 300); assert.match(await texto(p, '#aviso'), /Não deu para salvar/); assert.equal(await faixa(p), ''); await a.ctx.setOffline(false); await clicar(p, '.chama [data-a=levar]'); assert.equal(await p.inputValue('#i-fala'), 'Quarta?'); assert.equal((await pedidos(p)).length, 0);
  }],
  ['internet cai no meio de salvar: continuar termina o que faltou', {}, async (p, { banco }) => {
    const cairApos = n => p.evaluate(x => { const T = window.teste, antes = T.avisar; let i = 0; T.avisar = () => { antes(); if (++i === x) { T.erro = 'internal'; T.avisar = antes; } }; }, n), volta = () => p.evaluate(() => { window.teste.erro = null; });
    await clicar(p, '#a-plano'); await clicar(p, '.chama [data-a=levar]'); await cairApos(2); await pedir(p, { fala: 'Pode.', corridas: [nota1224], mudancas: [{ id: 's05-leve', dia: '2026-12-30', km: 5 }, { id: 's05-forte', dia: '2026-12-31', km: 5.5 }], resumo: 'Foi para quarta.' }, 'Quarta?'); assert.match(await faixa(p), /Faltou salvar uma parte/); assert.equal((await banco())['corridas/c-1224'].avaliacao, null);
    await volta(); await ver(p); await clicar(p, '#folha [data-a=tentarIA]'); await espera(p); assert.equal((await pedidos(p)).length, 1, 'não pergunta de novo'); assert.ok((await banco())['corridas/c-1224'].avaliacao); assert.match(await faixa(p), /propõe uma mudança/);
    await cairApos(2); await ver(p); await clicar(p, '#folha [data-a=sim]'); await espera(p); let b = await banco(); assert.equal([b['treinos/s05-leve'].km === 5, b['treinos/s05-forte'].km === 5.5].filter(Boolean).length, 1, 'parou no meio'); assert.match(await faixa(p), /Faltou salvar uma parte/); await volta(); await ver(p); await clicar(p, '#folha [data-a=tentarIA]'); await espera(p); b = await banco(); assert.deepEqual([b['treinos/s05-leve'].km, b['treinos/s05-forte'].km], [5, 5.5]); assert.equal(Object.values(b).filter(d => d.quem === 'claude' && d.texto.startsWith('Foi para quarta.')).length, 1); assert.equal(await faixa(p), '');
  }],

  /* ---------- cópia ---------- */
  ['baixar uma cópia: abre sozinha e tem tudo', {}, async (p, { ctx, foto }) => {
    await clicar(p, '#bAjustes'); await clicar(p, '[data-a=baixarCopia]'); await p.waitForTimeout(400); const [arq] = await p.evaluate(() => window.teste.arquivos); assert.equal(arq.filename, 'folego-2026-12-26.html');
    const q = await ctx.newPage(), pedidos = []; q.on('request', r => /^https?:/.test(r.url()) && pedidos.push(r.url())); await q.setContent(arq.texto); await q.waitForTimeout(200); const d = JSON.parse(await q.textContent('#dados')), x = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'exemplo/dados.json'), 'utf8'));
    assert.equal(d.treinos.length, Object.keys(x.treinos).length); assert.deepEqual(d.corridas.find(k => k.id === 'c-1217').avaliacao, x.corridas['c-1217'].avaliacao); assert.ok(await q.evaluate(() => document.querySelector('article img').naturalWidth > 100)); assert.deepEqual(pedidos, []); await q.close();
  }],
]);
