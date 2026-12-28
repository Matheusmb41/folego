/* O app dentro do Claude: o que a conversa grava aparece, o que a pessoa faz fica salvo, a pergunta feita aqui só muda o plano com o sim, e sem sinal nada se perde.
   node testes/app.js */
const assert = require('assert/strict'), fs = require('fs'), path = require('path');
const { rodar, exemplo, clicar, marcar, texto, folha, dados, FOTO } = require('./ver');
const FIGURINHA = path.join(__dirname, 'figurinhas', 'branca.png');
const conversa = (p, onde, d) => p.evaluate(([o, x]) => x ? window.teste.gravar(o, x) : window.teste.apagar(o), [onde, d]).then(() => p.waitForTimeout(80)); // o Claude grava pela conversa
const responder = (p, r) => p.evaluate(x => { window.teste.resposta = x; }, r), pedidos = p => p.evaluate(() => window.teste.pedidos);
const enviar = async p => { await clicar(p, '#r-form button[type=submit]'); await p.waitForTimeout(250); };
const perguntar = async (p, r, conta) => { await responder(p, r); if (conta) await p.fill('#i-conta', conta); await clicar(p, '[data-a=perguntar]'); await p.waitForTimeout(350); };
const plano = (extra = {}) => ({ status: 'ativo', pausa: null, prova: { nome: 'Meia maratona', km: 21.1, data: '2027-03-06', metaSeg: 7200 }, inicio: '2026-12-21', semanas: 11, diasLivres: [2, 4, 0], base: { semanaKm: 20, longaKm: 8 }, regras: { longaPct: 10, semanaPct: 10, leveCada: 4, descansoMin: 2 }, ...extra });
const treino = (data, km, extra = {}) => ({ data, tipo: 'leve', titulo: 'Corrida leve', km, partes: [{ nome: 'Corrida leve', km, ritmo: [360, 390], esforco: 2 }], objetivo: '', status: 'planejado', corridaId: null, ...extra });
const corrida = (data, extra = {}) => ({ data, treinoId: null, km: 8, seg: 2765, sentimento: 'bom', dor: null, nota: '', imagem: null, origem: 'imagem', avaliacao: null, criado: `${data}T10:00:00Z`, ...extra });

