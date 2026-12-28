/* O app fora do Claude é uma vitrine: dados inventados, nada salvo, nenhum pedido a outro endereço, e o que sobrou da versão com login é apagado.
   node testes/vitrine.js                    (nos arquivos daqui)
   SITE=https://… node testes/vitrine.js     (no site publicado) */
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { rodar, clicar, marcar, texto, folha, dados } = require('./ver');
const raiz = path.join(__dirname, '..');

rodar([
  ['avisa que é inventado, para no dia certo e não salva nada', { vitrine: true }, async (p, { foto }) => {
    assert.match(await texto(p), /Vitrine do app: o plano e as corridas são inventados, e nada fica salvo.*dados inventados.*Sábado, 26 dez/); await foto('vitrine-hoje');
    await clicar(p, '#a-mais'); await p.setInputFiles('#r-arq', path.join(__dirname, 'figurinhas', 'branca.png')); await p.waitForSelector('.foto img'); await p.fill('#r-km', '7'); await p.fill('#r-tempo', '5000'); await marcar(p, 'sent', 'bom'); await marcar(p, 'doeu', 'nao'); await clicar(p, '#r-form button[type=submit]');
    assert.match(await folha(p), /Corrida salva/); assert.doesNotMatch(await folha(p), /banco de dados/); assert.equal(await dados(p, () => loja.treinos.get('s04-longo').status), 'feito'); assert.deepEqual(await p.evaluate(() => Object.keys(localStorage)), []);
    await p.reload(); await p.waitForTimeout(500); assert.equal(await dados(p, () => loja.treinos.get('s04-longo').status), 'planejado');
    await clicar(p, '#bAjustes'); assert.doesNotMatch(await folha(p), /Banco de dados|Sair|senha/); await clicar(p, '#folha [data-a=fechar]'); await clicar(p, '#a-corridas'); await clicar(p, '.chama [data-a=levar]'); await clicar(p, '#folha [data-a=enviar]'); assert.match(await texto(p, '#claude'), /O Claude está lendo/); await p.waitForFunction(() => /avaliada/.test(document.querySelector('#claude').innerText)); await clicar(p, '#bClaude'); assert.match(await folha(p), /Isto é uma vitrine, então esta resposta é só um exemplo/); await foto('vitrine-avaliacao'); await clicar(p, '#folha .bts [data-a=fechar]');
    await clicar(p, '#a-plano'); await clicar(p, '.chama [data-a=levar]'); await p.fill('#i-fala', 'Quero correr menos.'); await clicar(p, '#folha [data-a=enviar]'); await p.waitForFunction(() => /propõe/.test(document.querySelector('#claude').innerText)); await clicar(p, '#bClaude'); assert.match(await folha(p), /só um exemplo.*Mudança no plano.*Sim, mudar o plano/); await clicar(p, '#folha [data-a=sim]'); await p.waitForTimeout(300); assert.match(await texto(p, '#aviso'), /o plano mudou/);
    await clicar(p, '#tela [data-a=meta]'); await marcar(p, 'dist', '10'); await p.fill('#a-tempo', '55:00'); await marcar(p, 'quando', 'app'); await clicar(p, '#a-form button[type=submit]'); await p.waitForTimeout(400); assert.match(await folha(p), /10 km em 55 min.*Dentro das regras de segurança/); await foto('vitrine-meta-nova'); await clicar(p, '#folha [data-a=sim]'); await p.waitForFunction(() => /10 km, .*Meta: 55 min/.test(document.querySelector('#tela').innerText.replace(/\s+/g, ' '))); await p.reload(); await p.waitForTimeout(500); assert.equal(await dados(p, () => loja.config.prova.km), 21.1);
  }],
  ['limpa o que sobrou da versão com login, e só isso', { vitrine: true, antes: async (p, endereco) => {
    await p.goto(endereco + 'estilo.css'); await p.evaluate(async () => { for (const k of ['folego-copia', 'folego-login', 'folego-rascunho', 'de-outro-site']) localStorage.setItem(k, '{}'); await (await caches.open('folego')).put('/x', new Response('x')); await caches.open('de-outro-site'); });
  } }, async p => { await p.waitForTimeout(300); assert.deepEqual(await p.evaluate(() => Object.keys(localStorage)), ['de-outro-site']); assert.deepEqual(await p.evaluate(() => caches.keys()), ['de-outro-site']); }],
  ['o repositório não tem endereço de banco, de conversa nem de artefato', { vitrine: true }, async () => {
    const arquivos = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: raiz, encoding: 'utf8' }).split('\n').filter(f => f && fs.existsSync(path.join(raiz, f)) && !/\.(png|jpg|woff2)$/.test(f));
    for (const f of arquivos) { const t = fs.readFileSync(path.join(raiz, f), 'utf8'); assert.doesNotMatch(t, new RegExp(['supabase' + '\\.co', 'claude\\.ai/artif' + 'act/', 'project/chan' + '_', '@hot' + 'mail', '@gma' + 'il'].join('|'), 'i'), f); }
  }],
]);
