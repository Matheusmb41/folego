/* O plano no formato que o widget do iPhone lê: data.json.
   node ferramentas/widget.js app=… treinos=… saida=data.json     (arquivos de db_list; veja ler.js)
   O widget não lê o banco do app: sempre que o plano mudar, publicar um data.json novo. */
const fs = require('fs');
const { fmtKm, somaKm, fmtFaixa, partePrincipal } = require('../regras.js'), { args, lerDados } = require('./ler.js');
const { config, treinos } = lerDados(); if (!config || !args.saida) throw new Error('Falta app=…, treinos=… ou saida=….');
const ativo = config.status === 'ativo';

const dados = {
  at: new Date().toISOString().slice(0, 19) + 'Z',
  aviso: ativo ? '' : 'Plano parado',
  meta: { nome: config.prova?.nome || '', dia: config.prova?.data || '' }, inicio: config.inicio || '', semanas: config.semanas || 0,
  treinos: !ativo ? [] : treinos.filter(t => t.status !== 'perdido').sort((a, b) => a.data < b.data ? -1 : 1)
    .map(t => ({ id: t.id, dia: t.data, tipo: t.tipo, nome: t.titulo, km: t.km, ritmo: fmtFaixa(partePrincipal(t)?.ritmo), feito: t.status === 'feito' })),
};
const texto = JSON.stringify(dados); if (Buffer.byteLength(texto) > 16000) throw new Error('O widget aceita até 16 KB.');
fs.writeFileSync(args.saida, texto + '\n');
console.log(`${args.saida}: ${dados.treinos.length} treinos (${fmtKm(somaKm(dados.treinos))} km), ${Buffer.byteLength(texto)} bytes${dados.aviso ? `, ${dados.aviso}` : ''}`);
