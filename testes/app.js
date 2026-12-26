/* O caminho inteiro na cópia local do banco: criar a senha, receber o plano, registrar com imagem, ser avaliada, mudar o plano, ficar sem sinal e sair.
   npx supabase start && node testes/app.js */
const assert = require('assert/strict'), path = require('path');
const { abrir, fim } = require('./ver'), { API, sql, codigoDe, zerar } = require('./local');
const dia = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv'); }; // AAAA-MM-DD no dia local
const segunda = () => { const d = new Date(); return dia(-((d.getDay() + 6) % 7)); };
const json = q => JSON.parse(sql(q) || 'null');
const EU = 'eu@teste.local', FIGURINHA = path.join(__dirname, 'figurinhas', 'branca.png');
let a, p, guarda;
const toque = async (alvo, onde = p) => { await onde.locator(alvo).first().click(); await onde.waitForTimeout(150); };
const texto = (alvo = '#tela') => p.locator(alvo).innerText().then(t => t.replace(/\s+/g, ' '));
const voltar = async () => { await p.evaluate(() => dispatchEvent(new Event('focus'))); await p.waitForTimeout(700); }; // o app relê quando volta para a frente
const passos = {
  async 'sem login, só a tela de entrada'() {
    a = await abrir({ banco: true }); p = a.p;
    assert.match(await texto(), /Entre para ver seus treinos/); assert.equal(await p.locator('#abas').isVisible(), false);
    await p.fill('#s-email', EU); await p.fill('#s-senha', 'qualquer-uma'); await toque('#s-form button'); await p.waitForTimeout(500);
    assert.equal(await texto('#s-erro'), 'E-mail ou senha não conferem.'); await a.foto('app-entrar-erro');
    a.erros.splice(0); // o navegador anota a recusa do servidor
  },
  async 'o link cria a senha e já entra'() {
    const codigo = codigoDe(sql(`select interno.link('acesso')`));
    await p.goto(`${a.endereco}#codigo=${codigo}`); await p.waitForTimeout(1200); // o app recarrega sozinho
    assert.match(await texto(), /Crie a sua senha/); await a.foto('app-criar');
    await p.fill('#s-email', EU); await p.fill('#s-senha', 'senha-comprida'); await toque('#s-form button'); await p.waitForTimeout(1500);
    assert.match(await texto(), /Seu plano começa numa conversa/); assert.equal(new URL(p.url()).hash, ''); assert.equal(await p.locator('#abas').isVisible(), true);
    await toque('#a-corridas'); assert.match(await texto(), /Seu plano começa/); await toque('#a-mais'); assert.match(await texto('#folha'), /Corrida extra, fora do plano/); await toque('#folha [data-a=fechar]');
  },
  async 'antes do plano, as corridas já aparecem'() {
    sql(`insert into corridas (id, data, km, seg, sentimento, origem) values ('antiga', '${dia(-1)}', 8, 2581, 'bom', 'imagem')`); await voltar(); await toque('#a-hoje'); assert.match(await texto(), /Seu plano começa/);
    await toque('#a-corridas'); assert.match(await texto(), /8 km em 1 corrida/); await toque('#c-antiga'); assert.match(await texto('#folha'), /43:01/); await toque('#folha [data-a=levar]'); assert.match(await texto('#msg'), /Quero criar o plano.*Pendente: - Corrida de .*8 km: falta avaliação/); await toque('#folha [data-a=fechar]');
    await toque('#c-antiga'); await toque('#folha [data-a=editarCorrida]'); await p.fill('#r-nota', 'Plano ainda não existia'); await toque('#folha button[type=submit]'); await p.waitForTimeout(500); assert.equal(sql('select nota from corridas'), 'Plano ainda não existia');
    await toque('#folha [data-a=fechar]').catch(() => {}); await toque('#a-evolucao'); assert.match(await texto(), /Seu plano começa/); await toque('#bAjustes'); assert.match(await texto('#folha'), /1 corrida/); await toque('#folha [data-a=fechar]'); assert.deepEqual(a.erros, []);
    sql('delete from corridas'); await toque('#a-hoje');
  },
  async 'o plano que o Claude grava aparece ao voltar para o app'() {
    sql(`insert into config (prova, inicio, semanas, dias_livres, base, conversa) values ('{"nome": "Meia maratona", "km": 21.1, "data": "${dia(70)}", "metaSeg": 7200}', '${segunda()}', 11, '{2,4,0}', '{"semanaKm": 20, "longaKm": 8}', 'https://claude.ai/code/project/x');
      insert into treinos (id, data, tipo, titulo, km, partes, objetivo) values
        ('hoje', '${dia(0)}', 'longo', 'Corrida longa', 8, '[{"nome": "Corrida contínua", "km": 8, "ritmo": [360, 390], "esforco": 2}]', 'Sem pressa.'),
        ('depois', '${dia(7)}', 'leve', 'Corrida leve', 5, '[{"nome": "Corrida leve", "km": 5, "ritmo": [360, 390], "esforco": 2}]', '');
      insert into mudancas (texto) values ('Plano criado.')`);
    await voltar(); await toque('#a-hoje'); assert.match(await texto(), /Corrida longa/); assert.match(await texto(), /Semana 1 de 11/);
    await toque('#a-plano'); assert.match(await texto(), /70 dias para a prova/); assert.match(await texto(), /Plano criado\./); await toque('#a-hoje');
  },
  async 'estou bem: grava o dia'() { await toque('[data-a=estouBem]'); await p.waitForTimeout(300); assert.deepEqual(json('select to_jsonb(d) from dias d').bem, true); assert.match(await texto(), /Bom treino!/); },
  async 'registrar com a imagem do Strava'() {
    await toque('.peito [data-a=registrar]'); await p.setInputFiles('#r-arq', FIGURINHA); await p.waitForSelector('.foto img'); await p.waitForTimeout(300);
    assert.ok(await p.evaluate(() => document.querySelector('.foto img').naturalWidth > 100)); await a.foto('app-registrar');
    await toque('#folha label:has(input[value=bom])'); await toque('#folha label:has(input[value=nao])'); await toque('#folha button[type=submit]'); await p.waitForTimeout(700);
    assert.match(await texto('#folha'), /Corrida salva/); assert.match(await texto('#folha'), /já estão no banco de dados/);
    const k = json('select to_jsonb(c) from corridas c'); assert.equal(k.treino_id, 'hoje'); assert.equal(k.sentimento, 'bom'); assert.equal(k.km, null); assert.equal(k.origem, 'imagem');
    assert.equal(sql(`select status from treinos where id = 'hoje'`), 'feito'); assert.equal(sql(`select count(*) from storage.objects where bucket_id = 'imagens' and name = '${k.imagem}'`), '1');
    await toque('#folha [data-a=levar]'); assert.match(await texto('#msg'), /Pendente: - Corrida de .*Corrida longa: falta avaliação \(tem imagem\)/); await toque('#folha [data-a=fechar]');
  },
  async 'o Claude abre a imagem, avalia, e a avaliação aparece'() {
    const link = sql(`select interno.link('imagem', imagem) from corridas`), r = await fetch(`${API}/functions/v1/codigo?codigo=${codigoDe(link)}`); assert.equal(r.headers.get('content-type'), 'image/jpeg');
    require('fs').writeFileSync(`${require('./ver').fotos}/app-vista-pelo-claude.jpg`, Buffer.from(await r.arrayBuffer()));
    sql(`update corridas set km = 8, seg = 2581, avaliacao = '{"em": "${dia(0)}", "texto": "Longa no ritmo pedido.", "pontos": [{"ok": true, "texto": "Distância certa"}], "plano": "O plano segue igual."}'`);
    await voltar(); assert.match(await texto(), /Longa no ritmo pedido/); assert.match(await texto(), /43:01/);
    await p.reload(); await p.waitForTimeout(900); await toque('#a-corridas'); await p.waitForTimeout(500);
    assert.ok(await p.evaluate(() => document.querySelector('.fotinha')?.naturalWidth > 100), 'a miniatura abre com link assinado'); await toque('.linha[data-a=corrida]'); await a.foto('app-corrida'); await toque('#folha [data-a=fechar]');
  },
  async 'mudar de dia, editar, tirar e desfazer'() {
    await toque('#a-plano'); await toque('#sProx'); await toque('#t-depois'); await toque('#folha [data-a=mover]'); await toque('#folha [data-a=moverPara]'); await p.waitForTimeout(500);
    const d = sql(`select data from treinos where id = 'depois'`); assert.notEqual(d, dia(7)); assert.equal(sql(`select count(*) from mudancas where quem = 'voce'`), '1'); await a.foto('app-aviso');
    await toque('#bDesfazer'); await p.waitForTimeout(500); assert.equal(sql(`select data from treinos where id = 'depois'`), dia(7)); assert.equal(sql(`select count(*) from mudancas where quem = 'voce'`), '0');
    await toque('#a-plano'); await toque('#sProx'); await toque('#t-depois'); await toque('#folha [data-a=editar]'); await p.fill('#e-km', '6,5'); await toque('#folha button[type=submit]'); await p.waitForTimeout(500); assert.equal(sql(`select km from treinos where id = 'depois'`), '6.50');
    await toque('#t-depois'); await toque('#folha [data-a=excluirTreino]'); await p.waitForTimeout(400); assert.equal(sql(`select count(*) from treinos where id = 'depois'`), '0');
    await toque('#bDesfazer'); await p.waitForTimeout(500); assert.equal(sql(`select km || titulo from treinos where id = 'depois'`), '6.50Corrida leve');
  },
  async 'rotina e pausa viram recado para o Claude'() {
    await toque('#bAjustes'); assert.match(await texto('#folha'), /Você entrou com eu@teste\.local/); await a.foto('app-ajustes');
    await toque('#folha label:has(input[value="6"])'); await toque('#bLivres'); await p.waitForTimeout(400); assert.equal(sql('select dias_livres from config'), '{2,4,6,0}'); assert.equal(sql(`select tipo from recados where aberto`), 'rotina');
    await toque('#bAjustes'); await toque('#folha [data-a=abrirPausa]'); await toque('#folha [data-v=ferias]'); await p.waitForTimeout(500); assert.match(await texto(), /Plano parado/); assert.equal(sql(`select status || (pausa ->> 'motivo') from config`), 'paradoferias');
    await toque('[data-a=despausar]'); await p.waitForTimeout(500); assert.equal(sql(`select status || coalesce(pausa ->> 'motivo', '-') from config`), 'ativo-'); assert.equal(sql(`select count(*) from recados where tipo = 'pausa'`), '0');
  },
  async 'sem sinal: abre a cópia, avisa e não perde o que foi digitado'() {
    await p.route(`${API}/**`, r => r.abort()); await p.reload(); await p.waitForTimeout(2500);
    assert.match(await texto(), /Sem contato com o banco de dados\. Esta é a cópia de hoje/); assert.match(await texto(), /Corrida longa/); await a.foto('app-sem-sinal');
    await toque('#a-mais'); await p.fill('#r-km', '5'); await p.fill('#r-tempo', '3000'); await toque('#folha label:has(input[value=facil])'); await toque('#folha label:has(input[value=nao])'); await toque('#folha button[type=submit]'); await p.waitForTimeout(2000);
    assert.match(await texto('#r-erro'), /O que você preencheu continua aqui/); assert.equal(sql('select count(*) from corridas'), '1');
    await p.unroute(`${API}/**`); await toque('#folha button[type=submit]'); await p.waitForTimeout(900); assert.match(await texto('#folha'), /Corrida salva/); assert.equal(sql('select count(*) from corridas'), '2'); await toque('#folha [data-a=fechar]');
    await voltar(); assert.doesNotMatch(await texto(), /Sem contato/); a.erros.splice(0);
  },
  async 'login vencido e sem sinal: ainda mostra a cópia'() {
    await p.route(`${API}/**`, r => r.abort()); await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('folego-login')); s.expires_at = Math.floor(Date.now() / 1000) - 60; localStorage.setItem('folego-login', JSON.stringify(s)); });
    await p.reload(); await p.waitForTimeout(5800); assert.match(await texto(), /Sem contato com o banco/); assert.match(await texto(), /Corrida longa/);
    await p.unroute(`${API}/**`); await voltar(); await p.waitForTimeout(600); assert.doesNotMatch(await texto(), /Sem contato/); assert.ok(await p.evaluate(() => JSON.parse(localStorage.getItem('folego-login')).expires_at > Date.now() / 1000), 'o login se renova sozinho'); a.erros.splice(0);
  },
  async 'sem rede nenhuma, o app ainda abre'() {
    const b = await abrir({ banco: true, sw: true, guarda: await a.ctx.storageState() }), q = b.p, ler = () => q.locator('#tela').innerText().then(t => t.replace(/\s+/g, ' '));
    try {
      await q.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 8000 }); await q.waitForTimeout(500); await b.ctx.setOffline(true); await q.reload(); await q.waitForTimeout(1500);
      assert.match(await ler(), /Sem contato com o banco de dados/); assert.match(await ler(), /Corrida longa/); assert.ok(await q.evaluate(() => document.fonts.check('600 20px "Barlow Condensed"')));
      await toque('#a-mais', q); await q.fill('#r-km', '3'); await q.fill('#r-tempo', '2000'); await toque('#folha label:has(input[value=facil])', q); await toque('#folha label:has(input[value=nao])', q);
      const t = Date.now(); await toque('#folha button[type=submit]', q); await q.waitForSelector('#r-erro:has-text("continua aqui")', { timeout: 3000 }); assert.ok(Date.now() - t < 3000, 'avisa na hora'); await b.foto('app-sem-rede');
    } finally { await b.fechar(); }
  },
  async 'excluir a corrida apaga a imagem e devolve o treino'() {
    await toque('#a-corridas'); const [id, imagem] = sql(`select id, imagem from corridas where treino_id = 'hoje'`).split('|'); await toque(`#c-${id}`); await toque('#folha [data-a=excluirCorrida]'); await toque('#folha [data-a=excluirCorrida]'); await p.waitForTimeout(900);
    assert.equal(sql(`select status from treinos where id = 'hoje'`), 'planejado'); assert.equal(sql(`select count(*) from storage.objects where bucket_id = 'imagens' and name = '${imagem}'`), '0');
  },
  async 'sair apaga a cópia deste aparelho'() {
    await toque('#bAjustes'); await toque('#folha [data-a=sair]'); await p.waitForTimeout(700);
    assert.match(await texto(), /Entre para ver seus treinos/); assert.deepEqual(await p.evaluate(() => Object.keys(localStorage)), []);
    await p.fill('#s-email', EU); await p.fill('#s-senha', 'senha-comprida'); await toque('#s-form button'); await p.waitForTimeout(1000); assert.match(await texto(), /5 km em 1 corrida/);
  },
  async 'link novo troca a senha, mesmo com o app aberto'() {
    const codigo = codigoDe(sql(`select interno.link('acesso')`)); await p.evaluate(c => { location.hash = `codigo=${c}`; }, codigo); await p.waitForTimeout(900); assert.match(await texto(), /Crie a sua senha/);
    await voltar(); assert.match(await texto(), /Crie a sua senha/, 'voltar para a frente não tira a tela');
    await p.fill('#s-email', EU); await p.fill('#s-senha', 'outra-senha-boa'); await toque('#s-form button'); await p.waitForTimeout(1500); assert.match(await texto(), /Semana 1 de 11/); assert.deepEqual(a.erros, []);
  },
};
(async () => {
  zerar(); let ruim = 0;
  for (const [nome, f] of Object.entries(passos)) try { await f(); console.log('ok  ', nome); } catch (e) { ruim = 1; console.log('ERRO', nome, '\n    ', String(e.stack).split('\n').slice(0, 7).join('\n     ')); await a?.foto('app-erro').catch(() => {}); break; }
  if (a) { console.log('avisos do navegador:', a.erros.length, a.erros.slice(0, 5)); } await fim(); zerar(); process.exit(ruim);
})();
