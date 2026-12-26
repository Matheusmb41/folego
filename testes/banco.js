/* Confere quem entra e quem não entra no banco. Usa a cópia local: npx supabase start && node testes/banco.js */
const assert = require('assert/strict'), crypto = require('crypto');
const { API, CHAVE, SEGREDO, sql, codigoDe, cliente, zerar, acesso } = require('./local');
const b64 = x => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
const jwt = dados => { const t = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ iss: 'supabase-demo', aud: 'authenticated', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 600, ...dados })}`; return `${t}.${crypto.createHmac('sha256', SEGREDO).update(t).digest('base64url')}`; };
const TABELAS = ['config', 'treinos', 'corridas', 'recados', 'mudancas', 'semanas', 'dias'];
const foto = new Blob([Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAAPwBf/9k=', 'base64')], { type: 'image/jpeg' });
const TREINO = { id: 't1', data: '2026-12-29', tipo: 'leve', titulo: 'Corrida leve', km: 6 }, CORRIDA = { id: 'c1', data: '2026-12-29', treino_id: 't1', km: 6.02, seg: 2400, sentimento: 'bom', imagem: 'a.jpg', origem: 'imagem' };
const casos = {
  async 'sem login, nada abre'() {
    const c = cliente();
    for (const t of TABELAS) assert.equal((await c.from(t).select()).error?.code, '42501', t);
    for (const f of ['dados', 'abrir_acesso', 'fechar_acesso', 'ler_codigo']) assert.match((await c.rpc(f, f === 'dados' ? {} : { codigo: 'x', ...(f === 'fechar_acesso' && { conta: crypto.randomUUID() }) })).error?.code || '', /42501|PGRST202/, f);
    assert.ok((await c.storage.from('imagens').upload('x.jpg', foto)).error);
  },
  async 'ninguém cria conta por fora'() { assert.ok((await cliente().auth.signUp({ email: 'outra@teste.local', password: 'senha-comprida' })).error); assert.equal(sql('select count(*) from auth.users'), '0'); },
  async 'código errado não cria acesso'() {
    assert.deepEqual(await acesso({ codigo: 'nada', email: 'eu@teste.local', senha: 'senha-comprida' }), [403, { erro: 'codigo' }]);
    assert.deepEqual(await acesso({ codigo: 'nada' }), [400, { erro: 'faltam_dados' }]);
  },
  async 'o código cria uma conta só, uma vez'() {
    const codigo = codigoDe(sql(`select interno.link('acesso')`));
    assert.equal(codigo.length, 48);
    assert.deepEqual(await acesso({ codigo, email: 'eu@teste.local', senha: '123' }), [400, { erro: 'weak_password' }]);
    assert.deepEqual(await acesso({ codigo, email: 'eu@teste.local', senha: 'senha-comprida' }), [200, { ok: true }]);
    assert.deepEqual(await acesso({ codigo, email: 'eu@teste.local', senha: 'senha-comprida' }), [403, { erro: 'codigo' }]);
    assert.equal(sql('select count(*) from auth.users'), '1'); assert.equal(sql('select count(*) from interno.acesso'), '1');
    assert.ok((await cliente().auth.signUp({ email: 'outra@teste.local', password: 'senha-comprida' })).error);
  },
  async 'com login, lê e grava o que é do app'() {
    const c = cliente(); assert.equal((await c.auth.signInWithPassword({ email: 'eu@teste.local', password: 'senha-errada' })).error.code, 'invalid_credentials');
    assert.equal((await c.auth.signInWithPassword({ email: 'eu@teste.local', password: 'senha-comprida' })).error, null);
    assert.deepEqual((await c.rpc('dados')).data, { config: null, treinos: [], corridas: [], recados: [], mudancas: [], semanas: [], dias: [] });
    sql(`insert into config (prova, inicio, semanas, dias_livres) values ('{"nome": "Prova", "km": 10, "data": "2027-02-07"}', '2026-12-28', 6, '{2,4,0}')`);
    const bem = async p => { const r = await p; assert.equal(r.error, null, JSON.stringify(r.error)); return r.data; };
    await bem(c.from('treinos').upsert(TREINO)); await bem(c.from('corridas').upsert(CORRIDA));
    assert.equal(sql(`select status || corrida_id from treinos`), 'feitoc1', 'a corrida marca o treino');
    await bem(c.from('config').update({ status: 'parado' }).eq('id', 'config')); assert.equal(sql('select status from config'), 'parado');
    await bem(c.from('dias').upsert({ data: '2026-12-29', bem: true })); await bem(c.from('recados').upsert({ id: 'r1', tipo: 'rotina', texto: 'x' })); await bem(c.from('mudancas').upsert({ id: 'm1', quem: 'voce', texto: 'x' }));
    assert.equal((await c.from('semanas').insert({ semana: 1, revisao: 'x' })).error?.code, '42501', 'a revisão é do Claude');
    assert.equal((await c.from('config').delete().eq('id', 'config')).error?.code, '42501');
    assert.equal((await c.from('treinos').upsert({ ...TREINO, tipo: 'outro' })).error?.code, '23514', 'tipo inventado não entra');
    const d = await bem(c.rpc('dados')); assert.equal(d.treinos[0].km, 6); assert.equal(d.corridas[0].km, 6.02); assert.equal(d.config.dias_livres.join(), '2,4,0');
    await bem(c.from('corridas').delete().eq('id', 'c1')); assert.equal(sql(`select status || coalesce(corrida_id, '-') from treinos`), 'planejado-', 'apagar a corrida devolve o treino');
  },
  async 'imagem: só com login, ou com link curto do Claude'() {
    const c = cliente(); await c.auth.signInWithPassword({ email: 'eu@teste.local', password: 'senha-comprida' });
    const g = c.storage.from('imagens'); assert.equal((await g.upload('a.jpg', foto, { contentType: 'image/jpeg' })).error, null);
    assert.ok((await g.upload('a.html', new Blob(['<p>'], { type: 'text/html' }), { contentType: 'text/html' })).error, 'só imagem');
    const { data: [{ signedUrl }] } = await g.createSignedUrls(['a.jpg'], 60); assert.equal((await fetch(signedUrl)).status, 200);
    assert.notEqual((await fetch(`${API}/storage/v1/object/public/imagens/a.jpg`)).status, 200); assert.ok((await cliente().storage.from('imagens').createSignedUrl('a.jpg', 60)).error);
    const baixar = codigo => fetch(`${API}/functions/v1/codigo?codigo=${codigo}`);
    assert.equal((await baixar('nada')).status, 403);
    const img = codigoDe(sql(`select interno.link('imagem', 'a.jpg')`)), r = await baixar(img); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/jpeg'); assert.equal((await r.arrayBuffer()).byteLength, foto.size);
    assert.equal((await acesso({ codigo: img, email: 'x@teste.local', senha: 'senha-comprida' }))[0], 403, 'link de imagem não cria acesso');
    const copia = await (await baixar(codigoDe(sql(`select interno.link('copia')`)))).json(); assert.equal(copia.treinos.length, 1); assert.equal(copia.config.id, 'config');
    sql(`update interno.codigos set vence = now() - interval '1 second'`); assert.equal((await baixar(img)).status, 403, 'venceu');
    assert.equal((await g.remove(['a.jpg'])).data.length, 1);
  },
  async 'o Claude guarda uma imagem com link de envio'() {
    const enviar = (codigo, corpo, tipo) => fetch(`${API}/functions/v1/codigo?codigo=${codigo}`, { method: 'PUT', headers: { 'content-type': tipo }, body: corpo });
    const envio = codigoDe(sql(`select interno.link('envio', 'b.jpg')`)), ver = codigoDe(sql(`select interno.link('imagem', 'b.jpg')`));
    assert.equal((await enviar(ver, foto, 'image/jpeg')).status, 403, 'link de ver não envia'); assert.equal((await fetch(`${API}/functions/v1/codigo?codigo=${envio}`)).status, 403, 'link de envio não mostra');
    assert.equal((await enviar(envio, 'texto', 'text/plain')).status, 400); assert.equal((await enviar(envio, foto, 'image/jpeg')).status, 200); assert.equal((await fetch(`${API}/functions/v1/codigo?codigo=${ver}`)).status, 200);
    assert.throws(() => sql(`select interno.link('envio', '../b.jpg')`));
  },
  async 'outra conta, mesmo com login válido, não vê nem grava'() {
    const c = cliente({ Authorization: `Bearer ${jwt({ sub: crypto.randomUUID() })}` });
    assert.equal((await c.rpc('dados')).data.config, null); assert.deepEqual((await c.from('treinos').select()).data, []);
    assert.equal((await c.from('treinos').insert({ ...TREINO, id: 't2' })).error?.code, '42501');
    await c.from('treinos').delete().eq('id', 't1'); assert.equal(sql('select count(*) from treinos'), '1');
    assert.ok((await c.storage.from('imagens').upload('b.jpg', foto)).error);
  },
  async 'código novo troca a senha e encerra os logins antigos'() {
    const velho = cliente(); await velho.auth.signInWithPassword({ email: 'eu@teste.local', password: 'senha-comprida' });
    const antigo = codigoDe(sql(`select interno.link('acesso')`)), codigo = codigoDe(sql(`select interno.link('acesso')`));
    assert.equal((await acesso({ codigo: antigo, email: 'eu@teste.local', senha: 'outra-senha' }))[0], 403, 'só o último link vale');
    assert.deepEqual(await acesso({ codigo, email: 'eu@teste.local', senha: 'outra-senha' }), [200, { ok: true }]);
    assert.ok((await velho.auth.refreshSession()).error); assert.ok((await cliente().auth.signInWithPassword({ email: 'eu@teste.local', password: 'senha-comprida' })).error);
    assert.equal((await cliente().auth.signInWithPassword({ email: 'eu@teste.local', password: 'outra-senha' })).error, null);
    assert.equal(sql('select count(*) from auth.users'), '1');
  },
};
(async () => {
  zerar(); let ruins = 0;
  for (const [nome, f] of Object.entries(casos)) try { await f(); console.log('ok  ', nome); } catch (e) { ruins++; console.log('ERRO', nome, '\n    ', String(e.stack).split('\n').slice(0, 6).join('\n     ')); }
  zerar(); process.exit(ruins ? 1 : 0);
})();
