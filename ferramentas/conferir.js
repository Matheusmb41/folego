/* Confere o plano com as mesmas regras do app, antes de gravar uma mudança.
   node ferramentas/conferir.js dados.json [proposta.json]
     dados.json     a cópia do banco: select interno.link('copia')
     proposta.json  {"config": {…}, "treinos": [{…}], "tirar": ["id"]}, com os nomes do banco; o que não estiver aqui fica como está */
const fs = require('fs'), path = require('path');
const { iso, DIAS, diaSem, dataMini, fmtKm, kmParte, semanaDe, diasSemana, kmPlanejado, conferir } = require(path.join(__dirname, '..', 'regras.js'));
const [dados, proposta = {}] = process.argv.slice(2).map(f => JSON.parse(fs.readFileSync(f, 'utf8')));

const c = { ...dados.config, ...proposta.config }, cfg = { ...c, diasLivres: c.dias_livres, regras: c.regras || { longaPct: 10, semanaPct: 10, leveCada: 4, descansoMin: 2 } };
const treinos = new Map(dados.treinos.map(t => [t.id, t]));
for (const t of proposta.treinos || []) treinos.set(t.id, { status: 'planejado', ...treinos.get(t.id), ...t });
for (const id of proposta.tirar || []) if (!treinos.delete(id)) throw new Error(`Não existe treino com o id ${id}.`);
const ctx = { cfg, treinos: [...treinos.values()], corridas: dados.corridas.map(k => ({ ...k, treinoId: k.treino_id })), hoje: iso(new Date()) };

let falhas = 0; const falha = t => { falhas++; console.log('   ! ' + t); };
for (let n = Math.max(1, semanaDe(ctx, ctx.hoje)); n <= cfg.semanas; n++) {
  const dias = diasSemana(ctx, n), daqui = ctx.treinos.filter(t => dias.includes(t.data)).sort((a, b) => a.data < b.data ? -1 : 1);
  console.log(`Semana ${n}, de ${dataMini(dias[0])} a ${dataMini(dias[6])}: ${fmtKm(kmPlanejado(ctx, n))} km em ${daqui.length} treinos`);
  for (const r of conferir(ctx, n)) if (!r.ok) falha(`${r.nome}: ${r.texto}`);
  for (const t of daqui) if (t.status === 'planejado') {
    const soma = t.partes.reduce((a, p) => a + kmParte(p), 0);
    if (t.partes.length && Math.abs(soma - t.km) > 0.05) falha(`${t.id}: tem ${fmtKm(t.km, 2)} km, e as partes somam ${fmtKm(soma, 2)}.`);
    if (t.tipo !== 'prova' && !cfg.diasLivres.includes(diaSem(t.data))) falha(`${t.id}: ${DIAS[diaSem(t.data)]} não é dia livre.`);
  }
}
console.log(falhas ? `\n${falhas} a corrigir.` : '\nTudo dentro das regras.'); process.exit(falhas ? 1 : 0);
