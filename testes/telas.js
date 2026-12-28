/* Passa por todas as telas com os dados de exemplo: nada cortado, nenhum erro, e cada formulário faz o que diz.
   node testes/telas.js        (as fotos ficam na pasta temporária, em folego-fotos) */
const assert = require('assert/strict'), fs = require('fs'), path = require('path');
const { rodar, exemplo, clicar, marcar, texto, folha, dados } = require('./ver'), { soma } = require('../regras.js');
const ABAS = ['hoje', 'plano', 'corridas', 'evolucao'], FOLHAS = { registrar: '#a-mais', ajustes: '#bAjustes' };

/* ---------- nada sai da tela ---------- */
const aspecto = (nome, op) => [`${nome}: nada cortado`, op, async (p, { foto, sobra }) => {
  for (const a of ABAS) { await clicar(p, `#a-${a}`); assert.equal(await sobra(), 0, a); await foto(`${nome}-${a}`); }
  for (const [n, s] of Object.entries(FOLHAS)) { await clicar(p, s); assert.equal(await sobra(), 0, n); await foto(`${nome}-${n}`); await clicar(p, '#folha [data-a=fechar]'); }
  if (await p.locator('#c-c-1217').count() || !op.data) { await clicar(p, '#a-corridas'); await clicar(p, '#c-c-1217'); assert.equal(await sobra(), 0, 'corrida'); await foto(`${nome}-corrida`); await clicar(p, '#folha [data-a=fechar]'); }
  await clicar(p, '#a-plano'); if (await p.locator('#tela [data-a=meta]').count()) { await clicar(p, '#tela [data-a=meta]'); await marcar(p, 'dist', 'outra'); await marcar(p, 'quando', 'outra'); assert.equal(await sobra(), 0, 'meta'); await foto(`${nome}-meta`); await clicar(p, '#folha [data-a=fechar]'); }
}];

