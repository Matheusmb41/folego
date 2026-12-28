/* O plano no formato que o widget do iPhone lê: data.json.
   node ferramentas/widget.js app=… treinos=… saida=data.json atual=…     (arquivos de db_list; veja ler.js)
   O widget não lê o banco do app: sempre que o plano mudar, atualizar o data.json dele.
   atual: o data.json que está no ar. Com ele, a última linha diz "Igual" ou "Mudou". */
const fs = require('fs'), { isDeepStrictEqual } = require('util');
const { fmtKm, somaKm, fmtFaixa, partePrincipal, soma, iso } = require('../regras.js'), { args, lerDados } = require('./ler.js');
const { config, treinos } = lerDados(); if (!config || !args.saida) throw new Error('Falta app=…, treinos=… ou saida=….');
const ativo = config.status === 'ativo', hoje = iso(new Date());

const dados = {
  at: new Date().toISOString().slice(0, 19) + 'Z',
  aviso: ativo ? '' : 'Plano parado',
  meta: { nome: config.prova?.nome || '', dia: config.prova?.data || '' }, inicio: config.inicio || '', semanas: config.semanas || 0,
  treinos: !ativo ? [] : treinos.filter(t => t.status !== 'perdido').sort((a, b) => a.data < b.data ? -1 : 1)
    .map(t => ({ id: t.id, dia: t.data, tipo: t.tipo, nome: t.titulo, km: t.km, ritmo: fmtFaixa(partePrincipal(t)?.ritmo), feito: t.status === 'feito' })),
};
/* O widget aceita até 16 KB. Num plano longo, os treinos de longe vão só com o que o gráfico das semanas usa. */
const bytes = () => Buffer.byteLength(JSON.stringify(dados)), perto = t => t.dia >= soma(hoje, -14) && t.dia <= soma(hoje, 35);
if (bytes() > 16000) dados.treinos = dados.treinos.map(t => perto(t) ? t : { dia: t.dia, tipo: t.tipo, km: t.km });
if (bytes() > 16000) throw new Error('O widget aceita até 16 KB.');
fs.writeFileSync(args.saida, JSON.stringify(dados) + '\n');
console.log(`${args.saida}: ${dados.treinos.length} treinos (${fmtKm(somaKm(dados.treinos))} km), ${bytes()} bytes${dados.aviso ? `, ${dados.aviso}` : ''}`);
if (args.atual) { const { at, ...antes } = JSON.parse(fs.readFileSync(args.atual, 'utf8')), { at: agora, ...depois } = dados; console.log(isDeepStrictEqual(antes, depois) ? 'Igual' : 'Mudou'); }