rodar([
  ['o caminho inteiro: plano, corrida com imagem, avaliação e mudanças', { docs: {} }, async (p, { banco, imagens, foto }) => {
    assert.match(await texto(p), /Seu plano começa numa conversa/);
    await conversa(p, 'corridas/antiga', corrida('2026-12-25')); await clicar(p, '#a-corridas'); assert.match(await texto(p), /8 km em 1 corrida/); // antes do plano, as corridas já aparecem
    await clicar(p, '#c-antiga'); await clicar(p, '#folha [data-a=levar]'); assert.match(await texto(p, '#msg'), /Quero criar o plano.*Pendente: - Corrida de sex, 25\/12.*8 km: falta avaliação/); await clicar(p, '#folha [data-a=fechar]'); await conversa(p, 'corridas/antiga');

    /* o plano gravado pela conversa aparece sozinho */
    await conversa(p, 'app/config', plano()); await conversa(p, 'treinos/hoje', treino('2026-12-26', 8, { titulo: 'Corrida longa', tipo: 'longo' })); await conversa(p, 'treinos/depois', treino('2026-12-31', 5)); await conversa(p, 'mudancas/m1', { em: '2026-12-26T09:00:00Z', quem: 'claude', texto: 'Plano criado.' });
    await clicar(p, '#a-hoje'); assert.match(await texto(p), /Corrida longa/); assert.match(await texto(p), /Semana 1 de 11/); await clicar(p, '#a-plano'); assert.match(await texto(p), /70 dias para a prova.*Plano criado\./); await clicar(p, '#a-hoje');

    await clicar(p, '[data-a=estouBem]'); assert.equal((await banco())['dias/2026-12-26'].bem, true); assert.match(await texto(p), /Bom treino!/);
    await clicar(p, '.peito [data-a=registrar]'); await p.setInputFiles('#r-arq', FIGURINHA); await p.waitForSelector('.foto img'); await marcar(p, 'sent', 'bom'); await marcar(p, 'doeu', 'nao'); await foto('app-registrar'); await enviar(p);
    assert.match(await folha(p), /Corrida salva.*já estão no banco de dados/); await clicar(p, '#folha [data-a=levar]'); assert.match(await texto(p, '#msg'), /^Oi, Claude\. Veja os dados do meu app.*Pendente: - Corrida de .*Corrida longa: falta avaliação \(tem imagem\)/); await clicar(p, '#folha [data-a=fechar]');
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
  ['rotina, pausa e volta viram aviso para o Claude', {}, async (p, { banco, foto }) => {
    const avisos = async () => Object.entries(await banco()).filter(([o, d]) => o.startsWith('recados/') && d.aberto).map(([, d]) => d.tipo);
    await clicar(p, '#bAjustes'); assert.match(await folha(p), /qualquer aparelho com a sua conta do Claude/); assert.doesNotMatch(await folha(p), /Sair|senha|e-mail/i); await p.locator('#folha label:has(input[value="0"])').click(); await clicar(p, '#bLivres'); assert.deepEqual((await banco())['app/config'].diasLivres, [2, 4, 6, 0]); assert.deepEqual(await avisos(), ['rotina']);
    await clicar(p, '#bAjustes'); await clicar(p, '#folha [data-a=abrirPausa]'); await clicar(p, '#folha [data-v=ferias]'); assert.match(await texto(p), /Plano parado/); assert.deepEqual((await banco())['app/config'].pausa, { motivo: 'ferias', desde: '2026-12-26', onde: '' }); await foto('app-pausa');
    await clicar(p, '[data-a=despausar]'); let b = await banco(); assert.deepEqual([b['app/config'].status, b['app/config'].pausa], ['ativo', null]); assert.deepEqual(await avisos(), ['rotina']);
    /* parar por dor e depois por férias: o lugar da dor não sobra na pausa nova */
    await clicar(p, '[data-a=naoBem]'); await marcar(p, 'motivo', 'dor'); await p.fill('#m-onde', 'Joelho'); await marcar(p, 'forca', 'forte'); await clicar(p, '#m-form button[type=submit]'); await clicar(p, '#folha .bts [data-a=fechar]'); assert.equal((await banco())['app/config'].pausa.onde, 'Joelho');
    await clicar(p, '[data-a=voltar]'); assert.equal((await banco())['app/config'].status, 'voltando');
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

  /* ---------- perguntar ao Claude aqui ---------- */
  ['sem o Claude nesta tela, como no iPhone: só a mensagem', { sem: ['sample', 'downloads'] }, async p => {
    await clicar(p, '#a-corridas'); await clicar(p, '.chama [data-a=levar]'); assert.doesNotMatch(await folha(p), /Observações/); assert.match(await folha(p), /Copiar mensagem/); await clicar(p, '#folha [data-a=fechar]');
    await clicar(p, '#a-plano'); assert.doesNotMatch(await texto(p), /Pedir ao Claude/); await clicar(p, '#bAjustes'); assert.doesNotMatch(await folha(p), /Baixar uma cópia/);
  }],
  ['avaliar aqui: lê a imagem, mostra e só salva com o sim', { docs: { ...exemplo(), 'corridas/c-1224': { ...exemplo()['corridas/c-1224'], km: null, seg: null } } }, async (p, { banco, foto, sobra }) => {
    await clicar(p, '#a-corridas'); await clicar(p, '.chama [data-a=levar]'); assert.match(await folha(p), /^(Fechar )?Avaliação .*Observações \(opcional\).*Ou pela conversa/); assert.doesNotMatch(await folha(p), /limite de uso/); await foto('ia-perguntar');
    await perguntar(p, { fala: 'Boa corrida, <b>parabéns</b>.', corridas: [{ id: 'c-1224', km: 4.1, tempo: '28:05', texto: 'Ritmo firme.', pontos: [{ ok: true, texto: 'Distância certa' }, { ok: false, texto: 'Começo rápido' }], plano: 'O plano segue igual.' }, { id: 'c-1217', texto: 'Intrusa' }], mudancas: [], resumo: '', revisao: 'Não pedi' });
    const [q] = await pedidos(p); assert.equal(q.imagens.length, 1); assert.match(q.texto, /Avaliar a corrida c-1224/); assert.match(q.texto, /Hoje é 2026-12-26 \(sábado\)/);
    const t = await folha(p); assert.match(t, /<b>parabéns<\/b>/, 'o texto do Claude não vira página'); assert.match(t, /4,1 km em 28:05, 6:51 por km\. O Claude leu na imagem/); assert.doesNotMatch(t, /Intrusa|Não pedi/); assert.equal(await sobra(), 0); await foto('ia-resposta');
    assert.equal((await banco())['corridas/c-1224'].avaliacao, null); await clicar(p, '[data-a=salvarSemPlano]'); await p.waitForTimeout(200);
    const k = (await banco())['corridas/c-1224']; assert.deepEqual([k.km, k.seg, k.avaliacao.texto, k.avaliacao.pontos.length, k.sentimento], [4.1, 1685, 'Ritmo firme.', 2, exemplo()['corridas/c-1224'].sentimento]); assert.equal(await p.locator('#folha[open]').count(), 0); assert.match(await texto(p), /Falta avaliação \(0\)/);
  }],
  ['imagem que o Claude não consegue ler: a corrida continua pendente', { docs: { ...exemplo(), 'corridas/c-1224': { ...exemplo()['corridas/c-1224'], km: null, seg: null } } }, async (p, { banco }) => {
    await clicar(p, '#a-corridas'); await clicar(p, '.chama [data-a=levar]'); await perguntar(p, { fala: 'Não consegui ler.', corridas: [{ id: 'c-1224', km: null, tempo: null, texto: 'Sem números.', pontos: [], plano: '' }] }); assert.match(await folha(p), /continua sem avaliação\. Abra a corrida, toque em Editar/); assert.equal((await banco())['corridas/c-1224'].avaliacao, null);
  }],
  ['mudança de plano aqui: dentro do limite, com o sim', {}, async (p, { banco, foto }) => {
    await clicar(p, '#a-plano'); assert.match(await texto(p), /Quer mudar algo\?/); await clicar(p, '.chama [data-a=levar]');
    await perguntar(p, { fala: 'Pode sim.', corridas: [], mudancas: [{ id: 's05-leve', dia: '2026-12-30', km: 5, ritmo: ['7:00', '7:40'], tirar: false }, { id: 's01-leve', dia: '2026-12-30', km: 40 }, { id: 's09-longo', dia: '2026-12-30', km: 2 }], resumo: 'A leve da semana 5 foi para quarta, com 5 km.' }, 'Posso correr na quarta?');
    assert.match((await pedidos(p))[0].texto, /A pessoa acrescentou agora: "Posso correr na quarta\?"/); const t = await folha(p); assert.match(t, /Agora: ter, 29\/12, 6 km, 7:00 a 7:40 por km Fica: qua, 30\/12, 5 km, 7:00 a 7:40 por km/); assert.match(t, /Dentro das regras de segurança/); assert.equal((t.match(/Agora:/g) || []).length, 1, 'treino passado ou distante não muda'); await foto('ia-mudanca');
    await clicar(p, '[data-a=salvarComPlano]'); await p.waitForTimeout(250); const b = await banco(); assert.deepEqual([b['treinos/s05-leve'].data, b['treinos/s05-leve'].km, b['treinos/s05-leve'].partes[0].km, b['treinos/s05-leve'].id], ['2026-12-30', 5, 5, undefined]); assert.ok(Object.values(b).some(d => d.quem === 'claude' && d.texto === 'A leve da semana 5 foi para quarta, com 5 km.')); assert.match(await texto(p), /A leve da semana 5 foi para quarta/);
  }],
  ['mudança acima do limite: o app não deixa e pede outra', { docs: { ...exemplo(), 'recados/r1': { tipo: 'perdido', treinoId: 's04-forte', texto: 'Perdi o treino', data: '2026-12-24', em: '2026-12-24T20:00:00Z', aberto: true } } }, async (p, { banco, foto }) => {
    await clicar(p, '.chama [data-a=levar]'); await perguntar(p, { fala: 'Vamos aumentar.', corridas: [{ id: 'c-1224', texto: 'Boa.', pontos: [], plano: '' }], mudancas: [{ id: 's05-leve', dia: '2026-12-29', km: 25 }], resumo: 'Mais km.' });
    assert.match(await folha(p), /fora do limite/); assert.equal(await p.locator('[data-a=salvarComPlano]').count(), 0); await foto('ia-barrada');
    await responder(p, { fala: 'Então fica assim.', corridas: [{ id: 'c-1224', texto: 'Boa.', pontos: [], plano: '' }], mudancas: [] }); await clicar(p, '[data-a=outraIA]'); await p.waitForTimeout(350); assert.match((await pedidos(p))[1].texto, /passou dos limites.*\n- Corrida longa: 25 km/); assert.doesNotMatch(await folha(p), /fora do limite/);
    await clicar(p, '[data-a=salvarSemPlano]'); await p.waitForTimeout(250); const b = await banco(); assert.equal(b['treinos/s05-leve'].km, 6); assert.equal(b['recados/r1'].aberto, false); assert.ok(b['corridas/c-1224'].avaliacao);
  }],
  ['recusar a mudança mantém o aviso aberto', { docs: { ...exemplo(), 'recados/r1': { tipo: 'nao-bem', texto: 'Cansaço', data: '2026-12-26', em: '2026-12-26T08:00:00Z', aberto: true } } }, async (p, { banco }) => {
    await clicar(p, '.chama [data-a=levar]'); await perguntar(p, { fala: 'Descanse.', corridas: [{ id: 'c-1224', texto: 'Boa.', pontos: [], plano: '' }], mudancas: [{ id: 's04-longo', tirar: true }], resumo: '' }); assert.match(await folha(p), /Sai do plano/); await clicar(p, '[data-a=salvarSemPlano]'); await p.waitForTimeout(250);
    const b = await banco(); assert.ok(b['treinos/s04-longo']); assert.equal(b['recados/r1'].aberto, true); assert.ok(b['corridas/c-1224'].avaliacao);
  }],
  ['rotina nova fica para a conversa', { docs: { ...exemplo(), 'recados/r1': { tipo: 'rotina', texto: 'Minha rotina mudou', data: '2026-12-26', em: '2026-12-26T08:00:00Z', aberto: true } } }, async p => {
    await clicar(p, '.chama [data-a=levar]'); assert.match(await folha(p), /fica para a conversa/); await perguntar(p, { fala: 'Certo.' }); assert.doesNotMatch((await pedidos(p))[0].texto, /rotina mudou/);
  }],
  ['revisão da semana que fechou, feita aqui', { data: '2026-12-28T08:00:00' }, async (p, { banco }) => {
    await clicar(p, '.chama [data-a=levar]'); await perguntar(p, { fala: 'Semana boa.', corridas: [], mudancas: [], revisao: 'Três treinos, sem dor.' }); assert.match(await folha(p), /Revisão da semana 4 Três treinos/); await clicar(p, '[data-a=salvarSemPlano]'); await p.waitForTimeout(250); assert.equal((await banco())['semanas/4'].revisao, 'Três treinos, sem dor.');
  }],
  ['parar, falhar e negar: o app volta ao normal', {}, async p => {
    await clicar(p, '#a-plano'); await clicar(p, '.chama [data-a=levar]'); await p.fill('#i-conta', 'Oi'); await clicar(p, '[data-a=perguntar]'); assert.match(await folha(p), /O Claude está lendo/); await clicar(p, '[data-a=pararIA]'); assert.equal(await p.inputValue('#i-conta'), 'Oi'); assert.equal(await p.locator('.erro').count() ? await texto(p, '#folha .erro') : '', '');
    await perguntar(p, { code: 'rate_limited' }); assert.match(await folha(p), /chegou ao limite de uso/); await perguntar(p, { code: 'invalid_json' }); assert.match(await folha(p), /O Claude não respondeu\. Tente de novo/); await perguntar(p, { fala: 7, mudancas: 'x', corridas: {} }); assert.match(await folha(p), /O Claude não respondeu\. Tente de novo/, 'resposta fora do formato'); assert.equal(await p.locator('[data-a=salvarSemPlano]').count(), 0);
    await perguntar(p, { fala: 'Agora sim.' }); assert.match((await pedidos(p)).pop().texto, /fora do formato/); assert.match(await folha(p), /Agora sim\./); await clicar(p, '#folha [data-a=voltarFolha]');
    await perguntar(p, { code: 'not_granted' }); assert.doesNotMatch(await folha(p), /Observações/); assert.match(await folha(p), /Copiar mensagem/);
  }],
  ['internet cai no meio de salvar: tentar de novo termina o que faltou', {}, async (p, { banco }) => {
    await clicar(p, '#a-plano'); await clicar(p, '.chama [data-a=levar]'); await perguntar(p, { fala: 'Pode.', corridas: [{ id: 'c-1224', texto: 'Boa.', pontos: [], plano: '' }], mudancas: [{ id: 's05-leve', dia: '2026-12-30', km: 5 }], resumo: 'Foi para quarta.' }, 'Quarta?');
    await p.evaluate(() => { const db = loja; const antes = window.teste.avisar; window.teste.avisar = () => { antes(); window.teste.erro = 'resource_exhausted'; window.teste.avisar = antes; }; }); await clicar(p, '[data-a=salvarComPlano]'); await p.waitForTimeout(300); assert.match(await folha(p), /continua de onde parou/); let b = await banco(); assert.equal(b['treinos/s05-leve'].km, 5); assert.equal(b['corridas/c-1224'].avaliacao, null);
    await p.evaluate(() => { window.teste.erro = null; }); await clicar(p, '[data-a=salvarComPlano]'); await p.waitForTimeout(300); b = await banco(); assert.ok(b['corridas/c-1224'].avaliacao); assert.equal(Object.values(b).filter(d => d.texto === 'Foi para quarta.').length, 1);
  }],

  /* ---------- cópia ---------- */
  ['baixar uma cópia: abre sozinha e tem tudo', {}, async (p, { ctx, foto }) => {
    await clicar(p, '#bAjustes'); await clicar(p, '[data-a=baixarCopia]'); await p.waitForTimeout(400); const [arq] = await p.evaluate(() => window.teste.arquivos); assert.equal(arq.filename, 'folego-2026-12-26.html');
    const q = await ctx.newPage(), pedidos = []; q.on('request', r => /^https?:/.test(r.url()) && pedidos.push(r.url())); await q.setContent(arq.texto); await q.waitForTimeout(200); const d = JSON.parse(await q.textContent('#dados')), x = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'exemplo/dados.json'), 'utf8'));
    assert.equal(d.treinos.length, Object.keys(x.treinos).length); assert.deepEqual(d.corridas.find(k => k.id === 'c-1217').avaliacao, x.corridas['c-1217'].avaliacao); assert.ok(await q.evaluate(() => document.querySelector('article img').naturalWidth > 100)); assert.deepEqual(pedidos, []); await q.close();
  }],
]);