const casos = [
  aspecto('claro', {}), aspecto('escuro', { tema: 'dark' }), aspecto('estreito', { w: 320, h: 568 }), aspecto('computador', { w: 1280, h: 800 }), aspecto('vitrine', { vitrine: true }),
  aspecto('segunda', { data: '2026-12-28T07:00:00' }), aspecto('prova', { data: '2027-03-21T07:00:00' }), aspecto('depois', { data: '2027-04-02T07:00:00' }), aspecto('antes', { data: '2026-11-25T07:00:00' }),

  ...[['estreita', { w: 320, h: 568, tema: 'dark' }], ['no computador', { w: 1280, h: 800 }]].map(([nome, op]) => [`a faixa e a pergunta do Claude, ${nome}: nada cortado`, op, async (p, { foto, sobra }) => {
    const longa = 'Você consegue correr na quinta de manhã, antes do trabalho, ou prefere trocar com a corrida longa do fim de semana?';
    await p.evaluate(t => window.teste.gravar('recados/p1', { tipo: 'pedido', texto: 'Pedi ao Claude: x', data: '2026-12-26', em: '2026-12-26T12:00:00Z', aberto: true, etapa: 'pronto', erro: '', falas: [{ de: 'voce', texto: 'Quinta à noite não dá.' }], resposta: { em: '2026-12-26T12:00:00Z', nota: 'm-1', fala: 'Dá para ajustar.', pergunta: { texto: t, opcoes: ['Quinta de manhã, antes do trabalho', 'Trocar com o fim de semana', 'Tanto faz'] }, corridas: [], faltou: [], mudancas: [], resumo: '', revisao: null, avisos: [], minhas: false } }), longa);
    await p.waitForTimeout(200); for (const a of ABAS) { await clicar(p, `#a-${a}`); assert.equal(await p.evaluate(() => { const b = document.querySelector('#bClaude'), t = document.querySelector('#abas').getBoundingClientRect(), r = b.getBoundingClientRect(); return r.right <= innerWidth && Math.abs(r.bottom - t.top) < 1 && b.scrollWidth <= b.clientWidth; }), true, a); } await foto(`faixa-${op.w}`);
    await clicar(p, '#bClaude'); assert.equal(await sobra(), 0); assert.match(await folha(p), /Quinta de manhã, antes do trabalho/); await foto(`pergunta-${op.w}`);
  }]),
  /* o gráfico das semanas: com o plano curto ou longo, no começo ou no fim, os números não saem da tela nem se cobrem */
  ...[320, 390].map(w => [`semanas do plano em ${w}: nada cortado`, { w }, async (p, { sobra }) => {
    const g = exemplo()['app/config']; await clicar(p, '#a-plano');
    for (const semanas of [46, 16, 24, 26]) for (const nesta of [1, 12, semanas - 1, semanas]) { // o plano também encurta com uma das últimas semanas aberta
      const inicio = soma('2026-12-21', 7 - 7 * nesta); await p.evaluate(c => window.teste.gravar('app/config', c), { ...g, inicio, semanas, prova: { ...g.prova, data: soma(inicio, semanas * 7 - 1) } }); await p.waitForTimeout(60);
      for (const s of ['#a-plano', `#s-${semanas}`]) { // a semana de hoje e a última
        await p.evaluate(x => document.querySelector(x).click(), s); await p.waitForTimeout(30);
        const cobre = await p.evaluate(() => { const l = [...document.querySelectorAll('.raias .n b')].map(b => [b.innerText, b.getBoundingClientRect()]); return l.filter(([, r], i) => i && r.left < l[i - 1][1].right - 1 || r.left < -1 || r.right > innerWidth + 3).map(x => x[0]); });
        assert.deepEqual([await sobra(), cobre], [0, []], `${semanas} semanas, na ${nesta}, ${s}`);
      }
    }
  }]),
  ['registrar: cobra o que falta e escreve o tempo sozinho', {}, async p => {
    await clicar(p, '[data-a=estouBem]'); await clicar(p, '.peito [data-a=registrar]'); await clicar(p, '#r-form button[type=submit]'); assert.notEqual(await p.textContent('#r-erro'), '');
    await p.fill('#r-km', '7,1'); await p.focus('#r-tempo'); await p.keyboard.type('5230'); assert.equal(await p.inputValue('#r-tempo'), '52:30'); assert.match(await p.textContent('#r-conta'), /7:24 por km/);
    await marcar(p, 'sent', 'bom'); await marcar(p, 'doeu', 'nao'); await clicar(p, '#r-form button[type=submit]'); assert.match(await folha(p), /Corrida salva/);
    assert.equal(await dados(p, () => loja.treinos.get('s04-longo').status), 'feito');
  }],
  ['não estou bem, com dor forte: o plano para', {}, async p => {
    await clicar(p, '[data-a=naoBem]'); await clicar(p, '#m-form button[type=submit]'); assert.notEqual(await p.textContent('#m-erro'), '');
    await marcar(p, 'motivo', 'dor'); await p.fill('#m-onde', 'Joelho direito'); await marcar(p, 'forca', 'forte'); await clicar(p, '#m-form button[type=submit]'); await clicar(p, '#folha .bts [data-a=fechar]');
    assert.equal(await dados(p, () => loja.config.status), 'parado'); assert.ok(await dados(p, () => lista('recados').some(r => /Joelho direito/.test(r.texto))));
    await clicar(p, '[data-a=voltar]'); assert.equal(await dados(p, () => loja.config.status), 'ativo', 'no mesmo dia não há o que propor');
  }],
  ['não estou bem, com dor leve: vira recado, e o recado conta a melhora', {}, async p => {
    await clicar(p, '[data-a=naoBem]'); await marcar(p, 'motivo', 'dor'); await p.fill('#m-onde', 'Tornozelo'); await marcar(p, 'forca', 'leve'); await clicar(p, '#m-form button[type=submit]'); await clicar(p, '#folha .bts [data-a=fechar]');
    assert.equal(await dados(p, () => loja.config.status), 'ativo'); assert.ok(await dados(p, () => lista('recados').some(r => r.aberto && /Tornozelo/.test(r.texto))));
    await clicar(p, '.peito [data-a=estouBem]'); assert.ok(await dados(p, () => lista('recados').some(r => r.tipo === 'melhorou' && /Tornozelo.*já estou bem/.test(r.texto)))); assert.equal(await dados(p, () => loja.dias.get('2026-12-26').bem), true);
  }],
  ['perdi o treino, com desfazer', { data: '2026-12-27T09:00:00' }, async p => {
    await clicar(p, '#d-2026-12-26'); await clicar(p, '.peito [data-a=perdi]'); await clicar(p, '#folha [data-a=perdido]'); assert.equal(await dados(p, () => loja.treinos.get('s04-longo').status), 'perdido');
    await clicar(p, '#bDesfazer'); await p.waitForTimeout(200); assert.equal(await dados(p, () => loja.treinos.get('s04-longo').status), 'planejado');
  }],
  ['editar acima do limite: o app avisa', {}, async (p, { foto }) => {
    await clicar(p, '#a-plano'); await clicar(p, '#sProx'); await clicar(p, '#t-s05-forte'); await clicar(p, '#folha [data-a=editar]'); const antes = await folha(p); await p.fill('#e-km', '18'); await p.waitForTimeout(150);
    assert.notEqual(await folha(p), antes); assert.match(await folha(p), /limite/i); await foto('editar-acima');
    await clicar(p, '#e-form button[type=submit]'); assert.equal(await dados(p, () => loja.treinos.get('s05-forte').km), 18); await clicar(p, '#bDesfazer'); await p.waitForTimeout(200); assert.notEqual(await dados(p, () => loja.treinos.get('s05-forte').km), 18);
  }],
  ['mudar os números de uma corrida pede avaliação nova; mudar a anotação, não', {}, async p => {
    const avaliada = () => dados(p, () => !!loja.corridas.get('c-1217').avaliacao); await clicar(p, '#a-corridas');
    await clicar(p, '#c-c-1217'); await clicar(p, '[data-a=editarCorrida]'); await p.fill('#r-nota', 'Só mudei a anotação.'); await clicar(p, '#r-form button[type=submit]'); await p.waitForTimeout(200); assert.equal(await avaliada(), true);
    await clicar(p, '#c-c-1217'); await clicar(p, '[data-a=editarCorrida]'); await p.fill('#r-km', '6'); await clicar(p, '#r-form button[type=submit]'); await p.waitForTimeout(200); assert.equal(await avaliada(), false);
  }],
  ['imagens com fundo transparente: os números continuam visíveis', {}, async p => {
    const claro = { preta: 1, opaca: 1 }, escuro = { branca: 1, sombra: 1, soMapa: 1 }; await clicar(p, '#a-mais');
    for (const f of fs.readdirSync(path.join(__dirname, 'figurinhas'))) {
      await p.setInputFiles('#r-arq', path.join(__dirname, 'figurinhas', f)); await p.waitForFunction(() => document.querySelector('.foto img')?.naturalWidth);
      const [r] = await p.evaluate(() => { const i = document.querySelector('.foto img'), c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return [...g.getImageData(3, 3, 1, 1).data]; });
      const n = f.slice(0, -4); if (claro[n]) assert.ok(r > 200, `${n}: fundo claro`); if (escuro[n]) assert.ok(r < 60, `${n}: fundo escuro`); await clicar(p, '[data-a=tirarFoto]');
    }
  }],
];
rodar(casos);
